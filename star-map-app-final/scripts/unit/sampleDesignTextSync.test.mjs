/**
 * Sample design text sync: untouched wedding sample strings follow pickers;
 * auto-sync remains repeatable until the user manually edits a box.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { occasionPresets } from "../../src/lib/occasionPresets.ts";
import {
  CLASSIC_DEFAULT_DEDICATION,
  CLASSIC_DEFAULT_SUBTITLE,
  CLASSIC_DEFAULT_TITLE,
  SAMPLE_DESIGN_DATE,
  SAMPLE_DESIGN_PLACE,
  SAMPLE_DESIGN_TITLE,
  formatSampleDedicationDate,
  resolvePresetTextBoxesOnApply,
  syncSampleDesignTextBoxes,
} from "../../src/lib/sampleDesignTextSync.ts";
import { formatDateTimeForLocation } from "../../src/lib/dateTime.ts";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = join(here, "../..");
const read = (rel) => readFileSync(join(appRoot, rel), "utf8");

const wedding = occasionPresets.find((p) => p.id === "wedding");

test("wedding sample text matches exported sample constants", () => {
  assert.ok(wedding, "wedding preset required");
  const title = wedding.textBoxes.find((b) => b.id === "title");
  const subtitle = wedding.textBoxes.find((b) => b.id === "subtitle");
  const dedication = wedding.textBoxes.find((b) => b.id === "dedication");
  assert.equal(title?.text, SAMPLE_DESIGN_TITLE);
  assert.equal(subtitle?.text, SAMPLE_DESIGN_PLACE);
  assert.equal(dedication?.text, SAMPLE_DESIGN_DATE);
});

test("formatSampleDedicationDate matches June 1, 2024 style", () => {
  assert.equal(formatSampleDedicationDate("2024-06-01"), "June 1, 2024");
  assert.equal(formatSampleDedicationDate("2023-09-15"), "September 15, 2023");
});

test("untouched sample text syncs on location and date picker change", () => {
  assert.ok(wedding);
  const boxes = wedding.textBoxes.map((b) => ({ ...b }));
  const synced = syncSampleDesignTextBoxes({
    textBoxes: boxes,
    touched: {},
    locationDisplayName: "Paris, France",
    dateValue: "2025-02-14",
  });
  assert.equal(synced.changed, true);
  assert.equal(synced.textBoxes.find((b) => b.id === "subtitle")?.text, "Paris, France");
  assert.equal(synced.textBoxes.find((b) => b.id === "dedication")?.text, "February 14, 2025");
  assert.equal(synced.textBoxes.find((b) => b.id === "title")?.text, SAMPLE_DESIGN_TITLE);
  assert.equal(synced.lastAutoSynced.subtitle, "Paris, France");
  assert.equal(synced.lastAutoSynced.dedication, "February 14, 2025");
});

test("classic editor defaults sync place and date like sample placeholders", () => {
  const boxes = [
    { id: "title", text: CLASSIC_DEFAULT_TITLE },
    { id: "subtitle", text: CLASSIC_DEFAULT_SUBTITLE },
    { id: "dedication", text: CLASSIC_DEFAULT_DEDICATION },
  ];
  const synced = syncSampleDesignTextBoxes({
    textBoxes: boxes,
    touched: {},
    locationDisplayName: "Santorini, Greece",
    dateValue: "2024-06-01",
  });
  assert.equal(synced.changed, true);
  assert.equal(synced.textBoxes.find((b) => b.id === "title")?.text, CLASSIC_DEFAULT_TITLE);
  assert.equal(synced.textBoxes.find((b) => b.id === "subtitle")?.text, "Santorini, Greece");
  assert.equal(synced.textBoxes.find((b) => b.id === "dedication")?.text, "June 1, 2024");
});

test("URL handoff dedication sync preserves validated calendar date without UTC placeholder shift", () => {
  // Codex P2 on PR #662: for name-only handoffs in east-of-UTC zones (e.g.
  // Pacific/Auckland UTC+13 during DST), browser-local noon for 2026-12-01 is
  // 2026-11-30T23:00:00Z. Formatting that instant in placeholder timezone UTC
  // shifted the dedication to "November 30, 2026". Syncing with the validated
  // YYYY-MM-DD query param preserves "December 1, 2026".
  const boxes = [
    { id: "title", text: CLASSIC_DEFAULT_TITLE },
    { id: "subtitle", text: CLASSIC_DEFAULT_SUBTITLE },
    { id: "dedication", text: CLASSIC_DEFAULT_DEDICATION },
  ];
  const synced = syncSampleDesignTextBoxes({
    textBoxes: boxes,
    touched: {},
    locationDisplayName: null,
    dateValue: "2026-12-01",
  });
  assert.equal(synced.changed, true);
  assert.equal(synced.textBoxes.find((b) => b.id === "dedication")?.text, "December 1, 2026");

  const editor = read("src/components/EditorExperience.tsx");
  const handoffStart = editor.indexOf("if (hasValidDate || hasLocation) {");
  assert.notEqual(handoffStart, -1, "expected URL handoff text sync block in EditorExperience");
  const handoffBlock = editor.slice(handoffStart, handoffStart + 500);
  assert.match(handoffBlock, /dateValue:\s*hasValidDate && dateParam \? dateParam\.trim\(\) : null/);
  assert.doesNotMatch(handoffBlock, /formatDateTimeForLocation\(state\.dateTime/);
});

test("user-edited subtitle and dedication are preserved", () => {
  assert.ok(wedding);
  const boxes = wedding.textBoxes.map((b) =>
    b.id === "subtitle"
      ? { ...b, text: "Our beach house" }
      : b.id === "dedication"
        ? { ...b, text: "Our anniversary" }
        : { ...b }
  );
  const synced = syncSampleDesignTextBoxes({
    textBoxes: boxes,
    touched: { subtitle: true, dedication: true },
    lastAutoSynced: { subtitle: "Paris, France", dedication: "February 14, 2025" },
    locationDisplayName: "Paris, France",
    dateValue: "2025-02-14",
  });
  assert.equal(synced.changed, false);
  assert.equal(synced.textBoxes.find((b) => b.id === "subtitle")?.text, "Our beach house");
  assert.equal(synced.textBoxes.find((b) => b.id === "dedication")?.text, "Our anniversary");
  assert.equal(synced.textBoxes, boxes);
});

test("untouched sample is still overwritten even when other boxes were edited", () => {
  assert.ok(wedding);
  const boxes = wedding.textBoxes.map((b) =>
    b.id === "title" ? { ...b, text: "Custom Title" } : { ...b }
  );
  const synced = syncSampleDesignTextBoxes({
    textBoxes: boxes,
    touched: { subtitle: false, dedication: false },
    locationDisplayName: "Chicago, IL",
    dateValue: "2020-01-02",
  });
  assert.equal(synced.textBoxes.find((b) => b.id === "title")?.text, "Custom Title");
  assert.equal(synced.textBoxes.find((b) => b.id === "subtitle")?.text, "Chicago, IL");
  assert.equal(synced.textBoxes.find((b) => b.id === "dedication")?.text, "January 2, 2020");
});

test("non-sample subtitle text is not overwritten even when untouched", () => {
  assert.ok(wedding);
  const boxes = wedding.textBoxes.map((b) =>
    b.id === "subtitle" ? { ...b, text: "Already customized place" } : { ...b }
  );
  const synced = syncSampleDesignTextBoxes({
    textBoxes: boxes,
    touched: {},
    locationDisplayName: "Paris, France",
    dateValue: "2025-02-14",
  });
  assert.equal(synced.textBoxes.find((b) => b.id === "subtitle")?.text, "Already customized place");
  assert.equal(synced.textBoxes.find((b) => b.id === "dedication")?.text, "February 14, 2025");
});

test("two consecutive location changes leave the untouched subtitle as London", () => {
  assert.ok(wedding);
  const boxes = wedding.textBoxes.map((b) => ({ ...b }));
  const first = syncSampleDesignTextBoxes({
    textBoxes: boxes,
    touched: {},
    locationDisplayName: "Paris, France",
  });
  assert.equal(first.textBoxes.find((b) => b.id === "subtitle")?.text, "Paris, France");
  assert.equal(first.lastAutoSynced.subtitle, "Paris, France");

  const second = syncSampleDesignTextBoxes({
    textBoxes: first.textBoxes,
    touched: {},
    lastAutoSynced: first.lastAutoSynced,
    locationDisplayName: "London, UK",
  });
  assert.equal(second.changed, true);
  assert.equal(second.textBoxes.find((b) => b.id === "subtitle")?.text, "London, UK");
  assert.equal(second.lastAutoSynced.subtitle, "London, UK");
});

test("manual edit after an auto-sync is never overwritten", () => {
  assert.ok(wedding);
  const boxes = wedding.textBoxes.map((b) => ({ ...b }));
  const first = syncSampleDesignTextBoxes({
    textBoxes: boxes,
    touched: {},
    locationDisplayName: "Paris, France",
    dateValue: "2025-02-14",
  });
  const afterManualEdit = first.textBoxes.map((b) =>
    b.id === "subtitle" ? { ...b, text: "Our beach house" } : b
  );
  const second = syncSampleDesignTextBoxes({
    textBoxes: afterManualEdit,
    touched: { subtitle: true },
    lastAutoSynced: first.lastAutoSynced,
    locationDisplayName: "London, UK",
    dateValue: "2026-03-20",
  });
  assert.equal(second.textBoxes.find((b) => b.id === "subtitle")?.text, "Our beach house");
  assert.equal(second.textBoxes.find((b) => b.id === "dedication")?.text, "March 20, 2026");
  assert.equal(second.lastAutoSynced.subtitle, "Paris, France");
  assert.equal(second.lastAutoSynced.dedication, "March 20, 2026");
});

test("mobile handler path syncs untouched sample text on date/location change", () => {
  const mobile = read("src/app/MobileCreate.tsx");
  assert.match(mobile, /import \{ syncSampleDesignTextBoxes \} from "@\/lib\/sampleDesignTextSync"/);
  assert.match(mobile, /import \{ formatDateTimeForLocation \} from "@\/lib\/dateTime"/);
  assert.match(mobile, /const syncSampleTextFromPickers = useCallback\(/);
  assert.match(mobile, /syncSampleDesignTextBoxes\(\{/);
  assert.match(mobile, /lastAutoSynced: state\.sampleDesignLastAutoSynced/);
  assert.match(mobile, /touched: \{ subtitle: subtitleTouched, dedication: dedicationTouched \}/);
  assert.match(
    mobile,
    /const handleDateTimeChange = useCallback\([\s\S]*?syncSampleTextFromPickers\(\{ dateValue:/
  );
  assert.match(
    mobile,
    /const handleLocationChange = useCallback\([\s\S]*?syncSampleTextFromPickers\(\{ locationName:/
  );
  assert.match(mobile, /handleTextBoxTextChange/);
  assert.match(mobile, /setSubtitleTouched\(true\)/);
  assert.match(mobile, /setDedicationTouched\(true\)/);
  assert.doesNotMatch(
    mobile,
    /box\.text === SAMPLE_DESIGN_PLACE|SAMPLE_DESIGN_PLACE ===/
  );

  const store = read("src/lib/store.ts");
  assert.match(store, /sampleDesignLastAutoSynced/);
  assert.match(store, /setSampleDesignLastAutoSynced/);
  assert.match(store, /clearSampleDesignLastAutoSynced/);
});

test("reapplying sample preset resets touch flags so location sync resumes", () => {
  assert.ok(wedding);

  // Simulate: user edited subtitle (touched) → reapply wedding sample → change location.
  // After preset reapply, text is sample again and touch flags must be false so sync works.
  const afterManualEdit = wedding.textBoxes.map((b) =>
    b.id === "subtitle" ? { ...b, text: "Our beach house" } : { ...b }
  );
  const blockedWhileTouched = syncSampleDesignTextBoxes({
    textBoxes: afterManualEdit,
    touched: { subtitle: true, dedication: false },
    lastAutoSynced: { subtitle: null, dedication: null },
    locationDisplayName: "Paris, France",
  });
  assert.equal(blockedWhileTouched.changed, false);
  assert.equal(
    blockedWhileTouched.textBoxes.find((b) => b.id === "subtitle")?.text,
    "Our beach house"
  );

  // applyPreset replaces text boxes with the sample and clears auto-sync provenance.
  const afterPresetReapply = wedding.textBoxes.map((b) => ({ ...b }));
  const clearedLastAutoSynced = { subtitle: null, dedication: null };
  // Touch flags reset to false (EditorExperience + MobileCreate applyPreset wrappers).
  const afterLocation = syncSampleDesignTextBoxes({
    textBoxes: afterPresetReapply,
    touched: { subtitle: false, dedication: false },
    lastAutoSynced: clearedLastAutoSynced,
    locationDisplayName: "Tokyo, Japan",
  });
  assert.equal(afterLocation.changed, true);
  assert.equal(afterLocation.textBoxes.find((b) => b.id === "subtitle")?.text, "Tokyo, Japan");
  assert.equal(afterLocation.lastAutoSynced.subtitle, "Tokyo, Japan");

  const editor = read("src/components/EditorExperience.tsx");
  assert.match(
    editor,
    /const applyPreset = useCallback\(\s*\([\s\S]*?setSubtitleTouched\(false\);\s*setDedicationTouched\(false\);/
  );

  const mobile = read("src/app/MobileCreate.tsx");
  assert.match(
    mobile,
    /const applyPreset = useCallback\(\s*\([\s\S]*?setSubtitleTouched\(false\);\s*setDedicationTouched\(false\);/
  );

  const hook = read("src/hooks/useEditorLogic.ts");
  assert.match(hook, /clearSampleDesignLastAutoSynced\(\)/);
  assert.match(hook, /resolvePresetTextBoxesOnApply\(/);
});

test("applyPreset with preserved custom sky syncs wedding sample text immediately", () => {
  assert.ok(wedding);

  // Reported sequence: user sets custom location + date, then applies Wedding.
  // Preset installs sample wording, but preserved sky must win for subtitle/dedication.
  const customLocation = "Chicago, IL";
  const customDateIso = "2025-02-14T21:00:00.000Z";
  const dateParts = formatDateTimeForLocation(customDateIso, "America/Chicago");
  assert.ok(dateParts?.date, "custom date must format");

  const resolved = resolvePresetTextBoxesOnApply({
    presetTextBoxes: wedding.textBoxes.map((b) => ({ ...b })),
    preserveCustomSky: true,
    locationDisplayName: customLocation,
    dateValue: dateParts.date,
  });

  assert.equal(resolved.changed, true);
  assert.equal(resolved.textBoxes.find((b) => b.id === "title")?.text, SAMPLE_DESIGN_TITLE);
  assert.equal(resolved.textBoxes.find((b) => b.id === "subtitle")?.text, customLocation);
  assert.equal(
    resolved.textBoxes.find((b) => b.id === "dedication")?.text,
    formatSampleDedicationDate(dateParts.date)
  );
  assert.equal(resolved.lastAutoSynced.subtitle, customLocation);
  assert.equal(
    resolved.lastAutoSynced.dedication,
    formatSampleDedicationDate(dateParts.date)
  );

  // Provenance stays in auto-sync state (#293 touch reset): a later picker change still syncs.
  const afterNextPick = syncSampleDesignTextBoxes({
    textBoxes: resolved.textBoxes,
    touched: {},
    lastAutoSynced: resolved.lastAutoSynced,
    locationDisplayName: "London, UK",
    dateValue: "2026-03-20",
  });
  assert.equal(afterNextPick.textBoxes.find((b) => b.id === "subtitle")?.text, "London, UK");
  assert.equal(afterNextPick.textBoxes.find((b) => b.id === "dedication")?.text, "March 20, 2026");
});

test("applyPreset without custom sky keeps preset sample text in auto-sync-ready state", () => {
  assert.ok(wedding);

  const resolved = resolvePresetTextBoxesOnApply({
    presetTextBoxes: wedding.textBoxes.map((b) => ({ ...b })),
    preserveCustomSky: false,
    locationDisplayName: "Chicago, IL",
    dateValue: "2025-02-14",
  });

  assert.equal(resolved.changed, false);
  assert.equal(resolved.textBoxes.find((b) => b.id === "subtitle")?.text, SAMPLE_DESIGN_PLACE);
  assert.equal(resolved.textBoxes.find((b) => b.id === "dedication")?.text, SAMPLE_DESIGN_DATE);
  assert.equal(resolved.lastAutoSynced.subtitle, null);
  assert.equal(resolved.lastAutoSynced.dedication, null);

  // Cleared provenance + sample constants: first picker change still syncs.
  const afterPick = syncSampleDesignTextBoxes({
    textBoxes: resolved.textBoxes,
    touched: {},
    lastAutoSynced: resolved.lastAutoSynced,
    locationDisplayName: "Tokyo, Japan",
    dateValue: "2024-08-01",
  });
  assert.equal(afterPick.changed, true);
  assert.equal(afterPick.textBoxes.find((b) => b.id === "subtitle")?.text, "Tokyo, Japan");
  assert.equal(afterPick.textBoxes.find((b) => b.id === "dedication")?.text, "August 1, 2024");
});

test("hook applyPreset wires preserve-sky sync; MobileCreate shares the hook path", () => {
  const hook = read("src/hooks/useEditorLogic.ts");
  assert.match(hook, /import \{ resolvePresetTextBoxesOnApply, shouldAutofillPresetSky \} from "@\/lib\/sampleDesignTextSync"/);
  assert.match(hook, /import \{ formatDateTimeForLocation \} from "@\/lib\/dateTime"/);
  assert.match(hook, /const preserveCustomSky = !shouldAutofill/);
  assert.match(hook, /resolvePresetTextBoxesOnApply\(\{/);
  assert.match(hook, /setSampleDesignLastAutoSynced\(resolvedText\.lastAutoSynced\)/);

  // MobileCreate / EditorExperience only wrap the shared hook — no second preset text path.
  const mobile = read("src/app/MobileCreate.tsx");
  assert.match(mobile, /applyPreset: hookApplyPreset/);
  assert.doesNotMatch(mobile, /setTextBoxes\(preset\.textBoxes\)/);

  const editor = read("src/components/EditorExperience.tsx");
  assert.match(editor, /applyPreset: hookApplyPreset/);
  assert.doesNotMatch(editor, /setTextBoxes\(preset\.textBoxes\)/);
});
