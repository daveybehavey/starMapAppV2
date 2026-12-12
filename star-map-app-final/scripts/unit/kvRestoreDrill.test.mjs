import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { exportSnapshot, KEYSPACES } from '../export-kv-backup.mjs';

// Synthetic-only drill. No CLI input, environment credentials, network or namespace writes.
const at = new Date('2026-12-12T11:00:00Z');
const epoch = at.getTime() / 1000;
const fixture = [
  { key: 'stripe:synthetic/grant', value: Buffer.from([0, 255, 128, 10]), metadata: { version: 1, tags: ['demo', null] } },
  { key: 'claim:synthetic-space + Ω', value: Buffer.alloc(0), expiration: epoch + 3600, metadata: null },
  { key: 'entitlement:expired', value: Buffer.from('expired'), expiration: epoch - 1 },
  { key: 'print:order:deadline', value: Buffer.from('expires now'), expiration: epoch },
  { key: 'print:order:active', value: Buffer.from('fixture only') },
];
// Slice #608 additionally includes map: and gift-cert:. Exercise every actual declared prefix.
for (const prefix of KEYSPACES) {
  if (!fixture.some(row => row.key.startsWith(prefix))) {
    fixture.push({ key: prefix + 'synthetic', value: Buffer.from([0xfe, 0x00, 0x7f]), metadata: { fixture: true } });
  }
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const invalid = reason => { throw new Error(reason); };

async function capture(run) {
  const directory = await mkdtemp(join(tmpdir(), 'smc-kv-synthetic-'));
  try {
    async function read(suffix, list) {
      if (list) {
        const { pathname, searchParams } = new URL(suffix, 'https://fixture.invalid');
        assert.equal(pathname, '/keys');
        const keys = fixture.filter(row => row.key.startsWith(searchParams.get('prefix')));
        const cursor = Number(searchParams.get('cursor') ?? 0);
        const result = keys.slice(cursor, cursor + 1).map(({ key, value, ...attributes }) => ({ name: key, ...attributes }));
        return { success: true, result, result_info: { cursor: cursor + 1 < keys.length ? String(cursor + 1) : '' } };
      }
      assert.ok(suffix.startsWith('/values/'));
      const row = fixture.find(entry => entry.key === decodeURIComponent(suffix.slice('/values/'.length)));
      assert.ok(row);
      return Buffer.from(row.value);
    }
    await exportSnapshot({ read, directory, now: () => at });
    const [folder] = await readdir(directory);
    const file = name => readFile(join(directory, folder, name));
    await run(await file('records.jsonl'), JSON.parse(await file('manifest.json')));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

// In-memory model of the documented empty replacement namespace; only fixtures can reach it.
function restoreFixture(bytes, manifest) {
  if (manifest.schemaVersion !== 1) invalid('Unsupported schema');
  if (manifest.snapshot.file !== 'records.jsonl') invalid('Unexpected record file');
  if (manifest.snapshot.encoding !== 'base64 values') invalid('Unexpected record encoding');
  if (manifest.snapshot.bytes !== bytes.length) invalid('Byte count mismatch');
  if (manifest.snapshot.sha256 !== hash(bytes)) invalid('Digest mismatch');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (text && !text.endsWith('\n')) invalid('Missing final newline');
  const lines = text ? text.slice(0, -1).split('\n') : [];
  if (lines.length !== manifest.recordCount) invalid('Record count mismatch');
  const counts = Object.fromEntries(KEYSPACES.map(prefix => [prefix, 0]));
  const observed = new Set();
  const namespace = new Map();
  let expired = 0;
  for (const line of lines) {
    const item = JSON.parse(line);
    const prefix = KEYSPACES.find(candidate => typeof item.key === 'string' && item.key.startsWith(candidate));
    if (!prefix) invalid('Unexpected key prefix');
    if (observed.has(item.key)) invalid('Duplicate record key');
    if (typeof item.valueBase64 !== 'string') invalid('Invalid base64 field');
    const value = Buffer.from(item.valueBase64, 'base64');
    if (value.toString('base64') !== item.valueBase64) invalid('Noncanonical base64');
    observed.add(item.key);
    counts[prefix]++;
    const restored = { value };
    if (Object.hasOwn(item, 'metadata')) {
      if (item.metadata !== null && (typeof item.metadata !== 'object' || Array.isArray(item.metadata))) invalid('Invalid metadata');
      restored.metadata = item.metadata;
    }
    if (Object.hasOwn(item, 'expiration')) {
      if (!Number.isSafeInteger(item.expiration) || item.expiration <= 0) invalid('Invalid expiration');
      if (item.expiration <= epoch) { expired++; continue; }
      restored.expiration = item.expiration;
    }
    namespace.set(item.key, restored);
  }
  if (!isDeepStrictEqual(counts, manifest.counts)) invalid('Prefix counts mismatch');
  return { namespace, expired };
}

test('real exporter round-trips live synthetic bytes, metadata and absolute expiry, excluding expired keys', async () => {
  await capture((bytes, manifest) => {
    const { namespace, expired } = restoreFixture(bytes, manifest);
    const expected = fixture.filter(row => row.expiration === undefined || row.expiration > epoch);
    assert.equal(expired, 2);
    assert.equal(namespace.size, expected.length);
    for (const { key, ...attributes } of expected) assert.deepEqual(namespace.get(key), attributes);
    for (const row of fixture.filter(row => row.expiration <= epoch)) assert.equal(namespace.has(row.key), false);
  });
});

test('manifest and framing failures are attributed to the matching validation', async () => {
  await capture((bytes, manifest) => {
    const reject = (input, descriptor, message) =>
      assert.throws(() => restoreFixture(input, descriptor), { message });
    const snapshot = delta => ({ ...manifest, snapshot: { ...manifest.snapshot, ...delta } });
    reject(bytes, { ...manifest, schemaVersion: 2 }, 'Unsupported schema');
    reject(bytes, snapshot({ file: 'other.jsonl' }), 'Unexpected record file');
    reject(bytes, snapshot({ encoding: 'hex' }), 'Unexpected record encoding');
    reject(bytes, snapshot({ bytes: bytes.length + 1 }), 'Byte count mismatch');

    // Preserve valid JSONL, length, prefixes and counts. Only its SHA-256 changes.
    const edited = Buffer.from(bytes.toString().replace('print:order:active', 'print:order:mutant'));
    assert.equal(edited.length, bytes.length);
    assert.notDeepEqual(edited, bytes);
    reject(edited, manifest, 'Digest mismatch');
    const truncated = bytes.subarray(0, -1);
    reject(truncated, snapshot({ bytes: truncated.length, sha256: hash(truncated) }), 'Missing final newline');
    reject(bytes, { ...manifest, recordCount: manifest.recordCount + 1 }, 'Record count mismatch');
    reject(bytes, { ...manifest, counts: { ...manifest.counts, 'claim:': 99 } }, 'Prefix counts mismatch');
  });
});

test('each malformed record is rejected for the intended reason even with a matching digest', async () => {
  await capture((bytes, manifest) => {
    const original = bytes.toString().trimEnd().split('\n').map(line => JSON.parse(line));
    const cases = [
      ['Invalid base64 field', rows => { rows[0].valueBase64 = 42; }],
      ['Noncanonical base64', rows => { rows[0].valueBase64 = 'A!A='; }],
      ['Duplicate record key', rows => {
        // Both records stay in print:order:, so all total and per-prefix counts still match.
        const first = rows.find(row => row.key === 'print:order:deadline');
        const second = rows.find(row => row.key === 'print:order:active');
        assert.notEqual(first.key, second.key);
        second.key = first.key;
      }],
      ['Invalid expiration', rows => { rows[0].expiration = 'future'; }],
      ['Invalid expiration', rows => { rows[0].expiration = 0; }],
      ['Invalid metadata', rows => { rows[0].metadata = []; }],
      ['Unexpected key prefix', rows => { rows[0].key = 'foreign:fixture'; }],
    ];
    for (const [reason, mutate] of cases) {
      const rows = structuredClone(original);
      mutate(rows);
      const changed = Buffer.from(rows.map(row => JSON.stringify(row) + '\n').join(''));
      const matchingManifest = {
        ...manifest, snapshot: { ...manifest.snapshot, bytes: changed.length, sha256: hash(changed) },
      };
      assert.throws(() => restoreFixture(changed, matchingManifest), { message: reason });
    }
  });
});
