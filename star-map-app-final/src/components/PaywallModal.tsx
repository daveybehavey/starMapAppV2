"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CheckoutPlan } from "@/lib/pricing";
import { isPrintSecondCopyPublicEnabled, type PrintVariant } from "@/lib/pricing";
import { isSecondCopyEligibleVariant } from "@/lib/printCatalog";
import type { PaywallCopyVariant } from "@/lib/experiments";
import { trackSelectItem, trackViewItemList } from "@/lib/analytics";
import { useAndroidAppMode } from "@/hooks/useAndroidAppMode";
import { isAndroidAppModeClient } from "@/lib/androidAppMode";
import {
  getPrintDeliveryEstimateLine,
  getPrintProductionTimelineLine,
  getPrintStandardShippingOnlyLine,
  getPrintUrgentHdUpsellLine,
  getPaywallDigitalBullets,
  getPaywallPrintBullets,
} from "@/lib/commerceFacts";
import { getInstantHdPriceLine } from "@/lib/digitalGiftCheckout";
import {
  getPrintProductionReviewDisclosure,
  getPrintShippingDisclosure,
  getPrintFreeShippingOfferLine,
} from "@/lib/printCheckoutConfig";
import { getPrintShippingCountryLabel, getPrintShippingCountryOptions, PRINT_SHIPPING_COUNTRY_PLACEHOLDER_LABEL } from "@/lib/printfulShipping";
import {
  formatPosterShippingFootnote,
  getPaywallPrintCheckoutPresentation,
  isPreferredPaywallPrintRow,
  paywallPrintCheckoutRowKey,
  type PaywallPrintCheckoutPresentationRow,
} from "@/lib/paywallPrintCheckout";
import { PrintGiftDecisionPanel } from "@/components/PrintGiftDecisionPanel";
import { CheckoutLegalNotice } from "@/components/CheckoutLegalNotice";
import {
  DIGITAL_CHECKOUT_SUPPORT_LINE,
  LOVE_IT_GUARANTEE_LINE,
  MERCH_POLICY_LINE,
} from "@/lib/loveItGuarantee";
import { normalizeCheckoutCustomerEmail } from "@/lib/checkoutCustomerEmail";
import {
  getPaywallDialogTitle,
  shouldShowPaywallSubscriptionCancelFooter,
} from "@/lib/paywallDialogCopy";

type PriceLabels = {
  single: string;
  pack3: string;
  subscription: string;
};

function paywallPrintSkuButtonClasses(
  row: PaywallPrintCheckoutPresentationRow,
  preferredPrintVariant: PrintVariant,
  preferredIncludeDigitalAddOn = false,
  preferredIncludeCardAddOn?: boolean,
) {
  const shared =
    "w-full rounded-full border px-4 py-2 text-xs font-semibold transition hover:-translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-70";

  if (row.recommended) {
    return `${shared} border-amber-200/70 bg-amber-400/30 text-amber-50 hover:bg-amber-400/40`;
  }
  if (isPreferredPaywallPrintRow(row, preferredPrintVariant, preferredIncludeDigitalAddOn, preferredIncludeCardAddOn)) {
    return `${shared} border-amber-200/70 bg-amber-400/25 text-amber-50 hover:bg-amber-400/35`;
  }

  return `${shared} border-white/20 bg-white/10 text-amber-50 hover:border-white/35 hover:bg-white/15`;
}

type Props = {
  preferredDigitalPlan?: "single" | "pack3";
  checkoutInFlight: boolean;
  checkoutError: string | null;
  /** Optional recovery CTA label (e.g. "Try HD digital instead") after a failed checkout. */
  checkoutFallbackLabel?: string | null;
  priceLabels: PriceLabels;
  printShippingCountry?: string | null;
  printShippingCountries?: string[];
  onPrintShippingCountryChange?: (country: string) => void;
  variant: PaywallCopyVariant;
  purchaseIntent?: "digital" | "print";
  preferredPrintVariant?: PrintVariant;
  preferredIncludeDigitalAddOn?: boolean;
  preferredIncludeCardAddOn?: boolean;
  /** Lever A second-copy toggle selection, controlled by the editor (like the gift flag). */
  includeSecondCopy?: boolean;
  onIncludeSecondCopyChange?: (includeSecondCopy: boolean) => void;
  /** Wedding gift funnel — tailored paywall copy on the print tab */
  giftPaywallContext?: "wedding";
  showReferralHint?: boolean;
  /** Saved / typed checkout promo code (print codes + digital_comp comps). */
  promoCode?: string;
  onPromoCodeChange?: (code: string) => void;
  /** "This is a gift" (T1), controlled by the editor like the promo code. */
  isGift?: boolean;
  onIsGiftChange?: (isGift: boolean) => void;
  onStartCheckout: (plan: CheckoutPlan, options?: { customerEmail?: string }) => void;
  onCheckoutFallback?: () => void;
  onStartPrintCheckout?: (options: {
    variant: PrintVariant;
    includeDigitalAddOn: boolean;
    includeCardAddOn?: boolean;
    includeSecondCopy?: boolean;
    customerEmail?: string;
  }) => void;
  onClose: () => void;
};

const PAYWALL_COPY: Record<
  PaywallCopyVariant,
  {
    title: string;
    subtitle: string;
    singleCta: string;
    packCta: string;
    subscriptionCta: string;
    badgeLabel: string;
  }
> = {
  control: {
    title: "Buy this map in HD or print",
    subtitle: "You already built this map. Start with one-time HD, or choose a printed gift checkout.",
    singleCta: "Buy this map in HD",
    packCta: "Buy 3 HD exports",
    subscriptionCta: "Start unlimited",
    badgeLabel: "Repeat use",
  },
  value_anchor: {
    title: "Buy this map in HD",
    subtitle: "One HD export unlocks this map. Use packs or unlimited if you plan to create more maps.",
    singleCta: "Buy this map in HD",
    packCta: "Buy 3 HD exports",
    subscriptionCta: "Start unlimited",
    badgeLabel: "Repeat use",
  },
};

export function PaywallModal({
  preferredDigitalPlan,
  checkoutInFlight,
  checkoutError,
  checkoutFallbackLabel = null,
  priceLabels,
  variant,
  purchaseIntent = "digital",
  preferredPrintVariant = "poster_framed",
  preferredIncludeDigitalAddOn = false,
  preferredIncludeCardAddOn,
  includeSecondCopy = false,
  onIncludeSecondCopyChange,
  giftPaywallContext,
  printShippingCountry,
  printShippingCountries = [],
  onPrintShippingCountryChange,
  showReferralHint = false,
  promoCode = "",
  onPromoCodeChange,
  isGift = false,
  onIsGiftChange,
  onStartCheckout,
  onCheckoutFallback,
  onStartPrintCheckout,
  onClose,
}: Props) {
  const copy = PAYWALL_COPY[variant];
  const hasPrintOptions = Boolean(onStartPrintCheckout);
  // Google Play app mode: physical prints only (no digital purchases or links to them).
  const appMode = useAndroidAppMode();
  const [requestedIntent, setActiveIntent] = useState<"digital" | "print">(
    appMode || (hasPrintOptions && purchaseIntent === "print") ? "print" : "digital"
  );
  // Derived (not effect-driven) so the very first app-mode frame is already print-only.
  const activeIntent: "digital" | "print" = appMode ? "print" : requestedIntent;
  const isWeddingGift = giftPaywallContext === "wedding";
  const freeShippingOfferLine = getPrintFreeShippingOfferLine();
  const dialogTitle = getPaywallDialogTitle({
    activeIntent,
    hasPrintOptions,
    isWeddingGift,
    appMode,
    digitalTitle: copy.title,
  });
  // Subscription cancel belongs on the unlimited card, not the shared footer (esp. print / one-off).
  const showSubscriptionCancelFooter = shouldShowPaywallSubscriptionCancelFooter({
    activeIntent,
    appMode,
    subscriptionSelected: false,
  });
  const dialogSubtitle =
    isWeddingGift && activeIntent === "print" && hasPrintOptions && appMode
      ? `Recommended presentation: a framed, wall-ready print from the same approved design. ${
          freeShippingOfferLine ? `${freeShippingOfferLine} ` : ""
        }Shipping total is shown before you pay.`
      : isWeddingGift && activeIntent === "print" && hasPrintOptions
      ? freeShippingOfferLine
        ? `Recommended presentation: framed + HD — wall-ready print plus HD digital from the same design. ${freeShippingOfferLine} Shipping total is shown before you pay.`
        : "Recommended presentation: framed + HD — a wall-ready print plus HD digital from the same approved design. Shipping is shown before you pay."
      : activeIntent === "print" && hasPrintOptions
        ? "Choose your gift format. Framed is the gift-ready path; unframed is the lower-cost option."
        : copy.subtitle;
  const [printUpsellHint, setPrintUpsellHint] = useState<string | null>(null);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const shippingDisclosure = getPrintShippingDisclosure();
  const viewedListsRef = useRef<Set<string>>(new Set());
  const resolvedRecoveryEmail = normalizeCheckoutCustomerEmail(recoveryEmail);
  const instantHdPriceLine = getInstantHdPriceLine();
  const printShippingCountryOptions = useMemo(
    () => getPrintShippingCountryOptions(printShippingCountries),
    [printShippingCountries]
  );
  const secondCopyOffered = isPrintSecondCopyPublicEnabled();
  const printRows = useMemo(
    () => {
      const rows = getPaywallPrintCheckoutPresentation(
        printShippingCountry,
        preferredPrintVariant,
        includeSecondCopy && secondCopyOffered
      );
      return appMode ? rows.filter((row) => !row.includeDigitalAddOn) : rows;
    },
    [printShippingCountry, appMode, preferredPrintVariant, includeSecondCopy, secondCopyOffered]
  );

  const posterShippingFootnote = useMemo(
    () => formatPosterShippingFootnote(printShippingCountry),
    [printShippingCountry]
  );

  // Lever A (S94-4-F9, corrected in PR #479 fix round 1): the second
  // copy's price is NOT shown beside the checkbox — each row below
  // buys its own variant, so the copy is priced per row instead
  // (row.secondCopyPriceLine, from the canonical 90%-of-tier helper).
  // A single label priced from the preferred variant advertised the
  // framed copy price ($89.10) beside an unframed row whose copy
  // costs $44.10, and vice versa.
  // The merch policy line is shown once per surface (S94-4-F5), and
  // only when a merch row is actually on offer.
  const hasMerchPrintRow = printRows.some((row) => row.variant === "mug_11oz");

  const canPrintCheckout = Boolean(printShippingCountry);

  // ── Focus management ────────────────────────────────────────────────────────
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    // Save caller focus so we can restore it on close
    previousFocusRef.current = document.activeElement;
    // Move focus into the dialog immediately
    dialogRef.current?.focus();
    return () => {
      if (previousFocusRef.current instanceof HTMLElement) {
        previousFocusRef.current.focus();
      }
    };
  }, []);

  // Focus trap + Escape handler consolidated in one listener
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;

      const focusableSelectors =
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(focusableSelectors)
      ).filter((el) => !el.closest("[hidden]"));

      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || document.activeElement === dialogRef.current) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    },
    [onClose]
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // ── Analytics ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!hasPrintOptions) {
      setActiveIntent("digital");
      return;
    }
    setActiveIntent(appMode || purchaseIntent === "print" ? "print" : "digital");
  }, [hasPrintOptions, purchaseIntent, appMode]);

  useEffect(() => {
    if (printShippingCountry) {
      setPrintUpsellHint(null);
    }
  }, [printShippingCountry]);

  useEffect(() => {
    // App mode: never record impressions for digital offers the user cannot see.
    // Read the pre-paint DOM flag directly so the first effect run is already correct.
    const inAppMode = appMode || isAndroidAppModeClient();
    if (!inAppMode && !viewedListsRef.current.has("paywall_digital_options")) {
      trackViewItemList({
        itemListId: "paywall_digital_options",
        itemListName: "Paywall digital options",
        items: [
          { plan: "single", orderType: "digital", index: 0 },
          { plan: "pack3", orderType: "digital", index: 1 },
          { plan: "subscription", orderType: "digital", index: 2 },
        ],
      });
      viewedListsRef.current.add("paywall_digital_options");
    }

    if (!hasPrintOptions) return;

    const listId = activeIntent === "print" ? "paywall_print_options" : "paywall_print_upsell";
    if (viewedListsRef.current.has(listId)) return;

    trackViewItemList({
      itemListId: listId,
      itemListName: activeIntent === "print" ? "Paywall print options" : "Paywall print upsell",
      // Impressions must mirror the rows actually rendered (printRows) —
      // since M03 the offer set can prepend the shopper's selected variant
      // (e.g. the mug), and selection events report the presentation index.
      // The inAppMode filter keeps the app-mode rule: no digital add-on
      // impressions when running as the Android app.
      items: printRows.filter((row) => !inAppMode || !row.includeDigitalAddOn).map((row) => ({
        plan: "single",
        orderType: "print" as const,
        printVariant: row.variant,
        includeDigitalAddOn: row.includeDigitalAddOn,
        includeCardAddOn: row.includeCardAddOn,
        index: row.index,
      })),
    });
    viewedListsRef.current.add(listId);
  }, [activeIntent, hasPrintOptions, appMode, printRows]);

  const handleDigitalCheckoutClick = (plan: CheckoutPlan) => {
    trackSelectItem({
      itemListId: "paywall_digital_options",
      itemListName: "Paywall digital options",
      item: {
        plan,
        orderType: "digital",
        index: plan === "single" ? 0 : plan === "pack3" ? 1 : 2,
      },
    });
    onStartCheckout(plan, resolvedRecoveryEmail ? { customerEmail: resolvedRecoveryEmail } : undefined);
  };

  const handlePrintCheckoutClick = (
    row: PaywallPrintCheckoutPresentationRow,
    listId: "paywall_print_options" | "paywall_print_upsell"
  ) => {
    setPrintUpsellHint(null);
    trackSelectItem({
      itemListId: listId,
      itemListName: listId === "paywall_print_options" ? "Paywall print options" : "Paywall print upsell",
      item: {
        plan: "single",
        orderType: "print",
        printVariant: row.variant,
        includeDigitalAddOn: row.includeDigitalAddOn,
        includeCardAddOn: row.includeCardAddOn,
        index: row.index,
      },
    });
    onStartPrintCheckout?.({
      variant: row.variant,
      includeDigitalAddOn: row.includeDigitalAddOn,
      includeCardAddOn: row.includeCardAddOn,
      includeSecondCopy:
        includeSecondCopy && secondCopyOffered && isSecondCopyEligibleVariant(row.variant),
      ...(resolvedRecoveryEmail ? { customerEmail: resolvedRecoveryEmail } : {}),
    });
  };

  const handlePrintUpsellClick = (row: PaywallPrintCheckoutPresentationRow) => {
    if (!canPrintCheckout) {
      setActiveIntent("print");
      setPrintUpsellHint("Select your shipping country first so we can show the correct print checkout.");
      return;
    }
    handlePrintCheckoutClick(row, "paywall_print_upsell");
  };

  // ── Tab ordering ────────────────────────────────────────────────────────────
  const tabs: { id: "digital" | "print"; label: string }[] =
    purchaseIntent === "print"
      ? [
          { id: "print", label: "Printed gift" },
          { id: "digital", label: "Digital HD" },
        ]
      : [
          { id: "digital", label: "Digital HD" },
          { id: "print", label: "Printed gift" },
        ];

  // ── Per-tab bullet list ──────────────────────────────────────────────────────
  const bullets = activeIntent === "print" ? getPaywallPrintBullets({ appMode }) : getPaywallDigitalBullets();

  return (
    <div
      data-paywall-modal="open"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 px-4 py-8"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="paywall-dialog-title"
        aria-describedby="paywall-dialog-desc"
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-amber-200 bg-[rgba(247,241,227,0.95)] p-5 shadow-2xl shadow-black/25 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header row: title + close button */}
        <div className="flex items-start justify-between gap-3">
          <h3 id="paywall-dialog-title" className="text-midnight text-lg font-semibold">
            {dialogTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close purchase options"
            className="hover:text-midnight flex-shrink-0 rounded-full p-1 text-neutral-500 transition hover:bg-black/10 focus:ring-2 focus:ring-amber-700 focus:outline-none"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </div>

        <p id="paywall-dialog-desc" className="mt-2 text-xs text-neutral-700">
          {dialogSubtitle}
        </p>
        <ul className="mt-3 space-y-1 text-xs text-neutral-700" aria-label="What's included">
          {bullets.map((b) => (
            <li key={b}>• {b}</li>
          ))}
        </ul>
        {activeIntent === "digital" && !appMode && (
          <p className="mt-3 rounded-xl border border-amber-200/70 bg-white/70 px-3 py-2 text-[11px] font-medium text-neutral-700">
            Just need this one map? The one-time HD option is enough. Packs and unlimited only make sense for
            repeat exports.
          </p>
        )}

        {hasPrintOptions && !appMode && (
          <div
            role="tablist"
            aria-label="Purchase type"
            className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-amber-200/70 bg-white/70 p-1"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeIntent === tab.id}
                aria-controls={`paywall-tab-panel-${tab.id}`}
                id={`paywall-tab-${tab.id}`}
                onClick={() => setActiveIntent(tab.id)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeIntent === tab.id
                    ? tab.id === "print"
                      ? "bg-[#0b1433] text-amber-100 shadow-sm"
                      : "text-midnight bg-amber-400 shadow-sm"
                    : "text-neutral-700 hover:bg-white/80"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Polite status for screen readers when checkout is in-flight */}
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {checkoutInFlight ? "Opening secure checkout, please wait." : ""}
        </div>

        {hasPrintOptions && (
          <div
            id="paywall-tab-panel-print"
            role="tabpanel"
            aria-labelledby="paywall-tab-print"
            hidden={activeIntent !== "print"}
            className="mt-4 grid gap-3 text-sm"
          >
            {onStartPrintCheckout && (
              <div className="rounded-xl border border-white/20 bg-[#0b1433] p-3 text-amber-50">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">Printed gift checkout</p>
                  <span className="rounded-full border border-amber-200/40 bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-100 uppercase">
                    Physical delivery
                  </span>
                </div>
                <p className="mt-1 text-xs text-amber-100/80">
                  Your current map is attached automatically. Shipping shows before payment.{" "}
                  {getPrintProductionReviewDisclosure()} {shippingDisclosure}
                </p>
                {printShippingCountries.length > 0 && (
                  <div className="mt-3" data-testid="print-shipping-country-control">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="paywall-print-country"
                        className="text-[11px] font-semibold text-amber-100/80"
                      >
                        Shipping country
                      </label>
                      {printShippingCountry ? (
                        <span
                          className="text-[10px] font-semibold tracking-wide text-amber-100/90 uppercase"
                          data-testid="change-shipping-country-hint"
                        >
                          Change country
                        </span>
                      ) : null}
                    </div>
                    <select
                      id="paywall-print-country"
                      value={printShippingCountry ?? ""}
                      onChange={(event) => onPrintShippingCountryChange?.(event.target.value)}
                      aria-label="Change shipping country"
                      className="print-country-select text-midnight mt-1 w-full rounded-lg border border-amber-200/50 bg-white px-3 py-2 text-xs"
                      style={{ color: "#111827", WebkitTextFillColor: "#111827", colorScheme: "light" }}
                    >
                      <option
                        value=""
                        className="text-midnight"
                        style={{ color: "#111827", backgroundColor: "#ffffff" }}
                      >
                        {PRINT_SHIPPING_COUNTRY_PLACEHOLDER_LABEL}
                      </option>
                      {printShippingCountryOptions.map((country) => (
                        <option
                          key={country.code}
                          value={country.code}
                          className="text-midnight"
                          style={{ color: "#111827", backgroundColor: "#ffffff" }}
                        >
                          {country.label}
                        </option>
                      ))}
                    </select>
                    {!canPrintCheckout && (
                      <p className="mt-1 text-[10px] text-amber-100/80">
                        Select a shipping country to continue.
                      </p>
                    )}
                    {printShippingCountry ? (
                      <p className="mt-1 text-[10px] text-amber-100/80">
                        Shipping is priced for {getPrintShippingCountryLabel(printShippingCountry)}.
                        {posterShippingFootnote
                          ? ` Estimated: ${posterShippingFootnote} (carrier transit after production — not the full delivery date).`
                          : ""}{" "}
                        Shipping elsewhere? Change country here before checkout.
                      </p>
                    ) : null}
                  </div>
                )}
                <CheckoutLegalNotice tone="dark" className="mt-3" />
                {secondCopyOffered && onIncludeSecondCopyChange && isSecondCopyEligibleVariant(preferredPrintVariant) ? (
                  <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-amber-100/90">
                    <input
                      type="checkbox"
                      checked={includeSecondCopy}
                      onChange={(event) => onIncludeSecondCopyChange(event.target.checked)}
                      className="h-4 w-4 shrink-0 accent-amber-300"
                    />
                    <span>
                      <span className="font-semibold text-amber-100">Add a second copy — 10% off</span>{" "}
                      — a second copy of the same print, in the same parcel. Its price is shown on
                      each format below.
                    </span>
                  </label>
                ) : null}
                <div className="mt-3 grid gap-2">
                  {printRows.map((row) => (
                    <div key={paywallPrintCheckoutRowKey(row)}>
                      <button
                        type="button"
                        onClick={() => handlePrintCheckoutClick(row, "paywall_print_options")}
                        disabled={checkoutInFlight || !canPrintCheckout || !row.checkoutAvailable}
                        className={paywallPrintSkuButtonClasses(
                          row,
                          preferredPrintVariant,
                          preferredIncludeDigitalAddOn,
                          preferredIncludeCardAddOn,
                        )}
                      >
                        {checkoutInFlight ? (
                          "Opening secure checkout..."
                        ) : (
                          <>
                            <span className="block font-semibold">{row.headline}</span>
                            <span className="mt-0.5 block text-[10px] font-normal text-amber-100/95">
                              {row.secondaryLine}
                            </span>
                          </>
                        )}
                      </button>
                      <p className="mt-1 px-1 text-[10px] leading-snug text-amber-100/80">
                        {getPrintDeliveryEstimateLine({
                          variant: row.variant,
                          country: printShippingCountry,
                        })}
                      </p>
                      {row.unavailableNote ? (
                        <p className="mt-0.5 px-1 text-[10px] leading-snug font-semibold text-rose-200">
                          {row.unavailableNote}
                        </p>
                      ) : row.freeShippingProgressLine ? (
                        <p className="mt-0.5 px-1 text-[10px] leading-snug text-amber-100/80">
                          {row.freeShippingProgressLine}
                        </p>
                      ) : null}
                      {secondCopyOffered && row.secondCopyPriceLine ? (
                        <p className="mt-0.5 px-1 text-[10px] leading-snug text-amber-100/80">
                          {row.secondCopyPriceLine}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
                {printUpsellHint ? (
                  <p className="mt-2 rounded-lg border border-amber-200/25 bg-white/10 px-3 py-2 text-[11px] text-amber-100">
                    {printUpsellHint}
                  </p>
                ) : null}
                {printShippingCountries.length > 0 && (
                  <>
                <div
                  className="mt-3 space-y-1 rounded-lg border border-amber-200/20 bg-white/5 px-3 py-2 text-[10px] leading-relaxed text-amber-100/85"
                  data-testid="paywall-print-delivery-info"
                >
                  <p className="font-semibold text-amber-50">Delivery timing</p>
                  <p>{getPrintProductionTimelineLine()}</p>
                  <p>
                    {getPrintDeliveryEstimateLine({
                      variant: preferredPrintVariant,
                      country: printShippingCountry,
                    })}
                  </p>
                  <p>{getPrintStandardShippingOnlyLine()}</p>
                  {!appMode && (
                    <p className="font-medium text-amber-50">
                      {getPrintUrgentHdUpsellLine(instantHdPriceLine)}
                    </p>
                  )}
                </div>
                <PrintGiftDecisionPanel
                  printShippingCountry={printShippingCountry}
                  sizingVariant={preferredPrintVariant}
                  compact
                />
                  </>
                )}
                {/* S94-4-F5: the guarantee / merch policy copy appears ONCE
                    for the panel, beside the purchase rows — not repeated
                    under every button. Wording is unchanged; the returns
                    page carries the full policy. */}
                <div className="mt-3 space-y-1 px-1 text-[10px] leading-snug text-amber-100/75">
                  <p>
                    {LOVE_IT_GUARANTEE_LINE}{" "}
                    <a
                      href="/returns"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-2 hover:text-white"
                    >
                      Returns &amp; exchanges
                    </a>
                  </p>
                  {hasMerchPrintRow ? <p>{MERCH_POLICY_LINE}</p> : null}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-3">
          <label htmlFor="paywall-recovery-email" className="text-[11px] font-semibold text-neutral-700">
            Email for checkout recovery (optional)
          </label>
          <input
            id="paywall-recovery-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={recoveryEmail}
            onChange={(event) => setRecoveryEmail(event.target.value)}
            placeholder="you@example.com"
            className="text-midnight mt-1 w-full rounded-lg border border-amber-200/70 bg-white px-3 py-2 text-xs"
          />
          <p className="mt-1 text-[10px] text-neutral-600">
            Helps us email a recovery link if checkout expires. You can also enter email on Stripe Checkout.
          </p>
        </div>

        {onPromoCodeChange && !appMode ? (
          <div className="mt-3">
            <label htmlFor="paywall-promo-code" className="text-[11px] font-semibold text-neutral-700">
              Promo code (optional)
            </label>
            <input
              id="paywall-promo-code"
              name="promotionCode"
              data-testid="promotionCode-input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={promoCode}
              onChange={(event) => onPromoCodeChange(event.target.value)}
              placeholder="Enter code"
              className="text-midnight mt-1 w-full rounded-lg border border-amber-200/70 bg-white px-3 py-2 text-xs uppercase tracking-wide"
            />
            <p className="mt-1 text-[10px] text-neutral-600">
              {activeIntent === "print"
                ? "Print promo codes apply at checkout. You can also enter a code on the payment page."
                : "Valid codes for one-time HD apply at checkout. Packs and subscriptions do not accept promo codes."}
            </p>
          </div>
        ) : null}

        {onIsGiftChange && !appMode ? (
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-neutral-700">
            <input
              type="checkbox"
              checked={isGift}
              onChange={(event) => onIsGiftChange(event.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#0b1a30]"
            />
            <span>
              <span className="font-semibold text-neutral-900">This is a gift</span> — we won&apos;t
              email you a review request for this order.
            </span>
          </label>
        ) : null}

        {/* ── Digital tab panel ─────────────────────────────────────────────── */}
        <div
          id="paywall-tab-panel-digital"
          role={hasPrintOptions ? "tabpanel" : undefined}
          aria-labelledby={hasPrintOptions ? "paywall-tab-digital" : undefined}
          hidden={appMode || (hasPrintOptions ? activeIntent !== "digital" : undefined)}
          className="mt-4 grid gap-3 text-sm"
        >
          <div className="rounded-xl border border-amber-200/70 bg-white/70 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-midnight text-sm font-semibold">One HD export{preferredDigitalPlan === "single" ? " — selected from Meta shop" : ""}</p>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-900 uppercase">
                    One-time
                  </span>
                </div>
                <p className="text-xs text-neutral-600">
                  1 print-ready download for this map • no subscription
                </p>
              </div>
              <div className="text-right text-sm font-semibold text-amber-800">
                <span>{priceLabels.single}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleDigitalCheckoutClick("single")}
              disabled={checkoutInFlight}
              className="text-midnight mt-3 w-full rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 px-4 py-2 text-sm font-semibold shadow-md transition hover:-translate-y-[1px] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {checkoutInFlight ? "Starting checkout..." : copy.singleCta}
            </button>
            <CheckoutLegalNotice className="mt-2" />
            <p className="mt-2 text-[11px] text-neutral-600">
              HD download right after payment — no shipping wait.
            </p>
            <p className="mt-1 text-[10px] text-neutral-600">{DIGITAL_CHECKOUT_SUPPORT_LINE}</p>
            <p className="mt-1 text-[11px] text-neutral-600">
              Use this when you only need this one finished map.
            </p>
          </div>

          <div className="rounded-xl border border-amber-200/70 bg-white/70 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-midnight text-sm font-semibold">3-credit pack{preferredDigitalPlan === "pack3" ? " — selected from Meta shop" : ""}</p>
                <p className="text-xs text-neutral-600">
                  Use when you plan to make more maps, revisions, or gifts
                </p>
              </div>
              <div className="text-right text-sm font-semibold text-amber-800">{priceLabels.pack3}</div>
            </div>
            <button
              type="button"
              onClick={() => handleDigitalCheckoutClick("pack3")}
              disabled={checkoutInFlight}
              className="text-midnight mt-3 w-full rounded-full border border-amber-200 bg-white/80 px-4 py-2 text-sm font-semibold shadow-sm transition hover:-translate-y-[1px] hover:shadow disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {copy.packCta}
            </button>
            <p className="mt-2 text-[11px] text-neutral-600">
              Each HD export uses one credit from this pack — unlocks right after payment.
            </p>
            <p className="mt-1 text-[10px] text-neutral-600">{DIGITAL_CHECKOUT_SUPPORT_LINE}</p>
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-100/70 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-midnight text-sm font-semibold">Unlimited monthly</p>
                  <span className="text-midnight rounded-full bg-amber-300/80 px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
                    {copy.badgeLabel}
                  </span>
                </div>
                <p className="text-xs text-neutral-700">
                  Unlimited HD exports • made for 3+ maps a month • cancel anytime
                </p>
              </div>
              <div className="text-right text-sm font-semibold text-amber-900">
                {priceLabels.subscription}
                <span className="text-xs text-amber-900/70">/mo</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleDigitalCheckoutClick("subscription")}
              disabled={checkoutInFlight}
              className="mt-3 w-full rounded-full bg-[#0b1433] px-4 py-2 text-sm font-semibold text-amber-100 shadow-md transition hover:-translate-y-[1px] hover:bg-[#0b1a40] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {checkoutInFlight ? "Starting checkout..." : copy.subscriptionCta}
            </button>
            <p className="mt-2 text-[11px] text-amber-950/80">
              HD exports while active — cancel anytime.
            </p>
            <p className="mt-1 text-[10px] text-amber-950/70">{DIGITAL_CHECKOUT_SUPPORT_LINE}</p>
          </div>

          {onStartPrintCheckout && (
            <div className="rounded-xl border border-white/20 bg-[#0b1433] p-3 text-amber-50">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Prefer a physical print?</p>
                <span className="rounded-full border border-amber-200/40 bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-100 uppercase">
                  Gifts
                </span>
              </div>
              <p className="mt-1 text-xs text-amber-100/80">
                Ships to your address. Add digital access now or later.
              </p>
              {!canPrintCheckout && (
                <p className="mt-2 rounded-lg border border-amber-200/25 bg-white/10 px-3 py-2 text-[11px] text-amber-100">
                  Choose your shipping country on the print tab first so checkout uses the correct route and
                  shipping price.
                </p>
              )}
              <div className="mt-3 grid gap-2">
                {printRows.map((row) => (
                  <div key={`upsell-${paywallPrintCheckoutRowKey(row)}`}>
                    <button
                      type="button"
                      onClick={() => handlePrintUpsellClick(row)}
                      disabled={checkoutInFlight || (canPrintCheckout && !row.checkoutAvailable)}
                      className={paywallPrintSkuButtonClasses(
                        row,
                        preferredPrintVariant,
                        preferredIncludeDigitalAddOn,
                        preferredIncludeCardAddOn,
                      )}
                    >
                      {checkoutInFlight ? (
                        "Opening secure checkout..."
                      ) : (
                        <>
                          <span className="block font-semibold">{row.headline}</span>
                          <span className="mt-0.5 block text-[10px] font-normal text-amber-100/95">
                            {canPrintCheckout ? row.secondaryLine : "Open print tab to finish"}
                          </span>
                        </>
                      )}
                    </button>
                    {canPrintCheckout && row.unavailableNote ? (
                      <p className="mt-1 px-1 text-[10px] leading-snug font-semibold text-rose-200">
                        {row.unavailableNote}
                      </p>
                    ) : canPrintCheckout && row.freeShippingProgressLine ? (
                      <p className="mt-1 px-1 text-[10px] leading-snug text-amber-100/80">
                        {row.freeShippingProgressLine}
                      </p>
                    ) : null}
                    {canPrintCheckout && secondCopyOffered && row.secondCopyPriceLine ? (
                      <p className="mt-1 px-1 text-[10px] leading-snug text-amber-100/80">
                        {row.secondCopyPriceLine}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
              {/* S94-4-F5: one policy block for this surface too (these
                  buttons start print checkout directly). */}
              <div className="mt-3 space-y-1 px-1 text-[10px] leading-snug text-amber-100/75">
                <p>
                  {LOVE_IT_GUARANTEE_LINE}{" "}
                  <a
                    href="/returns"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-white"
                  >
                    Returns &amp; exchanges
                  </a>
                </p>
                {hasMerchPrintRow ? <p>{MERCH_POLICY_LINE}</p> : null}
              </div>
            </div>
          )}
        </div>

        <p className="mt-4 text-[11px] text-neutral-600">
          Secure checkout — card, Apple Pay, Google Pay, and Link on supported devices.
          {showSubscriptionCancelFooter ? " Subscription can be canceled anytime." : ""} Need help?{" "}
          <a href="mailto:support@starmapco.com" className="underline hover:text-neutral-900">
            support@starmapco.com
          </a>
        </p>
        {showReferralHint && (
          <p className="mt-1 text-[11px] text-neutral-600">
            Referral offers apply automatically at checkout when available.
          </p>
        )}
        {checkoutError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700"
          >
            <p>{checkoutError}</p>
            {checkoutFallbackLabel && onCheckoutFallback ? (
              <button
                type="button"
                disabled={checkoutInFlight}
                onClick={onCheckoutFallback}
                className="mt-2 w-full rounded-full border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-800 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {checkoutFallbackLabel}
              </button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
