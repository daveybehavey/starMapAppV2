import type { PaywallPrintCheckoutRow } from "@/lib/printCatalog";
import type { PrintVariant } from "@/lib/printCatalog";
import { isSecondCopyEligibleVariant, resolvePaywallOfferRows } from "@/lib/printCatalog";
import { formatPrice, getPrintPricingTiers, getPrintSecondCopyPriceCents } from "@/lib/pricing";
import { formatPrintShippingEstimate, getPrintShippingCountryLabel } from "@/lib/printfulShipping";
import {
  getPrintFreeShippingThresholdCents,
  getPrintMerchandiseSubtotalCents,
  qualifiesForPrintFreeShipping,
} from "@/lib/printFreeShipping";
import { evaluatePrintMarginForCheckout } from "@/lib/printMargin";

export type PaywallPrintCheckoutPresentationRow = PaywallPrintCheckoutRow & {
  index: number;
  headline: string;
  secondaryLine: string;
  /**
   * S94-4-F2 preflight: false when the checkout route's margin guard
   * would refuse this exact row for the selected shipping country, so
   * the surface can say so BEFORE the buyer clicks instead of failing
   * the checkout request. Always true when no country is selected (the
   * surface already gates on country selection) or the guard is off.
   */
  checkoutAvailable: boolean;
  /** Buyer-facing reason when checkoutAvailable is false; null otherwise. */
  unavailableNote: string | null;
  /**
   * S94-4-F8 (Lever B progress): "Add $X more for free shipping" while
   * this row's merchandise subtotal is below the free-shipping
   * threshold; null once it qualifies (the secondary line already says
   * "free shipping") or when the threshold is not configured.
   */
  freeShippingProgressLine: string | null;
  /**
   * Lever A (S94-4-F9, corrected in PR #479 fix round 1): THIS row's
   * own second-copy price, from the canonical 90%-of-tier helper.
   * The price lives on the row — never on the shared checkbox label —
   * because each row buys its own variant: a label priced from the
   * preferred variant advertised $89.10 (framed) beside an unframed
   * row whose copy actually costs $44.10, and vice versa. Null for
   * variants that cannot take a second copy.
   */
  secondCopyPriceLine: string | null;
};

export function getPaywallPrintCheckoutPresentation(
  printShippingCountry: string | null | undefined,
  preferredVariant?: PrintVariant | string | null,
  includeSecondCopy = false,
): PaywallPrintCheckoutPresentationRow[] {
  const tiers = getPrintPricingTiers();

  // Offer set follows the shopper's selected variant (see
  // resolvePaywallOfferRows in printCatalog.ts — M03: a mug-led shopper
  // gets a mug row; the base posters + canvas set is otherwise unchanged).
  const offerRows = resolvePaywallOfferRows(preferredVariant);

  return offerRows.map((row, index) => {
    const tier = tiers[row.variant];
    const headline = row.headline ?? tier.label;
    const productPrice = formatPrice(tier.amountCents, tier.currency);
    // Lever A: with the second-copy toggle on, an eligible row's total
    // includes the copy at its 90% price (via the same subtotal helper
    // the checkout route's free-shipping decision mirrors), so the
    // displayed total and shipping label stay truthful to checkout.
    const rowIncludeSecondCopy = includeSecondCopy && isSecondCopyEligibleVariant(row.variant);
    const merchandiseSubtotalCents = getPrintMerchandiseSubtotalCents({
      variant: row.variant,
      includeDigitalAddOn: row.includeDigitalAddOn,
      includeCardAddOn: row.includeCardAddOn,
      includeSecondCopy: rowIncludeSecondCopy,
    });
    const qualifiesForFreeShipping = qualifiesForPrintFreeShipping(merchandiseSubtotalCents);
    const shippingLabel = qualifiesForFreeShipping
      ? "free shipping"
      : formatPrintShippingEstimate(row.variant, printShippingCountry ?? null, "shipping");
    // Lever B progress (S94-4-F8): the threshold is a USD merchandise
    // figure in both markets (see printFreeShipping), so the remaining
    // amount is formatted as USD exactly like the threshold label.
    const freeShippingThresholdCents = getPrintFreeShippingThresholdCents();
    const freeShippingProgressLine =
      !qualifiesForFreeShipping &&
      freeShippingThresholdCents !== null &&
      merchandiseSubtotalCents < freeShippingThresholdCents
        ? `Add ${formatPrice(freeShippingThresholdCents - merchandiseSubtotalCents, "usd")} more for free shipping`
        : null;
    // Margin-guard preflight (S94-4-F2): run the SAME evaluation the
    // checkout route runs for this row + country, with the same
    // shipping charge the route passes it — 0 once free shipping
    // applies, otherwise the rate-table estimate (the evaluator's own
    // fallback when shippingChargeCents is null, which is the dynamic
    // rate path wrangler.toml declares). The promo case stays with the
    // route: a code's discount is only known to Stripe, and the route
    // answers it with its own promo-specific message. No country yet →
    // no signal (the surface already asks for a country first).
    let checkoutAvailable = true;
    let unavailableNote: string | null = null;
    if (printShippingCountry) {
      const marginEvaluation = evaluatePrintMarginForCheckout({
        variant: row.variant,
        shippingCountry: printShippingCountry,
        shippingChargeCents: qualifiesForFreeShipping ? 0 : null,
        includeDigitalAddOn: row.includeDigitalAddOn,
        includeCardAddOn: row.includeCardAddOn,
        includeSecondCopy: rowIncludeSecondCopy,
      });
      if (!marginEvaluation.allowed) {
        checkoutAvailable = false;
        unavailableNote = `Not available for ${getPrintShippingCountryLabel(
          printShippingCountry,
        )} at this price — please pick a different country or format.`;
      }
    }
    // Bundle rows (print + add-on) lead with the bundle TOTAL, matching the
    // marketing pages' bundle lines (e.g. "$106.00 USD framed + HD · free
    // shipping" from getFramedHdBundlePriceLine); the headline names the
    // components. Single-product rows keep the product price + shipping
    // estimate construction used sitewide.
    const isBundleRow = Boolean(row.includeDigitalAddOn || row.includeCardAddOn);
    const secondaryLine = rowIncludeSecondCopy
      ? `${formatPrice(merchandiseSubtotalCents, tier.currency)} with second copy · ${shippingLabel}`
      : isBundleRow
        ? `${formatPrice(merchandiseSubtotalCents, tier.currency)} · ${shippingLabel}`
        : [productPrice, shippingLabel].join(" + ");
    // Lever A: the copy's price for THIS row's variant, in the same
    // book the row displays — the price and the purchase can never
    // drift apart because both derive from row.variant.
    const secondCopyPriceLine = isSecondCopyEligibleVariant(row.variant)
      ? `Second copy: ${formatPrice(getPrintSecondCopyPriceCents(row.variant), tier.currency)}`
      : null;
    return {
      ...row,
      index,
      headline,
      secondaryLine,
      checkoutAvailable,
      unavailableNote,
      freeShippingProgressLine,
      secondCopyPriceLine,
    };
  });
}

export function paywallPrintCheckoutRowsMatch(
  a: Pick<PaywallPrintCheckoutRow, "variant" | "includeDigitalAddOn" | "includeCardAddOn">,
  b: Pick<PaywallPrintCheckoutRow, "variant" | "includeDigitalAddOn" | "includeCardAddOn">,
): boolean {
  return (
    a.variant === b.variant &&
    a.includeDigitalAddOn === b.includeDigitalAddOn &&
    Boolean(a.includeCardAddOn) === Boolean(b.includeCardAddOn)
  );
}

export function isPreferredPaywallPrintRow(
  row: Pick<PaywallPrintCheckoutRow, "variant" | "includeDigitalAddOn" | "includeCardAddOn">,
  preferredPrintVariant: PrintVariant,
  preferredIncludeDigitalAddOn = false,
  preferredIncludeCardAddOn?: boolean,
): boolean {
  if (preferredIncludeCardAddOn !== undefined && Boolean(row.includeCardAddOn) !== preferredIncludeCardAddOn) {
    return false;
  }
  if (preferredIncludeDigitalAddOn) {
    return row.variant === "poster_framed" && row.includeDigitalAddOn;
  }
  if (row.includeDigitalAddOn) {
    return false;
  }
  return row.variant === preferredPrintVariant;
}

export function paywallPrintCheckoutRowKey(
  row: Pick<PaywallPrintCheckoutRow, "variant" | "includeDigitalAddOn" | "includeCardAddOn">,
): string {
  return `${row.variant}-${row.includeDigitalAddOn ? "hd" : "print"}${row.includeCardAddOn ? "-card" : ""}`;
}

export function formatPosterShippingFootnote(printShippingCountry: string | null | undefined): string | null {
  if (!printShippingCountry) return null;
  // A framed-only order clears the free-shipping threshold on its own
  // (Lever B), so the framed segment must not advertise a shipping charge
  // checkout will not collect — same eligibility check as the rows above.
  const framed = qualifiesForPrintFreeShipping(
    getPrintMerchandiseSubtotalCents({ variant: "poster_framed" }),
  )
    ? "free shipping"
    : formatPrintShippingEstimate("poster_framed", printShippingCountry);
  const unframed = formatPrintShippingEstimate("poster_unframed", printShippingCountry);
  // No trailing period: render sites add their own sentence punctuation.
  return `framed print ${framed}, unframed poster ${unframed}`;
}

/** Desktop editor print panel — multi-column grid */
export function paywallPrintSkuButtonClassesEditorPanel(
  row: PaywallPrintCheckoutPresentationRow,
  preferredPrintVariant: PrintVariant,
  preferredIncludeDigitalAddOn = false,
) {
  const shared =
    "focus:ring-gold inline-flex min-h-[3.25rem] flex-col items-center justify-center rounded-full border px-3 py-2 text-xs font-semibold transition hover:-translate-y-[1px] focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none disabled:cursor-not-allowed disabled:opacity-70";

  if (row.recommended) {
    return `${shared} border-amber-200/70 bg-amber-300/35 text-amber-50 hover:bg-amber-300/45`;
  }
  if (isPreferredPaywallPrintRow(row, preferredPrintVariant, preferredIncludeDigitalAddOn)) {
    return `${shared} border-amber-300/60 bg-amber-200/20 text-amber-100 hover:bg-amber-200/30`;
  }

  return `${shared} border-amber-300/60 bg-amber-100/20 text-amber-100 hover:bg-amber-100/30`;
}

/** Mobile preview strip */
export function paywallPrintSkuButtonClassesMobile(
  row: PaywallPrintCheckoutPresentationRow,
  preferredPrintVariant: PrintVariant,
  preferredIncludeDigitalAddOn = false,
  preferredIncludeCardAddOn?: boolean,
) {
  const shared =
    "inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-sm transition hover:-translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-70";

  if (row.recommended) {
    return `${shared} border-amber-200/70 bg-amber-300/36 text-amber-50 hover:bg-amber-300/46`;
  }
  if (isPreferredPaywallPrintRow(row, preferredPrintVariant, preferredIncludeDigitalAddOn, preferredIncludeCardAddOn)) {
    return `${shared} border-amber-300/50 bg-amber-300/20 text-amber-100 hover:bg-amber-300/30`;
  }

  return `${shared} border-amber-300/50 bg-amber-100/20 text-amber-100 hover:bg-amber-100/30`;
}
