/**
 * X01 regression (coordination PR #25, fleet Christmas conversion walk):
 * on iOS the text-fallback date input ran the FULL normalizer on every
 * keystroke (onInput, then onChange on the already-shaped value). The
 * year-first branch padded a partial trailing day — typing 20190714
 * became 2019-07-01 at the seventh keystroke and maxLength={10} then
 * swallowed the real final digit, so the editor opened on the wrong
 * night. While typing, normalization must never complete a trailing
 * partial segment; padding settles at blur.
 *
 * The typing simulation below is faithful to IOSSafeDateInput: each
 * keystroke appends one char (blocked once the value is 10 chars, like
 * maxLength), then the typing-path normalization is applied TWICE —
 * handleInput's pass, then handleChange's pass on the shaped value.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  isValidIsoDateInput,
  normalizeFlexibleDateInput,
  shouldNotifyDateInputBlurValue,
} from "../../src/lib/dateInput.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TYPING = { whileTyping: true };

function typeSequence(chars) {
  let value = "";
  const seen = [];
  for (const ch of chars) {
    if (value.length < 10) {
      value = normalizeFlexibleDateInput(value + ch, TYPING);
      value = normalizeFlexibleDateInput(value, TYPING);
    }
    seen.push(value);
  }
  return { value, seen };
}

test("X01: typing 20190714 char-by-char lands on 2019-07-14, never 2019-07-01", () => {
  const { value, seen } = typeSequence("20190714");
  assert.equal(value, "2019-07-14");
  assert.equal(seen[6], "2019-07-1"); // partial day survives the 7th keystroke
  assert.ok(!seen.includes("2019-07-01"));
});

test("R1: typing 2019-7-4 char-by-char lands on 2019-07-4, never 2019-74", () => {
  // Fleet PR #28 P3: the digits fallback dropped a typed separator
  // ("2019-" -> "2019", "2019-7-" -> "2019-7"), so the dashed
  // single-digit path collapsed to "2019-74". Separators now survive
  // the intermediate passes, and blur settles the padded date.
  const { value, seen } = typeSequence("2019-7-4");
  assert.equal(value, "2019-07-4");
  assert.equal(seen[4], "2019-");
  assert.equal(seen[6], "2019-7-");
  assert.ok(!seen.includes("2019-74"));
  assert.equal(normalizeFlexibleDateInput(value), "2019-07-04");
});

test("R1: 6-digit 201974 defers regrouping to blur and settles to 2019-07-04", () => {
  // While typing, keep room for an 8-digit entry; at blur, an unambiguous
  // single-digit month (2..9) + day settles cleanly and notifies consumers.
  const { value } = typeSequence("201974");
  assert.equal(value, "2019-74");
  const settled = normalizeFlexibleDateInput(value);
  assert.equal(settled, "2019-07-04");
  assert.equal(shouldNotifyDateInputBlurValue(value, settled), true);
});

test("R1: 7-digit 2019714 defers regrouping to blur and settles to 2019-07-14", () => {
  const { value } = typeSequence("2019714");
  assert.equal(value, "2019-71-4");
  const settled = normalizeFlexibleDateInput(value);
  assert.equal(settled, "2019-07-14");
  assert.equal(shouldNotifyDateInputBlurValue(value, settled), true);
});

test("R1: 8-digit entries with invalid months stay invalid and never drop the 8th digit", () => {
  // Codex P2 on PR #664: typing 20191314 (or 20192145) must not regroup at
  // digit 7 into a 10-char valid ISO date that swallows the final keystroke.
  for (const [raw, expected] of [
    ["20191314", "2019-13-14"],
    ["20192145", "2019-21-45"],
  ]) {
    const { value } = typeSequence(raw);
    assert.equal(value, expected);
    assert.equal(isValidIsoDateInput(value), false);
    assert.equal(isValidIsoDateInput(normalizeFlexibleDateInput(value)), false);
  }
  // 13-19 prefixes also do not silently turn an incomplete 7-digit typo into Jan.
  assert.equal(normalizeFlexibleDateInput("2019-13-1"), "2019-13-1");
});

test("R1: separator preservation is typing-only and valid two-digit months are untouched", () => {
  // The dashed documented path keeps its separators at every keystroke
  // now (no flicker at the first dash).
  const dashed = typeSequence("2019-07-14");
  assert.equal(dashed.value, "2019-07-14");
  assert.equal(dashed.seen[4], "2019-");
  // Trailing dash is not kept on blur.
  assert.equal(normalizeFlexibleDateInput("2019-"), "2019");
  // A valid two-digit month is never regrouped.
  assert.equal(normalizeFlexibleDateInput("201912", TYPING), "2019-12");
  assert.equal(normalizeFlexibleDateInput("201912"), "2019-12");
});

test("X01: typing 2019-07-14 with dashes lands on 2019-07-14, never 2019-07-01", () => {
  const { value, seen } = typeSequence("2019-07-14");
  assert.equal(value, "2019-07-14");
  assert.ok(!seen.includes("2019-07-01"));
});

test("X01: typing 20231225 char-by-char lands on 2023-12-25, never 2023-12-02", () => {
  const { value, seen } = typeSequence("20231225");
  assert.equal(value, "2023-12-25");
  assert.equal(seen[6], "2023-12-2");
  assert.ok(!seen.includes("2023-12-02"));
});

test("X01: a single-digit day settles padded at blur (2019-7-4 -> 2019-07-04)", () => {
  // Entered in one event (paste / programmatic set): the typing pass
  // shapes it without completing the trailing day...
  const whileTyping = normalizeFlexibleDateInput("2019-7-4", TYPING);
  assert.equal(whileTyping, "2019-07-4");
  // ...and the blur pass applies full normalization.
  assert.equal(normalizeFlexibleDateInput(whileTyping), "2019-07-04");
  assert.equal(normalizeFlexibleDateInput("2019-7-4"), "2019-07-04");
});

test("typing normalization never pads the trailing day, and is idempotent under the double pass", () => {
  assert.equal(normalizeFlexibleDateInput("2019-07-1", TYPING), "2019-07-1");
  assert.equal(
    normalizeFlexibleDateInput(normalizeFlexibleDateInput("2019-07-1", TYPING), TYPING),
    "2019-07-1",
  );
  // Blur (default) semantics are unchanged: a settled lone day IS that day.
  assert.equal(normalizeFlexibleDateInput("2019-07-1"), "2019-07-01");
});

test("typing normalization leaves a partial month uncompleted but pads a closed month", () => {
  assert.equal(normalizeFlexibleDateInput("2019-1", TYPING), "2019-1");
  // Month closed by its separator may pad while the day is still partial.
  assert.equal(normalizeFlexibleDateInput("2019-7-14", TYPING), "2019-07-14");
  assert.equal(normalizeFlexibleDateInput("2019-7-1", TYPING), "2019-07-1");
});

test("month-first values normalize identically in typing and blur modes", () => {
  // The month-first branch's trailing segment is the 4-digit year, which
  // cannot match partially, so it has no trailing-completion bug.
  assert.equal(normalizeFlexibleDateInput("7/4/2019", TYPING), "2019-07-04");
  assert.equal(normalizeFlexibleDateInput("7/4/2019"), "2019-07-04");
  assert.equal(normalizeFlexibleDateInput("07/14/2019", TYPING), "2019-07-14");
  assert.equal(normalizeFlexibleDateInput("07/14/2019"), "2019-07-14");
});

test("R1 regression: typing month-first 07/14/2019 and 07142019 char-by-char lands on 2019-07-14", () => {
  // Codex P1 on PR #664: digits 5-6 ("20") in a month-first entry are the
  // start of the year, not an impossible month. Regrouping 071420 into
  // 0714-2-0 made the 7th keystroke form 0714-02-01 (len 10) and swallow '9'.
  for (const input of ["07/14/2019", "07142019", "12/25/1999", "02/29/2020"]) {
    const { value, seen } = typeSequence(input);
    assert.ok(!seen.includes("0714-02-01"), `must not regroup ${input} into bogus year 0714`);
    assert.equal(value, normalizeFlexibleDateInput(input));
  }
  assert.equal(typeSequence("07/14/2019").value, "2019-07-14");
  assert.equal(typeSequence("07142019").value, "2019-07-14");
  // Invalid month-first entry must not silently become a valid bogus ISO date.
  const invalid = typeSequence("13/14/2019");
  assert.equal(isValidIsoDateInput(invalid.value), false);
});

test("complete and invalid values are untouched by typing mode", () => {
  assert.equal(normalizeFlexibleDateInput("2019-07-04", TYPING), "2019-07-04");
  assert.equal(normalizeFlexibleDateInput("2019-04-31", TYPING), "2019-04-31");
  assert.equal(normalizeFlexibleDateInput("2019-13-40"), "2019-13-40");
  assert.equal(normalizeFlexibleDateInput("", TYPING), "");
});

test("a date that only becomes valid at blur settling is notified to consumers", () => {
  // The Codex P2 on PR #347: consumers (DateTimeControls, SimplifiedEditor)
  // reject any onChange value that isValidIsoDateInput refuses, so the
  // as-typed 2019-07-4 never reaches their stored state. Blur settling
  // pads it to a valid date — that settled value must be notified, or the
  // displayed date silently diverges from the stored one.
  const asTyped = normalizeFlexibleDateInput("2019-7-4", TYPING);
  assert.equal(asTyped, "2019-07-4");
  assert.equal(isValidIsoDateInput(asTyped), false); // why consumers rejected it
  const settled = normalizeFlexibleDateInput(asTyped);
  assert.equal(settled, "2019-07-04");
  assert.equal(isValidIsoDateInput(settled), true); // what consumers accept
  assert.equal(shouldNotifyDateInputBlurValue(asTyped, settled), true);
});

test("blur notification fires only for a changed, valid settled value", () => {
  // Unchanged at blur (the ordinary two-digit typing flow): no notice.
  assert.equal(shouldNotifyDateInputBlurValue("2019-07-14", "2019-07-14"), false);
  // Invalid settled value: not notified; the field shows its error instead.
  assert.equal(shouldNotifyDateInputBlurValue("2019-04-3", "2019-04-31"), false);
  // U12 emptied-field restore: the settled (stored) date is re-notified;
  // controlled consumers already hold it, so the notice is a no-op there.
  assert.equal(shouldNotifyDateInputBlurValue("", "2026-10-19"), true);
  // Nothing typed, nothing controlled: nothing to notify.
  assert.equal(shouldNotifyDateInputBlurValue("", ""), false);
});

test("IOSSafeDateInput uses typing normalization on input/change and full normalization on blur", () => {
  const input = fs.readFileSync(
    path.join(ROOT, "src/components/IOSSafeDateInput.tsx"),
    "utf8",
  );
  assert.equal((input.match(/whileTyping: true/g) ?? []).length, 2);
  const blurBlock = input.slice(input.indexOf("const handleBlur"));
  assert.doesNotMatch(blurBlock, /whileTyping/);
  assert.match(blurBlock, /normalizeFlexibleDateInput\(valueBeforeBlur\.trim\(\)\)/);
  // Blur settling propagates the settled date to consumers.
  assert.match(blurBlock, /shouldNotifyDateInputBlurValue\(valueBeforeBlur, settled\)/);
  assert.match(blurBlock, /onChange\?\.\(event\)/);
});
