import type { FunnelStep } from "./funnelSteps";
import type { CheckoutOrderType, CheckoutPlan, PrintVariant } from "./pricing";
import { pushDataLayer } from "./googleTagManager";
import { buildGa4MarketingParams } from "./marketingAttributionGa4";
import {
  trackPinterestAddToCart,
  trackPinterestCheckout,
  trackPinterestPageView,
} from "./pinterestTag";

export type EventProps = Record<string, string | number | boolean | undefined | null>;

export const ANALYTICS_STORAGE_KEY = "analytics-consent";
export const PENDING_GA4_PURCHASE_KEY = "ga4:pending-purchase";

/**
 * Google Consent Mode v2 (David's decision, 2026-10-30).
 *
 * gtag.js loads for every visitor. Before the tag configures, the consent
 * default below denies all ad/analytics storage so GA4 receives cookieless
 * pings in denied mode; the banner choice then upgrades (Allow) or restates
 * (Decline) the state via a consent update. functionality/security storage
 * are granted by default — they are not ad/analytics storage.
 */
export const GA_CONSENT_DEFAULT_PARAMS: Record<string, string> = {
  ad_storage: "denied",
  analytics_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  functionality_storage: "granted",
  security_storage: "granted",
};

export const GA_CONSENT_GRANTED_PARAMS: Record<string, string> = {
  ad_storage: "granted",
  analytics_storage: "granted",
  ad_user_data: "granted",
  ad_personalization: "granted",
};

export const GA_CONSENT_DENIED_PARAMS: Record<string, string> = {
  ad_storage: "denied",
  analytics_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
};

/** Push the Consent Mode default. Call after the gtag stub exists, before config. */
export function applyGaConsentDefault() {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("consent", "default", { ...GA_CONSENT_DEFAULT_PARAMS });
}

/** Push a Consent Mode update reflecting the visitor's banner choice. */
export function applyGaConsentUpdate(granted: boolean) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag(
    "consent",
    "update",
    granted ? { ...GA_CONSENT_GRANTED_PARAMS } : { ...GA_CONSENT_DENIED_PARAMS },
  );
}

let posthogPromise: Promise<typeof import("posthog-js").default> | null = null;

type CheckoutAnalyticsInput = {
  plan?: CheckoutPlan | null;
  orderType?: CheckoutOrderType;
  printVariant?: PrintVariant | null;
  includeDigitalAddOn?: boolean;
  includeCardAddOn?: boolean;
  includeSecondCopy?: boolean;
  value?: number | null;
  currency?: string | null;
};

type PurchaseAnalyticsInput = CheckoutAnalyticsInput & {
  transactionId: string;
};

type EcommerceItemInput = CheckoutAnalyticsInput & {
  index?: number;
};

type ItemListAnalyticsInput = {
  itemListId: string;
  itemListName?: string;
  items: EcommerceItemInput[];
};

type ItemSelectionAnalyticsInput = {
  itemListId: string;
  itemListName?: string;
  item: EcommerceItemInput;
};

export const loadPosthogClient = async () => {
  if (!posthogPromise) {
    posthogPromise = import("posthog-js").then((mod) => mod.default);
  }
  return posthogPromise;
};

// Type declarations for third-party analytics on window
type GtagFunction = (
  command: string,
  eventName?: string | Date,
  params?: Record<string, unknown>,
) => void;

declare global {
  interface Window {
    gtag?: GtagFunction;
  }
}

function canTrackAnalytics() {
  if (typeof window === "undefined") return false;
  if (!hasAnalyticsConsent()) return false;
  if (isDoNotTrackEnabled()) return false;
  return true;
}

function getPublicNumber(name: string, fallback: number) {
  const raw = (process.env as Record<string, string | undefined>)[name];
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

const DEFAULT_CURRENCY = (process.env.NEXT_PUBLIC_CURRENCY || "usd").trim().toUpperCase();
const DIGITAL_SINGLE_CENTS = getPublicNumber("NEXT_PUBLIC_PRICE_SINGLE_CENTS", 900);
const DIGITAL_PACK3_CENTS = getPublicNumber("NEXT_PUBLIC_PACK3_PRICE_CENTS", 1900);
const DIGITAL_SUBSCRIPTION_CENTS = getPublicNumber("NEXT_PUBLIC_SUBSCRIPTION_PRICE_CENTS", 1900);
const PRINT_DIGITAL_ADDON_CENTS = getPublicNumber("NEXT_PUBLIC_PRINT_DIGITAL_ADDON_PRICE_CENTS", 700);

const PRINT_VARIANT_BASE_CENTS: Record<PrintVariant, number> = {
  poster_unframed: getPublicNumber("NEXT_PUBLIC_PRINT_UNFRAMED_PRICE_CENTS", 4900),
  poster_unframed_16x16: getPublicNumber("NEXT_PUBLIC_PRINT_UNFRAMED_16X16_PRICE_CENTS", 3900),
  poster_framed: getPublicNumber("NEXT_PUBLIC_PRINT_FRAMED_PRICE_CENTS", 9900),
  canvas_wrap: getPublicNumber("NEXT_PUBLIC_PRINT_CANVAS_WRAP_PRICE_CENTS", 7900),
  mug_11oz: getPublicNumber("NEXT_PUBLIC_PRINT_MUG_11OZ_PRICE_CENTS", 3900),
  card_4x6: getPublicNumber("NEXT_PUBLIC_PRINT_CARD_4X6_PRICE_CENTS", 1900),
};

function canTrackFunnelCounters() {
  if (typeof window === "undefined") return false;
  if (isDoNotTrackEnabled()) return false;
  return true;
}

function removeUndefinedValues<T extends Record<string, unknown>>(value: T): T {
  const out = {} as T;
  for (const [key, field] of Object.entries(value)) {
    if (field !== undefined) {
      (out as Record<string, unknown>)[key] = field;
    }
  }
  return out;
}

export function runWhenIdle(task: () => void, timeout = 1200) {
  if (typeof window === "undefined") return;
  type IdleCallback = (cb: () => void, opts?: { timeout?: number }) => number;
  const idleCallback = (window as Window & { requestIdleCallback?: IdleCallback }).requestIdleCallback;
  if (typeof idleCallback === "function") {
    idleCallback(() => task(), { timeout });
  } else {
    setTimeout(task, timeout);
  }
}

function capturePosthog(event: string, props?: EventProps) {
  if (!canTrackAnalytics()) return;
  const payload = removeUndefinedValues({
    ...props,
    route: window.location.pathname,
  });
  try {
    void loadPosthogClient().then((posthog) => {
      posthog.capture?.(event, payload);
    });
  } catch {
    // silently ignore tracking errors
  }
}

export function track(event: string, props?: EventProps) {
  if (!canTrackAnalytics()) return;
  const payload = removeUndefinedValues({
    ...props,
    route: window.location.pathname,
  });
  try {
    void loadPosthogClient().then((posthog) => {
      posthog.capture?.(event, payload);
    });
    if (typeof window.gtag === "function") {
      window.gtag("event", event, payload);
    }
  } catch {
    // silently ignore tracking errors
  }
}

function getCheckoutItemId(input: CheckoutAnalyticsInput) {
  if (input.orderType === "print") {
    const v = input.printVariant ?? "poster_unframed";
    return `print_${v}`;
  }
  if (input.plan === "pack3") return "digital_pack3";
  if (input.plan === "subscription") return "digital_subscription";
  return "digital_single";
}

function getCheckoutItemName(input: CheckoutAnalyticsInput) {
  if (input.orderType === "print") {
    const v = input.printVariant ?? "poster_unframed";
    const names: Record<PrintVariant, string> = {
      poster_framed: "Custom Framed Star Map Print",
      poster_unframed: "Custom Star Map Print",
      poster_unframed_16x16: "Custom Star Map Print (16×16)",
      canvas_wrap: "Canvas Gallery Wrap Star Map",
      mug_11oz: "Star Map Mug (11 oz)",
      card_4x6: "Star Map Greeting Card",
    };
    const label = names[v];
    return input.includeDigitalAddOn && v === "poster_framed" ? `${label} + HD Download` : label;
  }
  if (input.plan === "pack3") return "HD Digital Export Credits (3)";
  if (input.plan === "subscription") return "Unlimited HD Monthly";
  return "Single HD Digital Download";
}

function estimateCheckoutValue(input: CheckoutAnalyticsInput) {
  if (typeof input.value === "number" && Number.isFinite(input.value) && input.value > 0) {
    return input.value;
  }
  if (input.orderType === "print") {
    const variant = input.printVariant ?? "poster_unframed";
    const base = PRINT_VARIANT_BASE_CENTS[variant] ?? PRINT_VARIANT_BASE_CENTS.poster_unframed;
    const addon =
      (input.includeDigitalAddOn && variant === "poster_framed" ? PRINT_DIGITAL_ADDON_CENTS : 0) +
      // Lever A: the copy at 90% of the base, the same rule pricing.ts applies.
      (input.includeSecondCopy ? Math.round(base * 0.9) : 0);
    const total = base + addon;
    return total / 100;
  }
  if (input.plan === "pack3") return DIGITAL_PACK3_CENTS / 100;
  if (input.plan === "subscription") return DIGITAL_SUBSCRIPTION_CENTS / 100;
  return DIGITAL_SINGLE_CENTS / 100;
}

function getCheckoutCurrency(input: CheckoutAnalyticsInput) {
  return (input.currency || DEFAULT_CURRENCY).trim().toUpperCase();
}

function sendGaEvent(eventName: string, params: Record<string, unknown>) {
  if (!canTrackAnalytics()) return;
  if (typeof window.gtag !== "function") return;
  window.gtag("event", eventName, removeUndefinedValues(params));
}

/**
 * GA-only page view for Consent Mode v2. Consent Mode governs whether GA
 * may use storage/cookies for a hit — it does not gate the ping itself —
 * so this sender deliberately does NOT consult stored consent (unlike
 * sendGaEvent above, which stays consent-gated for custom events).
 * Denied/unset visitors' page views reach GA4 as cookieless pings; the
 * consent default/update queued at bootstrap decides their storage.
 *
 * Do Not Track IS honoured, restoring the pre-Consent-Mode scope exactly:
 * before this sender existed, the GA page_view went through sendGaEvent,
 * whose canTrackAnalytics gate suppressed it when DNT was enabled. DNT
 * never gated tag loading (the bootstrap carried no DNT check), so the
 * check lives here in the sender and nowhere new.
 */
export function sendGaPageView(path: string) {
  if (typeof window === "undefined") return;
  if (isDoNotTrackEnabled()) return;
  if (typeof window.gtag !== "function") return;
  window.gtag("event", "page_view", { page_path: path });
}

function buildGaItem(input: EcommerceItemInput) {
  return removeUndefinedValues({
    item_id: getCheckoutItemId(input),
    item_name: getCheckoutItemName(input),
    item_category: input.orderType === "print" ? "print" : "digital",
    item_variant: input.orderType === "print" ? input.printVariant ?? undefined : input.plan ?? undefined,
    quantity: 1,
    price: estimateCheckoutValue(input),
    index: typeof input.index === "number" ? input.index : undefined,
  });
}

export function trackViewItemList(input: ItemListAnalyticsInput) {
  if (!input.items.length) return;
  sendGaEvent("view_item_list", {
    currency: getCheckoutCurrency(input.items[0]),
    item_list_id: input.itemListId,
    item_list_name: input.itemListName ?? input.itemListId,
    items: input.items.map((item) => buildGaItem(item)),
  });
}

export function trackSelectItem(input: ItemSelectionAnalyticsInput) {
  sendGaEvent("select_item", {
    currency: getCheckoutCurrency(input.item),
    item_list_id: input.itemListId,
    item_list_name: input.itemListName ?? input.itemListId,
    items: [buildGaItem(input.item)],
  });
}

export function trackBeginCheckout(input: CheckoutAnalyticsInput & { source?: string }) {
  const value = estimateCheckoutValue(input);
  const currency = getCheckoutCurrency(input);
  const items = [buildGaItem(input)];
  const marketing = buildGa4MarketingParams();
  sendGaEvent("begin_checkout", {
    currency,
    value,
    items,
    source: input.source,
    ...marketing,
  });
  pushDataLayer({
    event: "begin_checkout",
    currency,
    value,
    source: input.source,
    order_type: input.orderType ?? "digital",
    print_variant: input.printVariant ?? undefined,
    ...marketing,
  });
  if (canTrackAnalytics()) {
    trackPinterestAddToCart({ value, currency });
  }
  track("checkout_started", {
    currency,
    value,
    order_type: input.orderType ?? "digital",
    plan: input.plan ?? undefined,
    print_variant: input.printVariant ?? undefined,
    include_digital_add_on: input.includeDigitalAddOn ?? undefined,
    include_second_copy: input.includeSecondCopy ?? undefined,
    source: input.source,
  });
  trackGrowthLoopEvent("checkout_start", {
    source: input.source ?? "checkout",
    plan: input.orderType === "print" ? (input.printVariant ?? "poster_unframed") : (input.plan ?? "single"),
  });
}

function persistPendingGa4Purchase(input: PurchaseAnalyticsInput) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PENDING_GA4_PURCHASE_KEY, JSON.stringify(input));
  } catch {
    // Ignore storage failures.
  }
}

function ga4ServerPurchaseTrackingEnabled() {
  return process.env.NEXT_PUBLIC_GA4_SERVER_PURCHASES === "true";
}

export function trackPurchaseCompleted(
  input: PurchaseAnalyticsInput,
  options?: { skipAnalytics?: boolean },
) {
  if (options?.skipAnalytics) return;

  // Loop 0 privacy-friendly first-party counter (cookieless, DNT-honored, deduped per transaction).
  if (typeof window !== "undefined" && input.transactionId) {
    const dedupeKey = `growth:purchase:${input.transactionId}`;
    let alreadyCounted = false;
    try {
      if (sessionStorage.getItem(dedupeKey) === "1") {
        alreadyCounted = true;
      } else {
        sessionStorage.setItem(dedupeKey, "1");
      }
    } catch {
      // Ignore storage failures.
    }
    if (!alreadyCounted) {
      trackFunnelStep("purchase", {
        source: input.orderType === "print" ? "print_order" : "digital_order",
        plan: input.orderType === "print" ? (input.printVariant ?? "poster_unframed") : (input.plan ?? "single"),
      });
    }
  }

  const paidTotal =
    typeof input.value === "number" && Number.isFinite(input.value) ? input.value : null;
  const serverOnly =
    ga4ServerPurchaseTrackingEnabled() && (paidTotal === null || paidTotal > 0);

  if (serverOnly) {
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(PENDING_GA4_PURCHASE_KEY);
      } catch {
        // Ignore storage failures.
      }
    }
    const marketing = buildGa4MarketingParams();
    // PostHog revenue still fires client-side when consent is granted (server has no PostHog secret).
    if (canTrackAnalytics()) {
      const value = estimateCheckoutValue(input);
      const currency = getCheckoutCurrency(input);
      capturePosthog("purchase", {
        transaction_id: input.transactionId,
        revenue: value,
        currency: getCheckoutCurrency(input),
        value,
        order_type: input.orderType ?? "digital",
        plan: input.plan ?? undefined,
        print_variant: input.printVariant ?? undefined,
        include_digital_add_on: input.includeDigitalAddOn ?? undefined,
        include_second_copy: input.includeSecondCopy ?? undefined,
        ga4_server_primary: true,
        ...(paidTotal !== null && paidTotal <= 0 ? { free_checkout: true } : {}),
        ...marketing,
      });
      pushDataLayer({
        event: "purchase",
        transaction_id: input.transactionId,
        currency,
        value,
        order_type: input.orderType ?? "digital",
        print_variant: input.printVariant ?? undefined,
        ga4_server_primary: true,
        ...marketing,
      });
      trackPinterestCheckout({ value, currency, orderId: input.transactionId });
    }
    return;
  }

  if (!canTrackAnalytics()) {
    persistPendingGa4Purchase(input);
    return;
  }

  const value = estimateCheckoutValue(input);
  const currency = getCheckoutCurrency(input);
  const items = [buildGaItem({ ...input, value })];
  const marketing = buildGa4MarketingParams();
  sendGaEvent("purchase", {
    transaction_id: input.transactionId,
    currency,
    value,
    ...(paidTotal !== null && paidTotal <= 0 ? { free_checkout: true } : {}),
    items,
    ...marketing,
  });
  pushDataLayer({
    event: "purchase",
    transaction_id: input.transactionId,
    currency,
    value,
    order_type: input.orderType ?? "digital",
    print_variant: input.printVariant ?? undefined,
    ...marketing,
  });
  trackPinterestCheckout({ value, currency, orderId: input.transactionId });
  track("purchase", {
    transaction_id: input.transactionId,
    revenue: value,
    currency,
    value,
    order_type: input.orderType ?? "digital",
    plan: input.plan ?? undefined,
    print_variant: input.printVariant ?? undefined,
    include_digital_add_on: input.includeDigitalAddOn ?? undefined,
    include_second_copy: input.includeSecondCopy ?? undefined,
    ...(paidTotal !== null && paidTotal <= 0 ? { free_checkout: true } : {}),
  });
  try {
    sessionStorage.removeItem(PENDING_GA4_PURCHASE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

/** Fire a purchase saved on /success when the user grants analytics consent afterward. */
export function flushPendingGa4Purchase() {
  if (ga4ServerPurchaseTrackingEnabled() || !canTrackAnalytics() || typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(PENDING_GA4_PURCHASE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as PurchaseAnalyticsInput;
    if (!parsed?.transactionId) return;
    const dedupeKey = `ga4:purchase:${parsed.transactionId}`;
    if (sessionStorage.getItem(dedupeKey) === "true") {
      sessionStorage.removeItem(PENDING_GA4_PURCHASE_KEY);
      return;
    }
    trackPurchaseCompleted(parsed);
    sessionStorage.setItem(dedupeKey, "true");
  } catch {
    // Ignore parse/storage failures.
  }
}

type PageViewInput = {
  path?: string;
  search?: string;
  title?: string;
  location?: string;
};

function resolvePageViewContext(input?: PageViewInput) {
  const path = input?.path || window.location.pathname;
  const search = typeof input?.search === "string" ? input.search : window.location.search;
  const location =
    input?.location ||
    `${window.location.origin}${path}${search.startsWith("?") || search === "" ? search : `?${search}`}`;
  return { path, location, title: input?.title || document.title };
}

/**
 * The non-GA half of a page view: the GTM dataLayer push and the
 * Pinterest page view, with NO GA event. Split out of trackPageView for
 * Consent Mode v2, where GA's page_view is emitted solely by
 * sendGaPageView in every consent state while GTM and Pinterest remain
 * granted-only — the consent manager calls this from its granted branch
 * so granted visitors keep their provider page views without the GA
 * page_view ever double-firing. The dataLayer push keeps trackPageView's
 * historical ungated shape (its caller is the gate); the Pinterest call
 * stays behind canTrackAnalytics (consent + Do Not Track), exactly as
 * trackPageView had it.
 */
export function trackProviderPageView(input?: PageViewInput) {
  if (typeof window === "undefined") return;
  const { path, location, title } = resolvePageViewContext(input);
  pushDataLayer({
    event: "page_view",
    page_path: path,
    page_title: title,
    page_location: location,
  });
  if (canTrackAnalytics()) {
    trackPinterestPageView();
  }
}

export function trackPageView(input?: PageViewInput) {
  if (typeof window === "undefined") return;
  const { path, location, title } = resolvePageViewContext(input);
  sendGaEvent("page_view", {
    page_path: path,
    page_title: title,
    page_location: location,
  });
  trackProviderPageView({ path, location, title });
}

function postFunnelCounter(payload: {
  step: FunnelStep;
  source?: string;
  plan?: string;
  experiment?: string;
  variant?: string;
}) {
  if (typeof window === "undefined") return;
  const body = JSON.stringify(removeUndefinedValues(payload));
  try {
    if (typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/analytics/funnel", blob);
      return;
    }
  } catch {
    // Fallback to fetch below.
  }
  void fetch("/api/analytics/funnel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

const CHECKOUT_CLIENT_DIAGNOSTIC_ALLOWED_REASONS = new Set([
  "missing_shipping_country",
  "print_render_failed",
  "print_asset_failed",
  "print_asset_too_large",
  "asset_upload_failed",
  "missing_recipe",
  "missing_print_asset",
  "invalid_promotion_code",
  "promotion_not_applicable",
  "promotion_lookup_failed",
  "print_checkout_disabled",
  "print_shipping_country_invalid",
  "print_margin_guard_blocked",
  "print_promotion_margin_blocked",
  "checkout_failed",
  "no_checkout_url",
  "no_url",
  "network_error",
  "request_aborted",
  "unknown_client_error",
]);

function normalizeCheckoutClientDiagnosticReason(input: string | undefined) {
  if (!input) return "unknown_client_error";
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
  if (!normalized) return "unknown_client_error";
  if (normalized.includes("failed_to_fetch") || normalized.includes("networkerror")) return "network_error";
  if (normalized.includes("abort")) return "request_aborted";
  if (CHECKOUT_CLIENT_DIAGNOSTIC_ALLOWED_REASONS.has(normalized)) return normalized;
  return "unknown_client_error";
}

function postCheckoutClientDiagnostic(payload: {
  reason: string;
  source?: string;
  plan?: string;
  orderType?: CheckoutOrderType;
  printVariant?: PrintVariant;
  includeDigitalAddOn?: boolean;
}) {
  if (typeof window === "undefined") return;
  const body = JSON.stringify(removeUndefinedValues(payload));
  try {
    if (typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon("/api/analytics/checkout-diagnostics", blob);
      return;
    }
  } catch {
    // Fallback to fetch below.
  }
  void fetch("/api/analytics/checkout-diagnostics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

type FunnelEventProps = EventProps & {
  source?: string;
  plan?: string;
  experiment?: string;
  variant?: string;
};

export const GROWTH_LOOP_EVENTS = [
  "share_click",
  "referral_visit",
  "checkout_start",
  "purchase",
] as const;

export type GrowthLoopEvent = (typeof GROWTH_LOOP_EVENTS)[number];

/**
 * Privacy-friendly Loop 0 growth event emitter.
 * Records aggregate first-party funnel counters (cookieless, DNT-honored, zero PII)
 * and forwards to GA4/PostHog only when analytics consent is granted.
 */
export function trackGrowthLoopEvent(event: GrowthLoopEvent, props?: FunnelEventProps) {
  const payload = removeUndefinedValues({
    ...props,
  });
  if (canTrackAnalytics()) {
    track(event, payload);
  }
  if (canTrackFunnelCounters()) {
    postFunnelCounter({
      step: event,
      source: typeof payload.source === "string" ? payload.source : undefined,
      plan: typeof payload.plan === "string" ? payload.plan : undefined,
      experiment: typeof payload.experiment === "string" ? payload.experiment : undefined,
      variant: typeof payload.variant === "string" ? payload.variant : undefined,
    });
  }
}

export function trackFunnelStep(step: FunnelStep, props?: FunnelEventProps) {
  const payload = removeUndefinedValues({
    step,
    ...props,
  });
  if (canTrackAnalytics()) {
    track("funnel_step", payload);
  }
  if (canTrackFunnelCounters()) {
    postFunnelCounter({
      step,
      source: typeof payload.source === "string" ? payload.source : undefined,
      plan: typeof payload.plan === "string" ? payload.plan : undefined,
      experiment: typeof payload.experiment === "string" ? payload.experiment : undefined,
      variant: typeof payload.variant === "string" ? payload.variant : undefined,
    });
  }
}

/**
 * Short non-sensitive browser handoff token for STAR-006 origin diagnostics.
 * Server records only presence (`checkout_handoff=browser|missing`), never the token.
 */
export function createCheckoutHandoffToken(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return `b${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function trackCheckoutClientDiagnostic(input: {
  reason: string;
  source?: string;
  plan?: string;
  orderType?: CheckoutOrderType;
  printVariant?: PrintVariant;
  includeDigitalAddOn?: boolean;
}) {
  const reason = normalizeCheckoutClientDiagnosticReason(input.reason);
  const payload = removeUndefinedValues({
    reason,
    source: input.source,
    plan: input.plan,
    orderType: input.orderType,
    printVariant: input.printVariant,
    includeDigitalAddOn: input.includeDigitalAddOn,
  });
  if (canTrackAnalytics()) {
    track("checkout_client_blocked", payload);
  }
  if (canTrackFunnelCounters()) {
    postCheckoutClientDiagnostic({
      reason,
      source: typeof payload.source === "string" ? payload.source : undefined,
      plan: typeof payload.plan === "string" ? payload.plan : undefined,
      orderType: payload.orderType === "print" ? "print" : payload.orderType === "digital" ? "digital" : undefined,
      printVariant: payload.printVariant,
      includeDigitalAddOn:
        typeof payload.includeDigitalAddOn === "boolean" ? payload.includeDigitalAddOn : undefined,
    });
  }
}

export function trackExperimentExposure(
  experiment: string,
  variant: string,
  props?: EventProps,
) {
  if (!canTrackAnalytics()) return;
  const dedupeKey = `exp:${experiment}:${variant}:seen`;
  try {
    if (sessionStorage.getItem(dedupeKey) === "true") return;
    sessionStorage.setItem(dedupeKey, "true");
  } catch {
    // Ignore storage failures and continue tracking.
  }
  track("experiment_exposure", {
    experiment,
    variant,
    ...props,
  });
}

export function isDoNotTrackEnabled() {
  if (typeof window === "undefined") return false;
  const dnt =
    window.navigator.doNotTrack ||
    (window as typeof window & { doNotTrack?: string }).doNotTrack ||
    (window.navigator as typeof window.navigator & { msDoNotTrack?: string }).msDoNotTrack;
  return dnt === "1" || dnt === "yes";
}

export function hasAnalyticsConsent() {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(ANALYTICS_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function isAnalyticsConsentUnset() {
  if (typeof window === "undefined") return false;
  try {
    const stored = localStorage.getItem(ANALYTICS_STORAGE_KEY);
    return stored !== "true" && stored !== "false";
  } catch {
    return true;
  }
}

export function hasPendingGa4Purchase() {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(sessionStorage.getItem(PENDING_GA4_PURCHASE_KEY));
  } catch {
    return false;
  }
}

/** Grant consent from an inline nudge (e.g. /success) and replay any deferred purchase event. */
export function grantAnalyticsConsentFromUi() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ANALYTICS_STORAGE_KEY, "true");
  } catch {
    // Ignore storage failures.
  }
  window.dispatchEvent(new CustomEvent("starmap:analytics-consent"));
  flushPendingGa4Purchase();
}
