import assert from "node:assert/strict";
import test from "node:test";
import { mobilePrintChoice, primaryMobilePrintRow } from "../../src/lib/mobilePrintChoice.ts";

const framed = { variant: "poster_framed", includeDigitalAddOn: false };
const hd = { ...framed, includeDigitalAddOn: true, recommended: true };
const card = { ...framed, includeCardAddOn: true };
const plain = { variant: "poster_unframed_16x16", includeDigitalAddOn: false, checkoutAvailable: false };
const rows = [hd, card, plain, framed];

test("fresh links follow the requested SKU and add-on even after another link", () => {
  for (const [sku, flag, expected] of [
    [framed.variant, true, hd],
    [framed.variant, false, framed],
    [plain.variant, true, plain],
    [framed.variant, false, framed],
    [null, false, hd],
  ]) {
    assert.equal(primaryMobilePrintRow(rows, mobilePrintChoice(sku, flag, null, false)), expected);
  }
});

test("exact retry wins over URL, including optional card, without bypassing disabled rows", () => {
  for (const row of rows) {
    const choice = mobilePrintChoice(framed.variant, true, row, false);
    assert.equal(primaryMobilePrintRow(rows, choice), row);
  }
  assert.equal(primaryMobilePrintRow(rows, plain).checkoutAvailable, false);
});

test("app mode excludes HD and an empty list cannot manufacture an offer", () => {
  const choice = mobilePrintChoice(framed.variant, true, hd, true);
  assert.equal(primaryMobilePrintRow([card, framed], choice), framed);
  assert.equal(primaryMobilePrintRow([], choice), null);
});
