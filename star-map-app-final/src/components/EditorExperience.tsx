"use client";

import { mobilePrintChoice, type MobilePrintChoice } from "@/lib/mobilePrintChoice";

import { FullscreenPreview } from "./FullscreenPreview";
import MetaPromoDisclosure from "@/components/MetaPromoDisclosure";
import { isAndroidAppModeClient } from "@/lib/androidAppMode";
import { clearEditorMetaCheckoutCarry } from "@/app/editor/actions";
import { resolveEditorSubmitPromotion } from "@/lib/editorCheckoutPromotion";
import { useAndroidAppMode } from "@/hooks/useAndroidAppMode";
import dynamic from "next/dynamic";
import { TextBox, runAsSystemWrite, useStore } from "@/lib/store";
import {
  aspectRatioToNumber,
  buildRecipeFromState,
  formatDateTimeForLocation,
  renderStarMap,
  renderStarMapTextLayer,
} from "@/lib/renderSky";
import { getExportDimensions } from "@/lib/aspectRatio";
import { ASPECT_OPTIONS } from "@/lib/aspectOptions";
import { FRAME_STYLE_OPTIONS, resolveFrameStyle } from "@/lib/frameStyle";
import { TEXT_BOX_MAX_TEXT_LENGTH } from "@/lib/textBoxConstraints";
import { TextBoxSizeInput } from "@/components/TextBoxSizeInput";
import { ShapeIcon } from "@/components/ShapeIcon";
import { ApplyTextRowStyle } from "@/components/ApplyTextRowStyle";

import { buildStarMapDownloadFilename } from "@/lib/downloadFilename";
import { buildAutoCaption, upsertAutoCaptionBox } from "@/lib/autoCaption";
import { resolveShapeMaskFootprint } from "@/lib/shapeLayout";
import {
  createCheckoutHandoffToken,
  track,
  trackBeginCheckout,
  trackCheckoutClientDiagnostic,
  trackExperimentExposure,
  trackFunnelStep,
} from "@/lib/analytics";
import {
  createCheckoutClientTimingCollector,
  logCheckoutClientTiming,
  markCheckoutClientTiming,
} from "@/lib/checkoutClientTiming";
import {
  DIGITAL_SINGLE_FALLBACK_LABEL,
  parseCheckoutApiErrorPayload,
  shouldOfferDigitalSingleFallback,
  CHECKOUT_RETRY_STATUS_MESSAGE,
  shouldRetryCheckoutFailure,
} from "@/lib/checkoutClientFailure";
import {
  CHECKOUT_SKY_LOCATION_REQUIRED_CODE,
  CHECKOUT_SKY_LOCATION_REQUIRED_MESSAGE,
} from "@/lib/checkoutSkyGuard";
import {
  normalizeCheckoutPromoCode,
  resolveEditorCheckoutPromoCode,
} from "@/lib/checkoutPromotions";
import {
  CLASSIC_DEFAULT_TITLE,
  syncSampleDesignTextBoxes,
} from "@/lib/sampleDesignTextSync";
import { CheckoutLegalNotice } from "@/components/CheckoutLegalNotice";
import {
  formatPrice,
  getPricingTiers,
  isPrintSecondCopyPublicEnabled,
  type CheckoutOrderType,
  type CheckoutPlan,
  type PrintVariant,
} from "@/lib/pricing";
import { applyStyleDefaults } from "@/lib/styleDefaults";
import { occasionPresets } from "@/lib/occasionPresets";
import type { RenderModeId } from "@/lib/renderModes";
import { styles, fontOptions, shapes, mapLookTiers } from "@/lib/config";
import {
  applyMapLookTier,
  applyTierTypographyProtected,
  resolveMapLookTier,
  resolveTextFitFrameEnabled,
  type MapLookTier,
} from "@/lib/mapLookTiers";
import { useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useIsDesktop } from "@/hooks/useIsDesktop";
import { useEditorLogic } from "@/hooks/useEditorLogic";
import { getPaywallCopyVariant, PAYWALL_COPY_EXPERIMENT, type PaywallCopyVariant } from "@/lib/experiments";
import { PaywallModal } from "@/components/PaywallModal";
import { PrintAspectMismatchNotice } from "@/components/PrintAspectMismatchNotice";
import { TextFitOverflowWarning } from "@/components/TextFitOverflowWarning";
import { PrintGiftDecisionPanel } from "@/components/PrintGiftDecisionPanel";
import { MerchPurchasePanel } from "@/components/MerchPurchasePanel";
import {
  createHdConsumeToken,
  formatHdExportConsumeFailedMessage,
  formatHdExportFailedMessage,
  postHdCreditConsume,
  triggerBlobDownload,
} from "@/lib/hdExportFulfillment";
import { getPrintAllowedCountries, getPrintShippingDisclosure } from "@/lib/printCheckoutConfig";
import {
  getPrintFramedHdBundleShortLine,
  getPrintPhysicalOrderSummaryLine,
  getPrintProductionTimelineLine,
} from "@/lib/commerceFacts";
import {
  getPrintShippingCountryLabel,
  getPrintShippingCountryOptions,
  PRINT_SHIPPING_COUNTRY_PLACEHOLDER_LABEL,
  readStoredPrintShippingCountry,
  resolveInitialPrintShippingCountry,
  storePrintShippingCountry,
} from "@/lib/printfulShipping";
import { isPrintVariant, isSecondCopyEligibleVariant, parsePrintVariant } from "@/lib/printCatalog";
import {
  formatPosterShippingFootnote,
  getPaywallPrintCheckoutPresentation,
  paywallPrintCheckoutRowKey,
  paywallPrintSkuButtonClassesEditorPanel,
} from "@/lib/paywallPrintCheckout";
import {
  getMerchFamily,
  isApparelMerchFamily,
  isMerchFamilyId,
  listMerchFamiliesEnabledForPublicUi,
  type MerchFamilyId,
} from "@/lib/merchCatalog";
import { getRevealProgressPercent, REVEAL_STAGES } from "@/lib/revealExperience";
import { getSetupGuideField, scrollToSetupField } from "@/lib/setupGuide";
import { normalizeReferralCode, readStoredReferralCode } from "@/lib/referrals";
import {
  resolveEditorGiftTrafficIntent,
  resolvePreferredIncludeDigitalAddOn,
  isWeddingCommerceContext,
  shouldAutoOpenEditorDigitalPaywall,
} from "@/lib/previewSourceHints";
import { parseCalendarDateParamToIso } from "@/lib/dateTime";
import {
  applyEditorLocationQueryToState,
  hasConfirmedEditorLocation,
  parseEditorLocationQuery,
} from "@/lib/editorLocationPrefill";
import { stableMapRecipeFingerprint } from "@/lib/mapRecipeFingerprint";
import { cardRecipeFingerprintSuffix, getCard4x6ExportDimensions } from "@/lib/printCardExport";
import {
  isHydratableMapRecipe,
  normalizeHydratedLocation,
  resolveRecipeAspectRatio,
  resolveRecipeShape,
  type HydratableMapRecipe,
} from "@/lib/mapRecipeHydration";
import { parseMapIdParam } from "@/lib/mapId";
import {
  loadLinkedMapRecipe,
  shouldApplyHydratedMapRecipe,
  shouldStartMapHydration,
} from "@/lib/editorHydrationGuard";
import {
  readEditorDraftFromHost,
  resolveRestoredCustomOccasion,
  writeEditorDraftToHost,
} from "@/lib/editorDraft";
import {
  draftSaveStatusAfterWrite,
  draftSaveFailureText,
  INITIAL_DRAFT_SAVE_STATUS,
  type DraftSaveStatus,
} from "@/lib/editorDraftSaveStatus";

const MobileCreate = dynamic(() => import("@/app/MobileCreate").then((mod) => mod.MobileCreate), {
  ssr: false,
  loading: () => (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-sm text-neutral-300 shadow-sm shadow-black/30">
      Loading editor...
    </div>
  ),
});

const DateTimeControls = dynamic(() => import("@/components/DateTimeControls"), {
  ssr: false,
  loading: () => (
    <div className="h-24 rounded-xl border border-white/15 bg-white/5 shadow-inner shadow-black/30" />
  ),
});

const LocationSearch = dynamic(() => import("@/components/LocationSearch"), {
  ssr: false,
  loading: () => (
    <div className="h-24 rounded-xl border border-white/15 bg-white/5 shadow-inner shadow-black/30" />
  ),
});

const PreviewCanvas = dynamic(() => import("@/components/PreviewCanvas"), {
  ssr: false,
  loading: () => <div className="h-full w-full rounded-xl border border-white/10 bg-white/5" />,
});

const ProPresetsPanel = dynamic(
  () => import("@/components/ProPresetsPanel").then((mod) => mod.ProPresetsPanel),
  {
    ssr: false,
    loading: () => (
      <div className="hidden rounded-2xl border border-white/15 bg-white/5 p-3 shadow-sm shadow-black/30 lg:block" />
    ),
  }
);

const AdvancedPanel = dynamic(() => import("@/components/AdvancedPanel").then((mod) => mod.AdvancedPanel), {
  ssr: false,
  loading: () => <div className="mt-2 h-40 rounded-xl border border-white/15 bg-white/5" />,
});

const REVEALED_FLAG = "star-map-last-revealed";
const CHECKOUT_MAP_KEY = "star-map-checkout-id";
const PROMO_CODE_KEY = "star-map-promo-code";
const MAX_PRINT_ASSET_BYTES = 16 * 1024 * 1024;
const REVEAL_ANIMATION_MS = 900;
const DEFAULT_TITLE_TEXT = "our night sky";

function isLikelyLowMemoryDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const mobileUA = /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
  const maybeDeviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const lowMemoryHint =
    typeof maybeDeviceMemory === "number" && maybeDeviceMemory > 0 && maybeDeviceMemory <= 4;
  return mobileUA || lowMemoryHint;
}

function getDownloadLocationHint() {
  if (typeof navigator === "undefined")
    return "Download started. Check your browser's download history if you don't see the file.";
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return "Download started. On iPhone/iPad, open Files app -> Browse -> Downloads to find it.";
  }
  if (/Android/i.test(ua)) {
    return "Download started. On Android, open Files/My Files -> Downloads (or your browser download history).";
  }
  return "Download started. Check your Downloads folder (or browser download history) if it doesn't appear immediately.";
}

function normalizePromoCode(raw: string | null | undefined) {
  return normalizeCheckoutPromoCode(raw);
}

function parsePrintVariantParam(raw: string | null | undefined): PrintVariant | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return isPrintVariant(trimmed) ? trimmed : null;
}

function parseShippingCountryParam(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const normalized = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) return null;
  return normalized;
}

function estimateDataUrlBytes(dataUrl: string) {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex === -1) return Number.POSITIVE_INFINITY;
  const base64 = dataUrl.slice(commaIndex + 1);
  const paddingLength = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - paddingLength;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
        return;
      }
      reject(new Error("Failed to generate image blob"));
    }, "image/png");
  });
}

type PaywallIntent = "digital" | "print";

export type EditorExperienceVariant = "quick" | "full";

interface EditorExperienceProps {
  metaCarry?: { promoCode?: string; plan?: "single" | "pack3"; couponDropped?: boolean };
  variant?: EditorExperienceVariant;
  editorRef?: RefObject<HTMLDivElement | null>;
  allowAdvancedInQuick?: boolean;
}

export function EditorExperience({
  metaCarry,
  variant = "quick",
  editorRef,
  allowAdvancedInQuick = false,
}: EditorExperienceProps) {
  // Loading state callback for visual options
  const [isUpdating, setIsUpdating] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  // #555: ids of text boxes whose fitted line overflows its bound
  // (textFit floor spill), published by PreviewCanvas when the set
  // changes; each affected row renders a warn-only notice.
  const [textOverflowBoxIds, setTextOverflowBoxIds] = useState<ReadonlySet<string>>(() => new Set());
  // S93-2 class 5, fix round 1: the first visual-options
  // application is the editor's automatic initialization (the
  // hook's ~150 ms mount timer), not a user edit. Saved-map
  // hydration must not start until it has landed — otherwise the
  // initialization write itself cancels the pending hydration
  // (see shouldStartMapHydration).
  const [visualOptionsInitialized, setVisualOptionsInitialized] = useState(false);

  const onVisualOptionsApplied = useCallback(() => {
    setIsUpdating(true);
    setCanvasReady(false);
    setVisualOptionsInitialized(true);
  }, []);

  // Use shared editor logic hook
  const {
    dateTime,
    location,
    textBoxes,
    selectedStyle,
    aspectRatio,
    shape,
    renderOptions,
    previewFidelity,
    paid,
    revealed,
    setDateTime,
    setLocation,
    setTextBoxes,
    updateTextBox,
    removeTextBox,
    addTextBox,
    setStyle,
    setAspectRatio,
    setShape,
    setRenderOptions,
    setPreviewFidelity,
    setPaid,
    setRevealed,
    // Local editor state from hook
    renderMode,
    setRenderMode,
    setIntensity,
    intensityDisplay,
    setIntensityDisplay,
    selectedOccasion,
    setSelectedOccasion,
    customOccasion,
    setCustomOccasion,
    presetHint,
    // Derived state
    hasDate,
    canReveal,
    // Actions
    applyPreset: hookApplyPreset,
    applyProPreset,
  } = useEditorLogic({ variant, onVisualOptionsApplied });

  // #555 (PR #559 bot finding): the guided "Your Message" inputs render
  // BEFORE the first reveal, while PreviewCanvas is not yet mounted —
  // so no canvas publishes the overflow report for them and their
  // warnings could never fire. Until reveal, compute the same report
  // here through the shared text-layer renderer on an offscreen canvas
  // (same fit code path, same shape/frame/layout-version inputs,
  // reference dimensions at the recipe's aspect ratio). After reveal
  // PreviewCanvas owns publishing and this effect stands down. Mirrors
  // the identical pre-reveal computation in MobileCreate.
  const preRevealOverflowCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const preRevealOverflowSignatureRef = useRef<string>("");
  useEffect(() => {
    if (revealed) return;
    const canvas =
      preRevealOverflowCanvasRef.current ?? document.createElement("canvas");
    preRevealOverflowCanvasRef.current = canvas;
    const width = 600;
    const height = Math.max(1, Math.round(width / aspectRatioToNumber(aspectRatio)));
    const textOverflow = new Set<string>();
    renderStarMapTextLayer({
      canvas,
      width,
      height,
      textBoxes,
      pixelRatio: 1,
      textOverflow,
      shape,
      frameEnabled: resolveTextFitFrameEnabled("preview", renderOptions),
      shapeLayoutVersion: renderOptions?.shapeLayoutVersion,
    });
    const signature = [...textOverflow].sort().join(",");
    if (signature !== preRevealOverflowSignatureRef.current) {
      preRevealOverflowSignatureRef.current = signature;
      setTextOverflowBoxIds(textOverflow);
    }
  }, [revealed, textBoxes, shape, aspectRatio, renderOptions]);

  // PROD-SM W2-4 (#490): the occasion caption is generated from the
  // design's existing location/date data; null when that data is
  // absent (placeholder location or invalid date), in which case no
  // caption button is offered. The caption row itself is an ordinary
  // text box (see @/lib/autoCaption).
  const autoCaption = buildAutoCaption({
    locationName: location.name,
    latitude: location.latitude,
    longitude: location.longitude,
    dateTimeISO: dateTime,
    timezone: location.timezone,
  });
  const handleAddCaption = () => {
    if (!autoCaption) return;
    // The caption's initial row is shape-aware (see @/lib/autoCaption);
    // the footprint is resolved from the aspect parts exactly as the
    // store's setShape resolves it for the designed rows.
    const [aspectW, aspectH] =
      aspectRatio === "square" ? [1, 1] : aspectRatio.split(":").map(Number);
    const next = upsertAutoCaptionBox(textBoxes, autoCaption, selectedStyle, {
      shape,
      shapeMaskFootprint: resolveShapeMaskFootprint(
        aspectW,
        aspectH,
        renderOptions.shapeLayoutVersion,
      ),
      canvasHeight: aspectH,
    });
    if (next !== textBoxes) setTextBoxes(next);
  };

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __ZUSTAND_STORE__?: typeof useStore }).__ZUSTAND_STORE__ = useStore;
    }
  }, []);

  const isQuick = variant === "quick";
  const router = useRouter();
  const internalEditorRef = useRef<HTMLDivElement>(null);
  const editorSectionRef = editorRef ?? internalEditorRef;

  const [mounted, setMounted] = useState(false);
  const [creditsRemaining, setCreditsRemaining] = useState<number | null>(null);
  const [currentPlan, setCurrentPlan] = useState<CheckoutPlan | null>(null);

  // Compute pricing labels once (never change during session)
  const priceLabels = useMemo(() => {
    const tiers = getPricingTiers();
    return {
      single: formatPrice(tiers.single.amountCents, tiers.single.currency),
      pack3: formatPrice(tiers.pack3.amountCents, tiers.pack3.currency),
      subscription: formatPrice(tiers.subscription.amountCents, tiers.subscription.currency),
    };
  }, []);
  const paywallVariant = useMemo<PaywallCopyVariant>(() => getPaywallCopyVariant(), []);
  const printCheckoutEnabled = /^(1|true|yes)$/i.test(
    (process.env.NEXT_PUBLIC_PRINT_CHECKOUT_ENABLED || "").trim()
  );

  const hdCreditLabel = !paid
    ? null
    : currentPlan === "subscription"
      ? "Unlimited HD"
      : typeof creditsRemaining === "number" && creditsRemaining > 0
        ? `${creditsRemaining} HD credit${creditsRemaining === 1 ? "" : "s"} left`
        : null;

  useEffect(() => {
    setMounted(true);
  }, []);

  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>(() => ({
    dateLocation: false,
    textStyling: true,
    style: true,
    shape: true,
    frame: true,
    advanced: true,
  }));
  const [collapsedTextBoxes, setCollapsedTextBoxes] = useState<Record<string, boolean>>(() => ({
    subtitle: true,
    dedication: true,
  }));
  const [showOccasionPresets, setShowOccasionPresets] = useState(false);
  const [showProPresets, setShowProPresets] = useState(false);
  const [restored, setRestored] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallIntent, setPaywallIntent] = useState<PaywallIntent>("digital");
  const [preferredPrintVariant, setPreferredPrintVariant] = useState<PrintVariant>("poster_framed");
  const [preferredIncludeDigitalAddOn, setPreferredIncludeDigitalAddOn] = useState(false);
  // Lever A: the second-copy toggle selection, owned here and shared
  // by the desktop print panel, the paywall, and mobile (the same
  // ownership pattern as the gift flag). The toggle only renders —
  // and the selection only takes effect — while the public switch is
  // on; the checkout route's server switch is the final gate.
  const [includeSecondCopy, setIncludeSecondCopy] = useState(false);
  const secondCopyOffered = isPrintSecondCopyPublicEnabled();
  const enabledMerchFamilies = useMemo(() => listMerchFamiliesEnabledForPublicUi(), []);
  const defaultMerchFamily = (enabledMerchFamilies[0]?.id ?? "sticker_kisscut") as MerchFamilyId;
  const [selectedMerchFamily, setSelectedMerchFamily] = useState<MerchFamilyId>(defaultMerchFamily);
  const [selectedMerchSize, setSelectedMerchSize] = useState<string>("");
  const [selectedMerchColor, setSelectedMerchColor] = useState<string>("");
  const printShippingCountries = useMemo(() => getPrintAllowedCountries(), []);
  const printShippingCountryOptions = useMemo(
    () => getPrintShippingCountryOptions(printShippingCountries),
    [printShippingCountries]
  );
  const [printShippingCountry, setPrintShippingCountry] = useState<string | null>(null);
  const [, setPendingExport] = useState<"preview" | "hd" | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [subtitleTouched, setSubtitleTouched] = useState(false);
  const [dedicationTouched, setDedicationTouched] = useState(false);
  const [checkoutFallbackOffer, setCheckoutFallbackOffer] = useState<"digital_single" | null>(null);
  const [checkoutInFlight, setCheckoutInFlight] = useState(false);
  const checkoutInFlightRef = useRef(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [isRevealing, setIsRevealing] = useState(false);
  const [revealStageIndex, setRevealStageIndex] = useState(0);
  // S4 A1: every autosave outcome (saved / invalid /
  // storage-unavailable) moves this status — a failed write is
  // surfaced, never silently dropped.
  const [draftSaveStatus, setDraftSaveStatus] = useState<DraftSaveStatus>(
    INITIAL_DRAFT_SAVE_STATUS
  );
  const revealTimerRef = useRef<number | null>(null);
  const searchParams = useSearchParams();
  const isDesktopQuery = useIsDesktop();
  const consumePromiseRef = useRef<Promise<boolean> | null>(null);
  const [hdExportInFlight, setHdExportInFlight] = useState(false);
  const hdExportInFlightRef = useRef(false);
  const [downloadHint, setDownloadHint] = useState<string | null>(null);
  const [showFreeExportUpsell, setShowFreeExportUpsell] = useState(false);
  const prefillAppliedRef = useRef(false);
  const printIntentHandledRef = useRef(false);
  const digitalIntentHandledRef = useRef(false);
  const mapFromUrlHandledRef = useRef(false);
  // S4 A2: a failed map-link hydration is explicit state, not a
  // silent fallback — the banner below offers a retry (which
  // re-arms the handled-once flag and bumps the attempt nonce) or
  // an explicit choice to keep working on the current draft.
  const [mapHydrationFailure, setMapHydrationFailure] = useState<{
    mapId: string;
  } | null>(null);
  const [mapHydrationRetryNonce, setMapHydrationRetryNonce] = useState(0);
  const loadedMapIdRef = useRef<string | null>(null);
  const loadedMapFingerprintRef = useRef<string | null>(null);
  const draftWritesBlockedRef = useRef(false);
  const queryPromoCode = normalizePromoCode(searchParams.get("code"));
  const queryReferralCode = normalizeReferralCode(searchParams.get("ref"));
  const mapIdFromQuery = useMemo(() => parseMapIdParam(searchParams.get("map_id")), [searchParams]);
  // S93-2 class 5: hydration race guard — a mirror of the URL
  // map id, plus the store's edit generation (read synchronously
  // via useStore.getState() at fetch start and at response time),
  // so a late /api/maps response can prove the editor has not
  // moved on before it is allowed to apply. The generation lives
  // in the store and advances synchronously inside every recipe
  // mutation (S96-2 F7 — see src/lib/store.ts); it is NOT counted
  // by an effect here anymore.
  const mapIdFromQueryRef = useRef(mapIdFromQuery);
  // Edit generation captured when the draft restore completed
  // (audit B-01): the saved-map hydration start gate compares the
  // live generation against this baseline; any advance is user
  // work that predates the hydration fetch.
  const editGenerationAtRestoreRef = useRef<number | null>(null);
  const merchFamilyFromQuery = searchParams.get("merch_family");
  // M04: a merch-led landing (shop card click) must name the product the
  // shopper chose — the generic print line never mentions it. Only a
  // merch_family param that resolves to an enabled family counts;
  // selectedMerchFamily alone always has a default, even for print entries.
  const requestedMerchFamily = useMemo(() => {
    const id = merchFamilyFromQuery?.trim();
    if (!id || !isMerchFamilyId(id)) return null;
    return enabledMerchFamilies.find((f) => f.id === id) ?? null;
  }, [merchFamilyFromQuery, enabledMerchFamilies]);
  const revealStage = REVEAL_STAGES[revealStageIndex];
  const revealProgress = getRevealProgressPercent(revealStageIndex);
  const setPrintShippingCountryValue = useCallback(
    (
      country: string,
      source: "initial" | "query-param" | "editor-panel" | "mobile-preview" | "paywall-modal"
    ) => {
      const normalized = country.trim().toUpperCase();
      if (!printShippingCountries.includes(normalized)) return;
      setPrintShippingCountry(normalized);
      storePrintShippingCountry(normalized);
      if (source !== "initial" && normalized !== printShippingCountry) {
        track("print_shipping_country_selected", {
          source,
          country: normalized,
        });
      }
    },
    [printShippingCountries, printShippingCountry]
  );
  useEffect(() => {
    const stored = readStoredPrintShippingCountry();
    const initial = resolveInitialPrintShippingCountry(stored, printShippingCountries);
    if (initial) {
      setPrintShippingCountryValue(initial, "initial");
    }
  }, [printShippingCountries, setPrintShippingCountryValue]);

  useEffect(() => {
    if (!merchFamilyFromQuery?.trim()) return;
    const id = merchFamilyFromQuery.trim();
    if (!isMerchFamilyId(id)) return;
    if (!enabledMerchFamilies.some((f) => f.id === id)) return;
    setSelectedMerchFamily(id);
    const fam = getMerchFamily(id);
    setSelectedMerchSize(isApparelMerchFamily(id) ? "" : fam.options.size?.[0] ?? "");
    setSelectedMerchColor(fam.options.color?.[0] ?? "");
  }, [merchFamilyFromQuery, enabledMerchFamilies]);

  const readStoredPromoCode = useCallback(() => {
    if (typeof window === "undefined") return null;
    try {
      return normalizePromoCode(window.localStorage.getItem(PROMO_CODE_KEY));
    } catch {
      return null;
    }
  }, []);
  const [editorPromoCode, setEditorPromoCode] = useState("");
  /** Once the user edits the promo field, empty/cleared is authoritative (no URL fallback). */
  const [promoCodeEdited, setPromoCodeEdited] = useState(false);
  useEffect(() => {
    if (promoCodeEdited) return;
    const initial = queryPromoCode ?? metaCarry?.promoCode ?? readStoredPromoCode() ?? "";
    setEditorPromoCode(initial);
  }, [queryPromoCode, metaCarry?.promoCode, readStoredPromoCode, promoCodeEdited]);
  const persistPromoCode = useCallback((raw: string) => {
    setPromoCodeEdited(true);
    const display = raw.toUpperCase().slice(0, 64);
    setEditorPromoCode(display);
    if (typeof window === "undefined") return;
    try {
      const normalized = normalizePromoCode(display);
      if (normalized) {
        window.localStorage.setItem(PROMO_CODE_KEY, normalized);
      } else if (!display.trim()) {
        window.localStorage.removeItem(PROMO_CODE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);
  const getCheckoutPromoCode = useCallback(() => {
    return resolveEditorCheckoutPromoCode({
      fieldValue: editorPromoCode,
      fieldEdited: promoCodeEdited,
      queryPromoCode: queryPromoCode ?? metaCarry?.promoCode ?? null,
      storedPromoCode: readStoredPromoCode(),
    });
  }, [editorPromoCode, promoCodeEdited, queryPromoCode, metaCarry?.promoCode, readStoredPromoCode]);
  const getCheckoutReferralCode = useCallback(
    () => queryReferralCode ?? readStoredReferralCode(),
    [queryReferralCode]
  );
  /** "This is a gift" (T1): checkout entry points pass this into startCheckout. */
  const [isGiftOrder, setIsGiftOrder] = useState(false);
  const getPreviewSource = useCallback(() => {
    if (typeof window === "undefined") return null;
    try {
      const stored = sessionStorage.getItem("preview_source");
      return stored?.trim() || null;
    } catch {
      return null;
    }
  }, []);

  const trackPaywallOpenedEvent = useCallback(
    (intent: PaywallIntent, trigger?: string) => {
      track("paywall_opened", {
        visualMode: renderOptions.visualMode,
        experiment: PAYWALL_COPY_EXPERIMENT,
        variant: paywallVariant,
        intent,
        source: getPreviewSource() ?? "editor",
        ...(trigger ? { trigger } : {}),
      });
    },
    [getPreviewSource, paywallVariant, renderOptions.visualMode]
  );

  useEffect(() => {
    // Do not re-seed storage from the URL after the user has edited/cleared the field.
    if (promoCodeEdited || !queryPromoCode || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(PROMO_CODE_KEY, queryPromoCode);
    } catch {
      // ignore storage errors
    }
  }, [queryPromoCode, promoCodeEdited]);

  useEffect(() => {
    if (!paywallOpen) return;
    trackExperimentExposure(PAYWALL_COPY_EXPERIMENT, paywallVariant, { source: "editor" });
  }, [paywallOpen, paywallVariant]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && revealTimerRef.current) {
        window.clearTimeout(revealTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setCollapsedTextBoxes((prev) => {
      const next: Record<string, boolean> = {};
      textBoxes.forEach((box) => {
        if (prev.hasOwnProperty(box.id)) {
          next[box.id] = prev[box.id];
          return;
        }
        next[box.id] = box.id === "subtitle" || box.id === "dedication";
      });
      return next;
    });
  }, [textBoxes]);

  // Test-only override for deterministic Playwright testing
  // In production, force will be null and normal responsive behavior applies
  const forceViewport = searchParams.get("force");
  const isDesktop = forceViewport === "desktop" ? true : forceViewport === "mobile" ? false : isDesktopQuery;
  const editorReady = mounted || Boolean(forceViewport);

  const [showAdvancedState, setShowAdvancedState] = useState(!isQuick);
  const shippingDisclosure = getPrintShippingDisclosure();
  const posterShippingFootnote = useMemo(
    () => formatPosterShippingFootnote(printShippingCountry),
    [printShippingCountry]
  );
  // Google Play app mode: prints only, never a digital add-on row.
  const androidAppMode = useAndroidAppMode();
  const printCheckoutRows = useMemo(() => {
    const rows = getPaywallPrintCheckoutPresentation(
      printShippingCountry,
      preferredPrintVariant,
      includeSecondCopy && secondCopyOffered,
    );
    return androidAppMode ? rows.filter((row) => !row.includeDigitalAddOn) : rows;
  }, [printShippingCountry, androidAppMode, preferredPrintVariant, includeSecondCopy, secondCopyOffered]);
  // Lever A (S94-4-F9, corrected in PR #479 fix round 1): the second
  // copy's price is NOT shown beside the checkbox — each row in the
  // grid below buys its own variant, so the copy is priced per row
  // instead (row.secondCopyPriceLine, from the canonical 90%-of-tier
  // helper). A single label priced from the preferred variant
  // advertised the framed copy price ($89.10) beside an unframed row
  // whose copy costs $44.10, and vice versa.
  const activeMapLookTier = useMemo(
    () => resolveMapLookTier(renderOptions, selectedStyle),
    [renderOptions, selectedStyle]
  );
  const posterAspectMismatch = aspectRatio !== "square";
  const allowAdvanced = !isQuick || allowAdvancedInQuick;
  const showAdvanced = allowAdvanced ? showAdvancedState : false;
  const previewRef = useRef<HTMLDivElement>(null);
  const inputsRef = useRef<HTMLDivElement>(null);
  const presetRailRef = useRef<HTMLDivElement>(null);
  const dateLocationRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const hasLocation = Boolean(location.name?.trim());
  const hasConfirmedLocation = hasConfirmedEditorLocation(location);
  const titleText =
    textBoxes.find((box) => box.id === "title")?.text?.trim() ?? textBoxes[0]?.text?.trim() ?? "";
  const hasPersonalizedTitle = titleText.length > 0 && titleText.toLowerCase() !== DEFAULT_TITLE_TEXT;
  const setupSteps = [
    { label: "Date + place", done: hasDate && hasConfirmedLocation, optional: false },
    { label: "Personalize title", done: hasPersonalizedTitle, optional: true },
    { label: "Preview", done: revealed, optional: false },
  ];
  const previewLockedMessage =
    !hasDate && !hasConfirmedLocation
      ? "Add your date and place to unlock preview. Presets optional."
      : !hasDate
        ? "Add your date to unlock preview. Presets optional."
        : hasLocation && !hasConfirmedLocation
          ? "Confirm your place from suggestions to unlock preview. Presets optional."
          : "Add your place to unlock preview. Presets optional.";
  const previewReadyMessage = "Preview is ready. Presets optional.";
  const previewUnlockButtonLabel =
    !hasDate && !hasConfirmedLocation
      ? "Add date + place to unlock preview"
      : !hasDate
        ? "Add your date to unlock preview"
        : hasLocation && !hasConfirmedLocation
          ? "Confirm your place to unlock preview"
          : "Add your place to unlock preview";

  // Wrap hook's applyPreset to scroll to dateLocationRef.
  // Reset sample-text touch flags so freshly installed preset strings can auto-sync
  // (matches clearSampleDesignLastAutoSynced in the hook).
  const applyPreset = useCallback(
    (id: string) => {
      hookApplyPreset(id, dateLocationRef.current);
      setSubtitleTouched(false);
      setDedicationTouched(false);
    },
    [hookApplyPreset]
  );

  useEffect(() => {
    setCollapsedCards((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const box of textBoxes) {
        if (typeof next[box.id] === "undefined") {
          next[box.id] = false;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [textBoxes]);
  useEffect(() => {
    if (selectedOccasion) {
      setShowOccasionPresets(true);
    }
  }, [selectedOccasion]);
  const handleEditScroll = useCallback(() => {
    inputsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  const handleStartPreset = useCallback(() => {
    setShowOccasionPresets(true);
    presetRailRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);
  const handleStartScratch = useCallback(() => {
    setSelectedOccasion(null);
    setCustomOccasion(false);
    setRevealed(false);
    dateLocationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [setCustomOccasion, setRevealed, setSelectedOccasion]);

  const syncSampleTextFromPickers = useCallback(
    (next: { locationName?: string; dateValue?: string }) => {
      const state = useStore.getState();
      const currentBoxes = state.textBoxes;
      const synced = syncSampleDesignTextBoxes({
        textBoxes: currentBoxes,
        touched: { subtitle: subtitleTouched, dedication: dedicationTouched },
        lastAutoSynced: state.sampleDesignLastAutoSynced,
        locationDisplayName: next.locationName,
        dateValue: next.dateValue,
      });
      if (synced.changed) {
        setTextBoxes(synced.textBoxes);
        useStore.getState().setSampleDesignLastAutoSynced(synced.lastAutoSynced);
      }
    },
    [dedicationTouched, setTextBoxes, subtitleTouched]
  );

  const handleDateTimeChange = useCallback(
    (iso: string) => {
      setDateTime(iso);
      setCustomOccasion(true);
      if (selectedOccasion) {
        setSelectedOccasion(null);
      }
      const tz = useStore.getState().location.timezone || "UTC";
      const parts = formatDateTimeForLocation(iso, tz);
      syncSampleTextFromPickers({ dateValue: parts?.date || undefined });
    },
    [
      selectedOccasion,
      setCustomOccasion,
      setDateTime,
      setSelectedOccasion,
      syncSampleTextFromPickers,
    ]
  );

  const handleLocationChange = useCallback(() => {
    setCustomOccasion(true);
    if (selectedOccasion) {
      setSelectedOccasion(null);
    }
    const nextName = useStore.getState().location.name;
    syncSampleTextFromPickers({ locationName: nextName });
  }, [selectedOccasion, setCustomOccasion, setSelectedOccasion, syncSampleTextFromPickers]);

  const handleTextBoxTextChange = useCallback(
    (boxId: string, text: string) => {
      if (boxId === "subtitle" && !subtitleTouched) {
        setSubtitleTouched(true);
      }
      if (boxId === "dedication" && !dedicationTouched) {
        setDedicationTouched(true);
      }
      updateTextBox(boxId, { text });
    },
    [dedicationTouched, subtitleTouched, updateTextBox]
  );

  const refreshPaidStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/premium", { cache: "no-store" });
      if (!res.ok) return false;
      const data = (await res.json()) as {
        paid?: boolean;
        creditsRemaining?: number | null;
        plan?: CheckoutPlan | null;
      };
      const nextPaid = Boolean(data.paid);
      setPaid(nextPaid);
      setCreditsRemaining(
        nextPaid && typeof data.creditsRemaining === "number" ? data.creditsRemaining : null
      );
      setCurrentPlan(
        data.plan === "single" || data.plan === "pack3" || data.plan === "subscription" ? data.plan : null
      );
      return nextPaid;
    } catch {
      return false;
    }
  }, [setPaid]);

  const consumeHdCredit = useCallback(
    async (tokenOverride?: string) => {
      if (consumePromiseRef.current) return consumePromiseRef.current;
      const promise = (async () => {
        try {
          const consumeToken = tokenOverride ?? createHdConsumeToken();
          const data = await postHdCreditConsume(consumeToken);
          if (!data) return false;
          if (typeof data.creditsRemaining === "number") {
            setCreditsRemaining(data.creditsRemaining);
          } else if (data.plan === "subscription") {
            setCreditsRemaining(null);
            setPaid(true);
          }
          return true;
        } catch {
          return false;
        } finally {
          consumePromiseRef.current = null;
        }
      })();
      consumePromiseRef.current = promise;
      return promise;
    },
    [setPaid]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const draftOutcome = readEditorDraftFromHost(window);
    if (draftOutcome.status === "restored") {
      const draft = draftOutcome.data;
      const currentState = useStore.getState();

      // Validate the complete draft before atomically applying editor state.
      // The restore is automatic initialization, not an edit: it
      // runs inside the store's system-write scope so it never
      // advances the edit generation (audit B-01).
      runAsSystemWrite(() => useStore.setState({
        dateTime: draft.datetimeISO,
        // Reconstruct the untouched flag from the draft's persisted
        // provenance rather than assuming a restored date was picked:
        // an untouched autosaved draft must keep autofill behaviour
        // (D16), while a draft holding an explicitly picked date
        // restores with the flag cleared so the pick is preserved
        // (Codex P2). Drafts saved before the flag was persisted
        // normalize to false (preserve).
        dateTimeIsUntouchedDefault: draft.dateTimeIsUntouchedDefault,
        location: draft.location,
        textBoxes: draft.textBoxes,
        selectedStyle: draft.selectedStyle,
        aspectRatio: draft.aspectRatio,
        shape: draft.shape,
        renderOptions: {
          ...currentState.renderOptions,
          ...draft.renderOptions,
          // #406: the layout version is set explicitly, never inherited
          // from the fresh-session stamp by the merge — a pre-#406
          // draft has no version and must restore as legacy.
          shapeLayoutVersion: draft.renderOptions.shapeLayoutVersion,
          // Same pin for the Bortle class: a draft without one restores
          // as the legacy default (absent), never inheriting the
          // fresh-session value by the merge.
          bortleClass: draft.renderOptions.bortleClass,
          // Same pin for the frame style (#503): a draft without one
          // restores as classic (absent), never inheriting a
          // Double/Fine value the shared store already carries.
          frameStyle: draft.renderOptions.frameStyle,
          starColorMode: draft.renderOptions.starColorMode,
        },
        sampleDesignLastAutoSynced: draft.sampleDesignLastAutoSynced,
        // Same confirmed-location predicate as Generate / auto-reveal — a named
        // (0,0)/UTC draft must remount locked, not as a revealed wrong sky.
        revealed: hasConfirmedEditorLocation(draft.location),
      }));
      runAsSystemWrite(() => {
        setSelectedOccasion(draft.selectedOccasion);
        setCustomOccasion(resolveRestoredCustomOccasion(draft));
      });
    } else if (draftOutcome.status === "invalid" || draftOutcome.status === "storage-unavailable") {
      // Do not replace an unreadable or forward-version draft with defaults.
      draftWritesBlockedRef.current = true;
    }
    try {
      const revealedFlag = localStorage.getItem(REVEALED_FLAG);
      if (revealedFlag === "true" && hasConfirmedEditorLocation(useStore.getState().location)) {
        setRevealed(true);
      }
    } catch {
      // ignore storage errors (e.g. private browsing)
    }
    // Hydration baseline (audit B-01): the restore above and the
    // rest of the automatic initialization (URL prefill, the first
    // visual-options application) run inside the system-write
    // scope, so the generation still equals this value when
    // initialization completes. Any later advance is user work and
    // defeats saved-map hydration before its fetch even starts.
    editGenerationAtRestoreRef.current = useStore.getState().editGeneration;
    setRestored(true);
    void refreshPaidStatus();
  }, [setRevealed, setCustomOccasion, setSelectedOccasion, refreshPaidStatus]);

  useEffect(() => {
    if (!restored || !draftWritesBlockedRef.current) return;

    const unblockDraftWrites = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Node) || !editorSectionRef.current?.contains(target)) return;
      draftWritesBlockedRef.current = false;
    };
    const eventNames = ["input", "change", "click", "keydown"] as const;
    eventNames.forEach((eventName) => window.addEventListener(eventName, unblockDraftWrites, true));
    return () => {
      eventNames.forEach((eventName) => window.removeEventListener(eventName, unblockDraftWrites, true));
    };
  }, [editorSectionRef, restored]);

  useEffect(() => {
    if (!restored || prefillAppliedRef.current) return;
    // URL prefill is automatic initialization, not user work: the
    // whole application runs inside the store's system-write scope
    // so its store writes cannot advance the edit generation past
    // the restore baseline (audit B-01).
    runAsSystemWrite(() => {
      const sourceParam = searchParams.get("source");
      const dateParam = searchParams.get("date");
      const locationParam = searchParams.get("location");
      const checkoutParam = searchParams.get("checkout");
      const utmCampaignParam = searchParams.get("utm_campaign");
      const printVariantParam = parsePrintVariantParam(searchParams.get("print_variant"));
      const includeDigitalAddOnParam = searchParams.get("include_digital_addon");
      const includeSecondCopyParam = searchParams.get("include_second_copy");
      const shippingCountryParam = parseShippingCountryParam(searchParams.get("shipping_country"));
      if (
        !dateParam &&
        !locationParam &&
        !sourceParam &&
        !checkoutParam &&
        !printVariantParam &&
        !shippingCountryParam &&
        !utmCampaignParam
      ) {
        return;
      }

      let hasValidDate = false;
      let hasLocation = false;

      // Apply location first so a coordinate-resolved city timezone can interpret the
      // calendar date. Generic/name-only handoffs keep browser-local date parsing and
      // must not invent/reveal a (0,0) sky or merge a new label onto restored coords.
      let resolvedCityTimeZone: string | null = null;
      if (locationParam && locationParam.trim()) {
        const parsed = parseEditorLocationQuery(searchParams);
        if (parsed) {
          if (parsed.hasResolvedCoordinates) {
            // Canonical city query: overwrite full location so stale draft coords cannot
            // survive under the selected city name. Timezone is validated in the parser.
            setLocation({
              name: parsed.name,
              latitude: parsed.latitude,
              longitude: parsed.longitude,
              timezone: parsed.timezone,
            });
            // Auto-reveal must use the same confirmed nonzero-coordinate predicate as
            // Generate eligibility — explicit lat=0&lon=0 stays unresolved/locked.
            hasLocation = hasConfirmedEditorLocation(parsed);
            if (hasLocation) {
              resolvedCityTimeZone = parsed.timezone;
            } else {
              // Numeric (0,0) (or otherwise unconfirmed) must not keep a prior reveal.
              setRevealed(false);
            }
          } else {
            // Name-only handoff: always unconfirmed until coordinates are newly
            // confirmed. Never inherit restored coords (even for the same label),
            // never write NaN into store, and always clear prior reveal.
            const previous = useStore.getState().location;
            const applied = applyEditorLocationQueryToState(previous, searchParams);
            if (applied) {
              setLocation({
                name: applied.name,
                latitude: applied.latitude,
                longitude: applied.longitude,
                timezone: applied.timezone,
              });
              setRevealed(false);
            }
          }
        }
      }

      if (dateParam) {
        const parsedISO = parseCalendarDateParamToIso(dateParam, resolvedCityTimeZone);
        if (parsedISO) {
          setDateTime(parsedISO);
          hasValidDate = true;
        }
      }

      if (hasValidDate && hasLocation) {
        setRevealed(true);
      }

      // Campaign/quick URL handoffs set date+place but historically left classic
      // placeholder title/subtitle/dedication untouched. Sync place + date into
      // eligible subtitle/dedication boxes so the preview matches the moment.
      // Use the validated YYYY-MM-DD `dateParam` directly rather than formatting
      // `state.dateTime` in the placeholder `UTC` zone — for name-only handoffs
      // from east-of-UTC browsers (e.g. Pacific/Auckland during DST), browser-local
      // noon converts to the previous UTC day (`2026-11-30T23:00:00Z`).
      if (hasValidDate || hasLocation) {
        const state = useStore.getState();
        const synced = syncSampleDesignTextBoxes({
          textBoxes: state.textBoxes,
          touched: {},
          lastAutoSynced: state.sampleDesignLastAutoSynced,
          locationDisplayName: hasLocation ? state.location.name : null,
          dateValue: hasValidDate && dateParam ? dateParam.trim() : null,
        });
        if (synced.changed) {
          setTextBoxes(synced.textBoxes);
          useStore.getState().setSampleDesignLastAutoSynced(synced.lastAutoSynced);
        }
      }

      const giftTraffic = resolveEditorGiftTrafficIntent({
        source: sourceParam,
        checkoutParam,
        printVariantParam,
        utmCampaign: utmCampaignParam,
        explicitIncludeDigitalAddOn: /^(1|true|yes)$/i.test(includeDigitalAddOnParam ?? ""),
      });

      if (printVariantParam) {
        setPreferredPrintVariant(printVariantParam);
      } else if (giftTraffic.paywallIntent === "print") {
        setPreferredPrintVariant(giftTraffic.preferredPrintVariant);
      }

      if (/^(1|true|yes)$/i.test(includeDigitalAddOnParam ?? "")) {
        setPreferredIncludeDigitalAddOn(true);
      } else if (giftTraffic.preferredIncludeDigitalAddOn) {
        setPreferredIncludeDigitalAddOn(true);
      }

      if (/^(1|true|yes)$/i.test(includeSecondCopyParam ?? "")) {
        setIncludeSecondCopy(true);
      }

      if (shippingCountryParam && printShippingCountries.includes(shippingCountryParam)) {
        setPrintShippingCountryValue(shippingCountryParam, "query-param");
      }
      if (shouldAutoOpenEditorDigitalPaywall(sourceParam, checkoutParam)) {
        setPaywallIntent("digital");
      } else if (giftTraffic.paywallIntent === "print") {
        setPaywallIntent("print");
      }

      trackFunnelStep("preview_started", {
        source: sourceParam ?? "editor-direct",
        hasDate: hasValidDate,
        hasLocation,
      });
      try {
        if (sourceParam) {
          sessionStorage.setItem("preview_source", sourceParam);
        }
      } catch {
        // ignore storage errors
      }

      prefillAppliedRef.current = true;
    });
  }, [
    printShippingCountries,
    restored,
    searchParams,
    setDateTime,
    setLocation,
    setPrintShippingCountryValue,
    setRevealed,
    setTextBoxes,
  ]);

  const applyHydratedMapRecipe = useCallback(
    (recipe: HydratableMapRecipe) => {
      if (recipe.datetimeISO) setDateTime(recipe.datetimeISO);
      if (recipe.location) setLocation(normalizeHydratedLocation(recipe.location));
      if (recipe.textBoxes?.length) setTextBoxes(recipe.textBoxes);
      if (recipe.selectedStyle) setStyle(recipe.selectedStyle);
      const aspect = resolveRecipeAspectRatio(recipe);
      if (aspect) setAspectRatio(aspect);
      const shapeValue = resolveRecipeShape(recipe);
      if (shapeValue) setShape(shapeValue);
      if (recipe.renderOptions) {
        setRenderOptions({
          ...recipe.renderOptions,
          // #406: explicit, as in the draft restore — a saved design
          // without a version hydrates as legacy, never converted by
          // the merge against the fresh-session stamp.
          shapeLayoutVersion: recipe.renderOptions.shapeLayoutVersion,
          // Same pin for the Bortle class: a saved design without one
          // hydrates as the legacy default (absent), never inheriting
          // a non-default value from the draft-restored session state
          // this merge runs against.
          bortleClass: recipe.renderOptions.bortleClass,
          // Same pin for the frame style (#503): a saved design
          // without one hydrates as classic (absent), never inheriting
          // a Double/Fine selection from the draft-restored session
          // state this merge runs against.
          frameStyle: recipe.renderOptions.frameStyle,
          starColorMode: recipe.renderOptions.starColorMode,
        });
      } else {
        setRenderOptions({ starColorMode: undefined });
      }
      if (recipe.selectedOccasion) {
        setSelectedOccasion(recipe.selectedOccasion);
        setCustomOccasion(false);
      } else if (recipe.location?.name) {
        setCustomOccasion(true);
      }
      if (recipe.location?.name) {
        setRevealed(true);
      }
    },
    [
      setAspectRatio,
      setCustomOccasion,
      setDateTime,
      setLocation,
      setRenderOptions,
      setRevealed,
      setSelectedOccasion,
      setShape,
      setStyle,
      setTextBoxes,
    ]
  );

  // S93-2 class 5: keep the map-id mirror current. Declared
  // before the hydration effect so a commit that both restores
  // state and arms hydration is reflected before the fetch
  // captures its baseline. The edit generation needs no effect:
  // it advances synchronously inside the store's mutation path
  // (S96-2 F7) for user work, while the restore and automatic
  // initialization writes run inside the system-write scope and
  // never advance it (audit B-01).
  useEffect(() => {
    mapIdFromQueryRef.current = mapIdFromQuery;
  }, [mapIdFromQuery]);

  // Keep the apply callback stable for the hydration effect without
  // listing recipe fields as effect deps. Those fields change during
  // post-init visual-option derivation; depending on them cancelled
  // the in-flight /api/maps fetch while alreadyHandled stayed true,
  // so map_id hydration silently never applied (Next 16.4.x timing).
  const applyHydratedMapRecipeRef = useRef(applyHydratedMapRecipe);
  useEffect(() => {
    applyHydratedMapRecipeRef.current = applyHydratedMapRecipe;
  }, [applyHydratedMapRecipe]);

  useEffect(() => {
    // Start only once the draft is restored AND the automatic
    // visual-options initialization has landed. The start gate
    // compares the live edit generation with the baseline captured
    // when the restore completed: any advance since then is user
    // work that predates the fetch, so hydration must not start at
    // all (audit B-01). Once the fetch starts, its own captured
    // generation defeats a slow /api/maps response if the user
    // edits while it is in flight — the editor's own automatic
    // initialization can do neither, because those writes run
    // inside the system-write scope (Codex P1, fix round 1).
    //
    // Effect deps are intentionally narrow (map id / restore / init /
    // retry only). Recipe fields like renderOptions must NOT re-run
    // this effect: a re-run cancels the in-flight fetch via cleanup
    // while mapFromUrlHandledRef stays true, so hydration never
    // retries and the editor keeps the empty local draft.
    const requestedMapId = mapIdFromQuery;
    if (
      !requestedMapId ||
      !shouldStartMapHydration({
        restored,
        visualOptionsInitialized,
        alreadyHandled: mapFromUrlHandledRef.current,
        mapId: requestedMapId,
        editGenerationAtRestore: editGenerationAtRestoreRef.current,
        editGenerationNow: useStore.getState().editGeneration,
      })
    ) {
      return;
    }
    mapFromUrlHandledRef.current = true;
    const generationAtFetchStart = useStore.getState().editGeneration;
    let cancelled = false;

    void (async () => {
      // S4 A2: the attempt is classified by loadLinkedMapRecipe.
      // A response that arrives after the user edited anything,
      // after this effect was cleaned up, or for a map the URL no
      // longer names must not overwrite the live editor state —
      // the fence's shouldApply below decides that, and a refusal
      // is "defeated", NOT a failure. A load that itself failed
      // (HTTP error, unreadable body, not a recipe, rejected
      // fetch) is surfaced as explicit failure state with a retry
      // instead of silently leaving the local draft in place.
      const result = await loadLinkedMapRecipe({
        mapId: requestedMapId,
        fetchRecipe: (mapId) =>
          fetch(`/api/maps?id=${encodeURIComponent(mapId)}`),
        isHydratable: isHydratableMapRecipe,
        shouldApply: () =>
          shouldApplyHydratedMapRecipe({
            cancelled,
            requestedMapId,
            currentMapId: mapIdFromQueryRef.current,
            editGenerationAtFetchStart: generationAtFetchStart,
            editGenerationNow: useStore.getState().editGeneration,
          }),
      });

      if (result.status === "failed") {
        if (!cancelled) {
          setMapHydrationFailure({ mapId: requestedMapId });
        }
        return;
      }
      if (result.status !== "applied") return;

      const data = result.data as HydratableMapRecipe & { datetimeISO: string };
      try {
        draftWritesBlockedRef.current = false;
        applyHydratedMapRecipeRef.current(data);
        loadedMapIdRef.current = requestedMapId;
        // Fingerprint fallbacks read live store state at apply time so
        // this effect does not need recipe-field dependencies.
        const live = useStore.getState();
        loadedMapFingerprintRef.current = stableMapRecipeFingerprint(
          buildRecipeFromState({
            dateTime: data.datetimeISO,
            location: normalizeHydratedLocation(data.location),
            textBoxes: data.textBoxes ?? [],
            selectedStyle: data.selectedStyle ?? live.selectedStyle,
            aspectRatio: resolveRecipeAspectRatio(data) ?? live.aspectRatio,
            shape: resolveRecipeShape(data) ?? live.shape,
            renderOptions: data.renderOptions ?? live.renderOptions,
          })
        );

        try {
          localStorage.setItem(CHECKOUT_MAP_KEY, requestedMapId);
        } catch {
          // ignore storage errors
        }

        trackFunnelStep("preview_started", {
          source: "map-hub",
          hasDate: true,
          hasLocation: Boolean(data.location?.name),
        });
      } catch {
        // Applying a valid recipe failed; keep the current draft
        // (the pre-S4 behaviour for the apply phase — load failures
        // themselves are surfaced above, never swallowed here).
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mapIdFromQuery, mapHydrationRetryNonce, restored, visualOptionsInitialized]);

  // S4 A2: retrying a failed map-link load is an explicit user
  // decision, so the start gate's baselines re-anchor at the
  // click: the handled-once flag is re-armed, the restore
  // baseline becomes the generation at the click (the B-01 gate
  // then only refuses for work that predates the retry itself),
  // and the attempt nonce re-runs the hydration effect. Edits
  // made while the retry is in flight still defeat application
  // via the fetch-start generation the effect captures.
  const handleRetryMapHydration = useCallback(() => {
    setMapHydrationFailure(null);
    mapFromUrlHandledRef.current = false;
    editGenerationAtRestoreRef.current = useStore.getState().editGeneration;
    setMapHydrationRetryNonce((n) => n + 1);
  }, []);

  // S4 A2: the explicit alternative — keep the current draft and
  // dismiss the failure. The handled-once flag stays set, so the
  // load is not retried implicitly.
  const handleContinueWithDraft = useCallback(() => {
    setMapHydrationFailure(null);
  }, []);

  useEffect(() => {
    if (!restored || !revealed || paid || digitalIntentHandledRef.current) return;
    const checkoutParam = searchParams.get("checkout");
    const sourceParam = searchParams.get("source");
    if (!shouldAutoOpenEditorDigitalPaywall(sourceParam, checkoutParam)) return;
    // Google Play app mode: never auto-open a digital purchase.
    if (isAndroidAppModeClient()) return;

    digitalIntentHandledRef.current = true;
    setPaywallIntent("digital");
    setPaywallOpen(true);
    setCheckoutError(null);
    trackPaywallOpenedEvent("digital", "checkout_param");
  }, [
    paid,
    paywallVariant,
    renderOptions.visualMode,
    restored,
    revealed,
    searchParams,
    trackPaywallOpenedEvent,
  ]);

  useEffect(() => {
    if (!restored || !revealed || paid || !printCheckoutEnabled || printIntentHandledRef.current) return;
    const sourceParam = searchParams.get("source");
    const checkoutParam = searchParams.get("checkout");
    const utmCampaignParam = searchParams.get("utm_campaign");
    const printVariantParam = parsePrintVariantParam(searchParams.get("print_variant"));
    const includeDigitalAddOnParam = searchParams.get("include_digital_addon");
    const giftTraffic = resolveEditorGiftTrafficIntent({
      source: sourceParam,
      checkoutParam,
      printVariantParam,
      utmCampaign: utmCampaignParam,
      explicitIncludeDigitalAddOn: /^(1|true|yes)$/i.test(includeDigitalAddOnParam ?? ""),
    });
    if (!giftTraffic.autoOpenPaywall) {
      return;
    }
    if (shouldAutoOpenEditorDigitalPaywall(sourceParam, checkoutParam)) {
      return;
    }

    printIntentHandledRef.current = true;
    setPaywallIntent("print");
    if (giftTraffic.preferredIncludeDigitalAddOn) {
      setPreferredIncludeDigitalAddOn(true);
    }
    setPaywallOpen(true);
    setCheckoutError(null);
    trackPaywallOpenedEvent("print", "gift_traffic_auto");
  }, [
    paid,
    paywallVariant,
    printCheckoutEnabled,
    renderOptions.visualMode,
    restored,
    revealed,
    searchParams,
    trackPaywallOpenedEvent,
  ]);

  useEffect(() => {
    if (typeof window === "undefined" || !restored) return;
    if (draftWritesBlockedRef.current) return;
    const state = useStore.getState();
    const recipe = buildRecipeFromState({
      dateTime,
      location,
      textBoxes,
      selectedStyle,
      aspectRatio,
      shape,
      renderOptions,
    });
    const draft = {
      ...recipe,
      selectedOccasion,
      sampleDesignLastAutoSynced: state.sampleDesignLastAutoSynced,
      // Persist date provenance with the draft so the restore above can
      // reconstruct the store flag exactly (see editorDraft.ts).
      dateTimeIsUntouchedDefault: state.dateTimeIsUntouchedDefault,
    };
    const saveOutcome = writeEditorDraftToHost(window, draft);
    // S4 A1: EVERY outcome moves the save status — a failed write
    // (storage-unavailable / invalid) surfaces an honest failure
    // state instead of leaving the previous saved copy standing,
    // and only a later successful write clears it.
    setDraftSaveStatus((prev) =>
      draftSaveStatusAfterWrite(
        prev,
        saveOutcome.status === "saved"
          ? {
              status: "saved",
              savedAtLabel: new Date(saveOutcome.savedAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              }),
            }
          : saveOutcome,
      ),
    );
  }, [
    aspectRatio,
    dateTime,
    location,
    renderOptions,
    restored,
    selectedOccasion,
    selectedStyle,
    shape,
    textBoxes,
  ]);

  const toggleCard = (id: string) =>
    setCollapsedCards((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));

  const setCardState = (updates: Record<string, boolean>) =>
    setCollapsedCards((prev) => ({ ...prev, ...updates }));

  const handleReveal = useCallback(() => {
    if (isRevealing) return;
    if (!canReveal || !hasDate) {
      inputsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const revealStartedAt = Date.now();
    setRevealStageIndex(0);
    setIsRevealing(true);
    track("preview_reveal_animation_started", {
      source: getPreviewSource() ?? "editor",
      visualMode: renderOptions.visualMode,
    });
    if (typeof window !== "undefined" && revealTimerRef.current) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    revealTimerRef.current = window.setTimeout(() => {
      setRevealed(true);
      setIsRevealing(false);
      setRevealStageIndex(0);
      revealTimerRef.current = null;
      // Shift into edit mode with a compact default panel state.
      setCollapsedCards((prev) => ({
        ...prev,
        dateLocation: true,
        textStyling: true,
        style: true,
        shape: true,
        frame: true,
        advanced: true,
      }));
      track("reveal_map", { visualMode: renderOptions.visualMode, isPaid: paid });
      track("preview_reveal_animation_completed", {
        source: getPreviewSource() ?? "editor",
        durationMs: Math.max(0, Date.now() - revealStartedAt),
      });
      trackFunnelStep("editor_reveal", { source: getPreviewSource() ?? "editor" });
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(REVEALED_FLAG, "true");
        } catch {
          // ignore storage errors (e.g. private browsing)
        }
      }
      requestAnimationFrame(() => {
        previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }, REVEAL_ANIMATION_MS);
  }, [canReveal, getPreviewSource, hasDate, isRevealing, paid, renderOptions.visualMode, setRevealed]);

  // C2: while setup is incomplete the unlock button is a guide, not a
  // dead disabled control — tapping expands the Date & Location card if
  // needed, then scrolls to and focuses the first missing field (date
  // before place; an unconfirmed place targets the place field). Once
  // complete it reveals exactly as before; while revealing it stays a
  // real disabled button. (handleReveal above keeps its own scroll
  // fallback for non-button callers.)
  const handleRevealButtonPress = useCallback(() => {
    if (isRevealing) return;
    if (canReveal) {
      handleReveal();
      return;
    }
    const field = getSetupGuideField({ hasDate, hasPlace: hasConfirmedLocation });
    if (!field) return;
    if (collapsedCards.dateLocation) {
      setCardState({ dateLocation: false });
    }
    scrollToSetupField(dateLocationRef.current, field);
  }, [
    canReveal,
    collapsedCards.dateLocation,
    handleReveal,
    hasConfirmedLocation,
    hasDate,
    isRevealing,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!isRevealing) {
      setRevealStageIndex(0);
      return;
    }
    setRevealStageIndex(0);
    let nextStage = 0;
    const stageInterval = window.setInterval(
      () => {
        nextStage = Math.min(REVEAL_STAGES.length - 1, nextStage + 1);
        setRevealStageIndex(nextStage);
        if (nextStage >= REVEAL_STAGES.length - 1) {
          window.clearInterval(stageInterval);
        }
      },
      Math.max(180, Math.floor(REVEAL_ANIMATION_MS / REVEAL_STAGES.length))
    );
    return () => window.clearInterval(stageInterval);
  }, [isRevealing]);

  const applySampleMoment = useCallback(() => {
    const preset = occasionPresets.find((item) => item.id === "wedding") ?? occasionPresets[0];
    if (!preset) return;
    applyPreset(preset.id);
    track("sample_moment_applied", { preset: preset.id });
    dateLocationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [applyPreset]);

  const renderExportFile = useCallback(
    async (mode: "preview" | "hd", premiumOverride?: boolean) => {
      // Ensure all fonts are loaded before export
      if (typeof document !== "undefined" && document.fonts) {
        await document.fonts.ready;
      }

      const recipe = buildRecipeFromState({
        dateTime,
        location,
        textBoxes,
        selectedStyle,
        aspectRatio,
        shape,
        renderOptions,
      });
      const width = mode === "hd" ? 6000 : 1200;
      // Export dimensions come from the selected aspect ratio only (E-2):
      // the shape SVG viewBoxes are all square and must not size exports.
      const { height } = getExportDimensions(width, recipe.aspectRatio);
      const canvas = document.createElement("canvas");
      const watermark = mode !== "hd";
      const premium = premiumOverride ?? paid;

      // Render the map
      await renderStarMap({
        recipe,
        canvas,
        width,
        height,
        watermark,
        // Keep free preview exports visually aligned with paid HD output (only resolution/watermark differ).
        quality: "export",
        premium,
      });

      const blob = await canvasToPngBlob(canvas);
      const filename = buildStarMapDownloadFilename({
        recipe,
        mode: mode === "hd" ? "hd" : "preview",
      });
      return { blob, filename };
    },
    [aspectRatio, dateTime, location, paid, renderOptions, selectedStyle, shape, textBoxes]
  );

  const triggerDownload = useCallback((blob: Blob, filename: string) => {
    const result = triggerBlobDownload(blob, filename);
    if (result.ok) {
      setDownloadHint(getDownloadLocationHint());
    }
    return result;
  }, []);

  useEffect(() => {
    if (!downloadHint) return;
    const timeout = window.setTimeout(() => setDownloadHint(null), 12000);
    return () => window.clearTimeout(timeout);
  }, [downloadHint]);

  useEffect(() => {
    if (!showFreeExportUpsell) return;
    const timeout = window.setTimeout(() => setShowFreeExportUpsell(false), 45000);
    return () => window.clearTimeout(timeout);
  }, [showFreeExportUpsell]);

  const handleExport = useCallback(
    async (mode: "preview" | "hd") => {
      const isHd = mode === "hd";
      if (isHd) {
        if (hdExportInFlightRef.current) return;
        hdExportInFlightRef.current = true;
        setHdExportInFlight(true);
      }
      let hasAccess = paid;
      if (isHd && !paid) {
        hasAccess = await refreshPaidStatus();
        if (!hasAccess) {
          setPendingExport(mode);
          setPaywallIntent("digital");
          setPaywallOpen(true);
          setCheckoutError(null);
          track("paywall_view", {
            visualMode: renderOptions.visualMode,
            experiment: PAYWALL_COPY_EXPERIMENT,
            variant: paywallVariant,
          });
          trackPaywallOpenedEvent("digital", "hd_export_gate");
          if (typeof window !== "undefined") {
            try {
              if (revealed) localStorage.setItem(REVEALED_FLAG, "true");
            } catch {
              // ignore storage errors (e.g. private browsing)
            }
          }
          hdExportInFlightRef.current = false;
          setHdExportInFlight(false);
          return;
        }
      }
      try {
        if (isHd) {
          const rendered = await renderExportFile("hd", true);
          const triggered = triggerDownload(rendered.blob, rendered.filename);
          if (!triggered.ok) {
            setCheckoutError(formatHdExportFailedMessage(true));
            return;
          }
          const consumed = await consumeHdCredit();
          if (!consumed) {
            setCheckoutError(formatHdExportConsumeFailedMessage());
            return;
          }
          track("export_hd_clicked", {
            isPaid: hasAccess,
            visualMode: renderOptions.visualMode,
            exportResolution: 6000,
          });
          trackFunnelStep("download_started", { source: "editor" });
          track("export_download", { type: "hd" });
          trackFunnelStep("download_completed", { source: "editor" });
          return;
        }
        track("export_free_clicked", {
          isPaid: hasAccess,
          visualMode: renderOptions.visualMode,
          exportResolution: 1200,
        });
        track("export_download", { type: "preview" });
        const renderedPreview = await renderExportFile("preview", hasAccess);
        const downloadResult = triggerDownload(renderedPreview.blob, renderedPreview.filename);
        // Show upgrade nudge only for unpaid users — highest-intent moment in the funnel
        if (!hasAccess && downloadResult.ok) {
          setShowFreeExportUpsell(true);
        }
      } catch (error) {
        console.error("Export failed", error);
        if (isHd) {
          setCheckoutError(formatHdExportFailedMessage(true));
        }
      } finally {
        if (isHd) {
          hdExportInFlightRef.current = false;
          setHdExportInFlight(false);
        }
      }
    },
    [
      consumeHdCredit,
      paid,
      paywallVariant,
      refreshPaidStatus,
      renderExportFile,
      renderOptions.visualMode,
      revealed,
      trackPaywallOpenedEvent,
      triggerDownload,
    ]
  );

  const startCheckout = useCallback(
    async (
      plan: CheckoutPlan,
      options?: {
        orderType?: CheckoutOrderType;
        printVariant?: PrintVariant;
        merchFamily?: MerchFamilyId;
        merchOptions?: { size?: string; color?: string };
        includeDigitalAddOn?: boolean;
        includeCardAddOn?: boolean;
        includeSecondCopy?: boolean;
        isGift?: boolean;
        customerEmail?: string;
      }
    ) => {
      if (checkoutInFlightRef.current) return;
      // Instrumentation only: client stage marks from pay click → Stripe handoff.
      const clientTiming = createCheckoutClientTimingCollector();
      markCheckoutClientTiming(clientTiming, "submit");
      let clientTimingCorrelationId: string | null = null;
      let clientTimingEmitted = false;
      const emitClientTiming = (outcome: "created" | "error") => {
        if (clientTimingEmitted) return;
        clientTimingEmitted = true;
        logCheckoutClientTiming(
          {
            collector: clientTiming,
            correlationId: clientTimingCorrelationId,
            outcome,
            method: "POST",
          },
          { track }
        );
      };
      const previewSource = getPreviewSource() ?? "editor";
      const referralCode = getCheckoutReferralCode();
      const orderType = options?.orderType === "print" ? "print" : "digital";
      const { promoCode, clearCarry } = resolveEditorSubmitPromotion({
        promoCode: getCheckoutPromoCode(),
        fieldEdited: promoCodeEdited,
        orderType,
        plan,
      });
      const merchFamily = typeof options?.merchFamily === "string" ? options.merchFamily : undefined;
      const merchOptions =
        options?.merchOptions && typeof options.merchOptions === "object"
          ? {
              size: typeof options.merchOptions.size === "string" ? options.merchOptions.size : undefined,
              color: typeof options.merchOptions.color === "string" ? options.merchOptions.color : undefined,
            }
          : undefined;
      const printVariant = parsePrintVariant(
        orderType === "print" ? options?.printVariant : undefined,
        "poster_framed"
      );
      const includeDigitalAddOn = Boolean(options?.includeDigitalAddOn);
      const includeCardAddOn = Boolean(options?.includeCardAddOn);
      // Standalone keepsake card: the purchasable item IS the 4×6 card,
      // so its artwork is the dedicated card export (below), never the
      // poster-shaped print export.
      const isStandaloneCard = printVariant === "card_4x6";
      const includeSecondCopy = Boolean(options?.includeSecondCopy);
      const isGift = Boolean(options?.isGift);
      const recipeForCheckout = buildRecipeFromState({
        dateTime,
        location,
        textBoxes,
        selectedStyle,
        aspectRatio,
        shape,
        renderOptions,
      });
      let checkoutApiResponseReceived = false;
      let lastCheckoutDiagnostics: ReturnType<typeof parseCheckoutApiErrorPayload> | null = null;
      try {
        checkoutInFlightRef.current = true;
        setCheckoutInFlight(true);
        setCheckoutError(null);
        setCheckoutFallbackOffer(null);
        if (clearCarry) {
          // Suppress the still-loaded carry/URL as well as storage on retries.
          setPromoCodeEdited(true);
          setEditorPromoCode("");
          try {
            window.localStorage.removeItem(PROMO_CODE_KEY);
          } catch {
            // Storage can be unavailable in private browsing.
          }
          await clearEditorMetaCheckoutCarry();
        }
        track("checkout_started", {
          visualMode: renderOptions.visualMode,
          plan,
          orderType,
          printVariant: orderType === "print" ? printVariant : undefined,
          includeDigitalAddOn: orderType === "print" ? includeDigitalAddOn : undefined,
          includeCardAddOn: orderType === "print" ? includeCardAddOn : undefined,
          includeSecondCopy: orderType === "print" ? includeSecondCopy : undefined,
          promoApplied: Boolean(promoCode),
          referralApplied: Boolean(referralCode),
        });
        let mapId: string | null = null;
        let mapSaveError: string | null = null;
        const recipeFingerprint = stableMapRecipeFingerprint(recipeForCheckout);
        if (
          loadedMapIdRef.current &&
          loadedMapFingerprintRef.current &&
          loadedMapFingerprintRef.current === recipeFingerprint
        ) {
          mapId = loadedMapIdRef.current;
          try {
            localStorage.setItem(CHECKOUT_MAP_KEY, mapId);
          } catch {
            // ignore storage errors
          }
        } else {
          try {
            const mapRes = await fetch("/api/maps", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(recipeForCheckout),
            });
            if (mapRes.ok) {
              const data = (await mapRes.json()) as { id?: string };
              if (typeof data.id === "string" && data.id.trim()) {
                mapId = data.id.trim();
                loadedMapIdRef.current = mapId;
                loadedMapFingerprintRef.current = recipeFingerprint;
                try {
                  localStorage.setItem(CHECKOUT_MAP_KEY, mapId);
                } catch {
                  // ignore storage errors (e.g. private browsing)
                }
              }
            } else {
              mapSaveError = `save_failed_${mapRes.status}`;
            }
          } catch {
            mapSaveError = "save_failed_network";
          }
        }
        if (!mapId) {
          throw new Error(mapSaveError ?? "map_save_failed");
        }

        const checkoutPayload: {
          mapId?: string;
          plan: CheckoutPlan;
          promoCode?: string;
          orderType?: CheckoutOrderType;
          printVariant?: PrintVariant;
          merchFamily?: MerchFamilyId;
          merchOptions?: { size?: string; color?: string };
          includeDigitalAddOn?: boolean;
          includeCardAddOn?: boolean;
          includeSecondCopy?: boolean;
          isGift?: boolean;
          printAssetId?: string;
          cardPrintAssetId?: string;
          recipeFingerprint?: string;
          shippingCountry?: string;
          referralCode?: string;
          customerEmail?: string;
          checkoutHandoff?: string;
        } = { plan, checkoutHandoff: createCheckoutHandoffToken() };
        if (mapId) checkoutPayload.mapId = mapId;
        if (promoCode) checkoutPayload.promoCode = promoCode;
        if (referralCode) checkoutPayload.referralCode = referralCode;
        if (options?.customerEmail) checkoutPayload.customerEmail = options.customerEmail;
        if (isGift) checkoutPayload.isGift = true;
        if (orderType === "print") {
          if (!printShippingCountry) {
            throw new Error("missing_shipping_country");
          }
          if (merchFamily) {
            checkoutPayload.merchFamily = merchFamily;
            if (merchOptions) checkoutPayload.merchOptions = merchOptions;
          }
          const recipeFingerprint = stableMapRecipeFingerprint(recipeForCheckout);
          checkoutPayload.recipeFingerprint = recipeFingerprint;
          if (typeof document !== "undefined" && document.fonts) {
            await document.fonts.ready;
          }
          // Print asset dimensions: ladder width × the design's selected
          // aspect ratio (E-2). Never the shape viewBox — it is square for
          // every shape, which silently squared every shaped print file.
          // Use JPEG for print asset upload to stay under API payload limits while preserving high quality.
          // Retry quality first, then a smaller export size if still too large for API transport.
          let uploadedAssetId: string | null = null;
          let lastAssetError: string | null = null;
          if (mapId && !isStandaloneCard) {
            try {
              const resolveRes = await fetch(
                `/api/print/assets/resolve?map_id=${encodeURIComponent(mapId)}&fingerprint=${encodeURIComponent(recipeFingerprint)}`
              );
              if (resolveRes.ok) {
                const resolveData = (await resolveRes.json().catch(() => null)) as {
                  assetId?: string;
                } | null;
                if (typeof resolveData?.assetId === "string" && resolveData.assetId.trim()) {
                  uploadedAssetId = resolveData.assetId.trim();
                }
              }
            } catch {
              // fall through to render + upload
            }
          }
          const lowMemoryDevice = isLikelyLowMemoryDevice();
          // Standalone card: no poster-shaped export at all — the card
          // export block below produces the order's only artwork.
          const exportWidths = isStandaloneCard
            ? []
            : printVariant === "poster_framed"
              ? lowMemoryDevice
                ? [3200, 2800, 2400, 2000, 1700]
                : [4200, 3800, 3400, 3000, 2600]
              : lowMemoryDevice
                ? [3600, 3200, 2800, 2400, 2000, 1700]
                : [5400, 5000, 4600, 4200, 3800, 3400];
          const uploadQualities = [0.92, 0.84, 0.76, 0.68, 0.6, 0.52, 0.44];
          for (const exportWidth of exportWidths) {
            if (uploadedAssetId) break;
            const { height: exportHeight } = getExportDimensions(
              exportWidth,
              recipeForCheckout.aspectRatio,
            );
            const printCanvas = document.createElement("canvas");
            try {
              await renderStarMap({
                recipe: recipeForCheckout,
                canvas: printCanvas,
                width: exportWidth,
                height: exportHeight,
                watermark: false,
                quality: "export",
                premium: true,
                matPurpose: "print",
              });
            } catch {
              lastAssetError = "print_render_failed";
              continue;
            }
            for (let index = 0; index < uploadQualities.length; index += 1) {
              const quality = uploadQualities[index];
              let dataUrl = "";
              try {
                dataUrl = printCanvas.toDataURL("image/jpeg", quality);
              } catch {
                lastAssetError = "print_asset_generation_failed";
                continue;
              }
              if (!dataUrl.startsWith("data:image/jpeg;base64,")) {
                lastAssetError = "print_asset_generation_failed";
                continue;
              }
              if (estimateDataUrlBytes(dataUrl) > MAX_PRINT_ASSET_BYTES) {
                lastAssetError = "print_asset_too_large";
                continue;
              }
              const printAssetRes = await fetch("/api/print/assets", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  mapId: mapId ?? undefined,
                  dataUrl,
                  source: "editor",
                  recipeFingerprint,
                }),
              });
              const printAssetData = (await printAssetRes.json().catch(() => null)) as {
                assetId?: string;
                error?: string;
              } | null;
              if (printAssetRes.ok && printAssetData?.assetId) {
                uploadedAssetId = printAssetData.assetId;
                break;
              }
              if (typeof printAssetData?.error === "string") {
                lastAssetError = printAssetData.error;
              }
              const shouldRetryForSize =
                index < uploadQualities.length - 1 &&
                typeof printAssetData?.error === "string" &&
                /16MB|base64|Invalid print asset/i.test(printAssetData.error);
              if (!shouldRetryForSize) break;
            }
          }
          if (!uploadedAssetId && !isStandaloneCard) {
            track("print_asset_generation_failed", {
              source: "editor_checkout",
              reason: lastAssetError ?? "unknown",
              printVariant,
              lowMemoryDevice,
              shippingCountry: printShippingCountry,
            });
            if (lastAssetError === "print_asset_too_large") {
              throw new Error("print_asset_too_large");
            }
            if (lastAssetError === "print_render_failed") {
              throw new Error("print_render_failed");
            }
            throw new Error("print_asset_failed");
          }

          let uploadedCardAssetId: string | null = null;
          let lastCardAssetError: string | null = null;
          if (
            (includeCardAddOn && printVariant === "poster_framed" && !includeDigitalAddOn) ||
            isStandaloneCard
          ) {
            const cardFingerprint = cardRecipeFingerprintSuffix(recipeFingerprint);
            if (mapId) {
              try {
                const resolveCardRes = await fetch(
                  `/api/print/assets/resolve?map_id=${encodeURIComponent(mapId)}&fingerprint=${encodeURIComponent(cardFingerprint)}`
                );
                if (resolveCardRes.ok) {
                  const resolveCardData = (await resolveCardRes.json().catch(() => null)) as {
                    assetId?: string;
                  } | null;
                  if (typeof resolveCardData?.assetId === "string" && resolveCardData.assetId.trim()) {
                    uploadedCardAssetId = resolveCardData.assetId.trim();
                  }
                }
              } catch {
                // fall through to render + upload
              }
            }
            const cardExportWidths = lowMemoryDevice ? [2100, 1800, 1500] : [2700, 2400, 2100, 1800];
            for (const cardBaseWidth of cardExportWidths) {
              if (uploadedCardAssetId) break;
              const { width: cardWidth, height: cardHeight } = getCard4x6ExportDimensions(cardBaseWidth);
              const cardCanvas = document.createElement("canvas");
              try {
                await renderStarMap({
                  recipe: recipeForCheckout,
                  canvas: cardCanvas,
                  width: cardWidth,
                  height: cardHeight,
                  watermark: false,
                  quality: "export",
                  premium: true,
                  matPurpose: "print",
                });
              } catch {
                lastCardAssetError = "card_print_render_failed";
                continue;
              }
              for (let index = 0; index < uploadQualities.length; index += 1) {
                const quality = uploadQualities[index];
                let dataUrl = "";
                try {
                  dataUrl = cardCanvas.toDataURL("image/jpeg", quality);
                } catch {
                  lastCardAssetError = "card_print_asset_generation_failed";
                  continue;
                }
                if (!dataUrl.startsWith("data:image/jpeg;base64,")) {
                  lastCardAssetError = "card_print_asset_generation_failed";
                  continue;
                }
                if (estimateDataUrlBytes(dataUrl) > MAX_PRINT_ASSET_BYTES) {
                  lastCardAssetError = "card_print_asset_too_large";
                  continue;
                }
                const cardAssetRes = await fetch("/api/print/assets", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    mapId: mapId ?? undefined,
                    dataUrl,
                    source: "editor",
                    recipeFingerprint: cardFingerprint,
                  }),
                });
                const cardAssetData = (await cardAssetRes.json().catch(() => null)) as {
                  assetId?: string;
                  error?: string;
                } | null;
                if (cardAssetRes.ok && cardAssetData?.assetId) {
                  uploadedCardAssetId = cardAssetData.assetId;
                  break;
                }
                if (typeof cardAssetData?.error === "string") {
                  lastCardAssetError = cardAssetData.error;
                }
                const shouldRetryForSize =
                  index < uploadQualities.length - 1 &&
                  typeof cardAssetData?.error === "string" &&
                  /16MB|base64|Invalid print asset/i.test(cardAssetData.error);
                if (!shouldRetryForSize) break;
              }
            }
            if (!uploadedCardAssetId) {
              track("print_asset_generation_failed", {
                source: "editor_checkout_card",
                reason: lastCardAssetError ?? "unknown",
                printVariant,
                shippingCountry: printShippingCountry,
              });
              throw new Error("card_print_asset_failed");
            }
          }

          checkoutPayload.orderType = "print";
          checkoutPayload.printVariant = printVariant;
          checkoutPayload.includeDigitalAddOn = includeDigitalAddOn;
          checkoutPayload.includeCardAddOn = includeCardAddOn;
          checkoutPayload.includeSecondCopy = includeSecondCopy;
          if (isStandaloneCard) {
            // The card export IS this order's print asset: fulfilment
            // prints printAssetId on the card_4x6 variant as the order's
            // only item. includeCardAddOn stays false and no
            // cardPrintAssetId is sent — this is not a framed add-on.
            if (!uploadedCardAssetId) {
              throw new Error("card_print_asset_failed");
            }
            checkoutPayload.printAssetId = uploadedCardAssetId;
          } else {
            // Unreachable in practice — the guard above already threw
            // for a missing main asset on every non-standalone path —
            // but fail closed rather than send an asset-less order.
            if (!uploadedAssetId) {
              throw new Error("print_asset_failed");
            }
            checkoutPayload.printAssetId = uploadedAssetId;
            if (uploadedCardAssetId) checkoutPayload.cardPrintAssetId = uploadedCardAssetId;
          }
          checkoutPayload.shippingCountry = printShippingCountry;
        }

        // Record checkout start right before the checkout API handoff so
        // checkout_started -> checkout_request_received reflects real handoff quality.
        trackFunnelStep("checkout_started", {
          source: previewSource,
          plan: orderType === "print" ? printVariant : plan,
          experiment: PAYWALL_COPY_EXPERIMENT,
          variant: paywallVariant,
        });
        trackBeginCheckout({
          source: previewSource,
          plan,
          orderType,
          printVariant: orderType === "print" ? printVariant : undefined,
          includeDigitalAddOn: orderType === "print" ? includeDigitalAddOn : undefined,
          includeCardAddOn: orderType === "print" ? includeCardAddOn : undefined,
          includeSecondCopy: orderType === "print" ? includeSecondCopy : undefined,
        });

        type CheckoutResponse = {
          url?: string;
          error?: string;
          code?: string;
          reason?: string;
          diagnosticId?: string;
          editorRecoveryUrl?: string;
          promoApplied?: boolean;
          referralOfferApplied?: boolean;
          discountRejected?: boolean;
          promoInvalidDropped?: boolean;
        };

        let data: CheckoutResponse | null = null;
        const maxAttempts = 2;
        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          // Fresh handoff token per attempt (presence-only; never reused across failures).
          checkoutPayload.checkoutHandoff = createCheckoutHandoffToken();
          const attemptCorrelationId =
            lastCheckoutDiagnostics?.diagnosticId &&
            /^[a-zA-Z0-9_-]{8,64}$/.test(lastCheckoutDiagnostics.diagnosticId)
              ? lastCheckoutDiagnostics.diagnosticId
              : crypto.randomUUID();
          clientTimingCorrelationId = attemptCorrelationId;
          const attemptInit: RequestInit = {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-correlation-id": attemptCorrelationId,
            },
            body: JSON.stringify(checkoutPayload),
          };
          // Instrumentation only: mark when the checkout API request leaves the browser.
          markCheckoutClientTiming(clientTiming, "request_sent");
          const res = await fetch("/api/checkout", attemptInit);
          checkoutApiResponseReceived = true;
          // Overwrite on each attempt so the final response clock is the one that matters.
          markCheckoutClientTiming(clientTiming, "response_received", { overwrite: true });
          data = (await res.json().catch(() => null)) as CheckoutResponse | null;
          if (res.ok && data?.url) break;

          lastCheckoutDiagnostics = parseCheckoutApiErrorPayload(data, res.status);
          const failureCode = lastCheckoutDiagnostics.code;
          if (failureCode === "promotion_not_applicable") throw new Error("promotion_not_applicable");
          if (failureCode === "promotion_lookup_failed") throw new Error("promotion_lookup_failed");
          if (failureCode === "print_checkout_disabled") throw new Error("print_checkout_disabled");
          if (failureCode === "print_shipping_country_invalid") {
            throw new Error("print_shipping_country_invalid");
          }
          if (failureCode === "print_margin_guard_blocked") throw new Error("print_margin_guard_blocked");
          if (failureCode === "print_promotion_margin_blocked") {
            throw new Error("print_promotion_margin_blocked");
          }
          if (failureCode === "missing_shipping_country") throw new Error("missing_shipping_country");
          if (failureCode === "map_required") throw new Error("map_required");
          if (failureCode === "map_not_found") throw new Error("map_not_found");
          if (failureCode === CHECKOUT_SKY_LOCATION_REQUIRED_CODE) {
            throw new Error(CHECKOUT_SKY_LOCATION_REQUIRED_CODE);
          }

          const canRetry =
            attempt < maxAttempts && shouldRetryCheckoutFailure(failureCode, res.status);
          if (canRetry) {
            setCheckoutError(CHECKOUT_RETRY_STATUS_MESSAGE);
            track("checkout_retry", {
              source: previewSource,
              attempt,
              reason: failureCode,
              serverReason: lastCheckoutDiagnostics.serverReason ?? undefined,
              diagnosticId: lastCheckoutDiagnostics.diagnosticId ?? undefined,
              plan,
              orderType,
            });
            const retryDelayMs = failureCode === "rate_limited" || res.status === 429 ? 1200 : 400;
            await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
            continue;
          }
          // Exhausted handoff retries: reopen editor checkout so a fresh token can be minted.
          if (
            failureCode === "checkout_handoff_required" &&
            lastCheckoutDiagnostics.editorRecoveryUrl
          ) {
            markCheckoutClientTiming(clientTiming, "redirect");
            emitClientTiming("error");
            window.location.href = lastCheckoutDiagnostics.editorRecoveryUrl;
            return;
          }
          throw new Error(failureCode || "checkout_failed");
        }
        if (data?.url) {
          const promoApplied = Boolean(data.promoApplied);
          const referralOfferApplied = Boolean(data.referralOfferApplied);
          track("checkout_redirected", {
            source: previewSource,
            plan,
            orderType,
            promoApplied,
            referralOfferApplied,
            discountRejected: Boolean(data.discountRejected),
            promoInvalidDropped: Boolean(data.promoInvalidDropped),
            promotionSource: referralOfferApplied
              ? "referral_auto"
              : promoApplied
                ? "manual"
                : data.discountRejected
                  ? "referral_no_discount"
                  : "none",
            referralApplied: Boolean(referralCode),
            experiment: PAYWALL_COPY_EXPERIMENT,
            variant: paywallVariant,
          });
          if (data.promoInvalidDropped) {
            setCheckoutError(
              "That promo code wasn’t valid — continuing to checkout so you can enter another."
            );
            await new Promise((resolve) => setTimeout(resolve, 2200));
          } else if (data.discountRejected) {
            setCheckoutError(
              "We couldn't apply your discount automatically. You can still enter a promo code on the payment page."
            );
            await new Promise((resolve) => setTimeout(resolve, 2200));
          }
          // Instrumentation only: mark redirect handoff, then emit before navigation.
          markCheckoutClientTiming(clientTiming, "redirect");
          emitClientTiming("created");
          window.location.href = data.url;
          return;
        }
        throw new Error("no url");
      } catch (err) {
        emitClientTiming("error");
        console.error(err);
        const reason = (err as Error)?.message ?? "unknown";
        if (!checkoutApiResponseReceived) {
          trackCheckoutClientDiagnostic({
            reason,
            source: previewSource,
            plan: orderType === "print" ? printVariant : plan,
            orderType,
            printVariant: orderType === "print" ? printVariant : undefined,
            includeDigitalAddOn: orderType === "print" ? includeDigitalAddOn : undefined,
          });
        }
        const checkoutErrorMessage =
          reason === "rate_limited" || reason === "Too many requests. Please try again later."
            ? "One moment — too many checkout attempts. Please try again in a few seconds."
            : reason === "promotion_not_applicable"
              ? "This code isn't valid for this item."
              : reason === "promotion_lookup_failed"
                ? "We couldn't verify your promo code right now. Please try again in a moment."
                : reason === "print_asset_failed"
                  ? "We couldn't prepare your print file. Please try again."
                  : reason === "print_asset_too_large"
                    ? "This map export is too large for print checkout right now. Try a simpler style or contact support."
                    : reason === "print_render_failed"
                      ? "We couldn't render a high-res print on this device. Try again or use desktop for print checkout."
                      : reason === "card_print_asset_failed"
                        ? "We couldn't prepare the greeting card artwork. Please try checkout again."
                        : reason === "missing_card_print_asset"
                          ? "Keepsake card artwork is missing. Please reopen checkout and try again."
                          : reason === "missing_shipping_country"
                            ? "Select your shipping country to continue with print checkout."
                            : reason === "print_shipping_country_invalid"
                              ? "Shipping isn’t available for that country yet. Please select another."
                              : reason === "print_promotion_margin_blocked"
                                ? "That promo code would make this print order unavailable for the selected route or country."
                                : reason === "print_margin_guard_blocked"
                                  ? "That print option is temporarily unavailable for the selected country. Try another format or country."
                                  : reason === "print_checkout_disabled"
                                    ? "Print checkout is not live yet."
                                    : reason === CHECKOUT_SKY_LOCATION_REQUIRED_CODE
                                      ? CHECKOUT_SKY_LOCATION_REQUIRED_MESSAGE
                                      : reason === "map_required"
                                        ? "Generate your map preview before checkout."
                                        : reason === "map_not_found"
                                          ? "We couldn't find that map. Refresh preview and try checkout again."
                                          : reason.startsWith("save_failed_") || reason === "map_save_failed"
                                            ? "We couldn't save this map yet. Please retry in a moment."
                                            : reason === "unknown_error"
                                              ? "We couldn't start checkout right now. Please try again shortly."
                                              : "Checkout is unavailable right now. Please try again shortly.";
        setCheckoutError(checkoutErrorMessage);
        const offerFallback = shouldOfferDigitalSingleFallback({
          orderType,
          plan,
          code: reason,
        });
        if (offerFallback) {
          setCheckoutFallbackOffer("digital_single");
        }
        track("checkout_failed", {
          source: previewSource,
          reason,
          serverReason: lastCheckoutDiagnostics?.serverReason ?? undefined,
          diagnosticId: lastCheckoutDiagnostics?.diagnosticId ?? undefined,
          httpStatus: lastCheckoutDiagnostics?.httpStatus ?? undefined,
          plan,
          orderType,
          printVariant: orderType === "print" ? printVariant : undefined,
          includeDigitalAddOn: orderType === "print" ? includeDigitalAddOn : undefined,
          promoApplied: Boolean(promoCode),
          referralApplied: Boolean(referralCode),
          experiment: PAYWALL_COPY_EXPERIMENT,
          variant: paywallVariant,
          fallbackOffered: offerFallback ? "digital_single" : undefined,
        });
        checkoutInFlightRef.current = false;
        setCheckoutInFlight(false);
      }
    },
    [
      aspectRatio,
      dateTime,
      location,
      getPreviewSource,
      getCheckoutPromoCode,
      promoCodeEdited,
      getCheckoutReferralCode,
      printShippingCountry,
      renderOptions,
      selectedStyle,
      shape,
      textBoxes,
      paywallVariant,
    ]
  );

  // Prefill runs once. Follow subsequent print links without resetting the design.
  const printIntent = JSON.stringify([
    searchParams.get("checkout"),
    searchParams.get("print_variant"),
    searchParams.get("include_digital_addon"),
    searchParams.get("source"),
    searchParams.get("utm_campaign"),
  ]);
  const [lastOffer, setLastOffer] = useState<{ intent: string; choice: MobilePrintChoice } | null>(null);
  useEffect(() => {
    setLastOffer((offer) => (offer?.intent === printIntent ? offer : null));
  }, [printIntent]);
  const linkedVariant = searchParams.get("checkout") === "print"
    ? parsePrintVariantParam(searchParams.get("print_variant"))
    : null;
  const mobileChoice = mobilePrintChoice(
    linkedVariant,
    resolvePreferredIncludeDigitalAddOn({
      source: searchParams.get("source"),
      checkoutParam: searchParams.get("checkout"),
      printVariantParam: linkedVariant,
      utmCampaign: searchParams.get("utm_campaign"),
      explicitIncludeDigitalAddOn: /^(1|true|yes)$/i.test(searchParams.get("include_digital_addon") ?? ""),
    }),
    lastOffer?.intent === printIntent ? lastOffer.choice : null,
    androidAppMode,
  );

  const startPrintCheckout = useCallback(
    (options: {
      variant: PrintVariant;
      includeDigitalAddOn: boolean;
      includeCardAddOn?: boolean;
      includeSecondCopy?: boolean;
      isGift?: boolean;
      customerEmail?: string;
      source: "editor_print_panel" | "paywall_modal" | "mobile_preview" | "preview_primary_print_cta";
    }) => {
      setLastOffer({
        intent: printIntent,
        choice: {
          variant: options.variant,
          includeDigitalAddOn: options.includeDigitalAddOn,
          includeCardAddOn: Boolean(options.includeCardAddOn),
        },
      });
      setPreferredPrintVariant(options.variant);
      track("print_option_clicked", {
        source: options.source,
        variant: options.variant,
        includeDigitalAddOn: options.includeDigitalAddOn,
        includeCardAddOn: options.includeCardAddOn,
        includeSecondCopy: options.includeSecondCopy,
      });
      void startCheckout("single", {
        orderType: "print",
        printVariant: options.variant,
        includeDigitalAddOn: options.includeDigitalAddOn,
        includeCardAddOn: options.includeCardAddOn,
        includeSecondCopy: options.includeSecondCopy,
        isGift: options.isGift,
        customerEmail: options.customerEmail,
      });
    },
    [printIntent, startCheckout]
  );

  const startMerchCheckout = useCallback(
    (options: { family: MerchFamilyId; size?: string; color?: string }) => {
      track("print_option_clicked", {
        source: "editor_merch_panel",
        family: options.family,
        size: options.size,
        color: options.color,
      });
      void startCheckout("single", {
        orderType: "print",
        // keep a stable printVariant for legacy paths; backend switches to merch via merchFamily.
        printVariant: "poster_framed",
        includeDigitalAddOn: false,
        isGift: isGiftOrder,
        merchFamily: options.family,
        merchOptions: { size: options.size, color: options.color },
      });
    },
    [startCheckout, isGiftOrder]
  );

  const handleShare = useCallback(async () => {
    const recipe = buildRecipeFromState({
      dateTime,
      location,
      textBoxes,
      selectedStyle,
      aspectRatio,
      shape,
      renderOptions,
    });
    const res = await fetch("/api/maps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(recipe),
    });
    if (!res.ok) return;
    const { id } = (await res.json()) as { id: string };
    const url = `${window.location.origin}/m/${id}`;
    setShareLink(url);
    track("share_link_clicked", { isPaid: paid, visualMode: renderOptions.visualMode });
    track("share", { platform: "link" });
    if (navigator.share) {
      await navigator.share({ url, title: "My Star Map", text: "See this night sky moment" }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url).catch(() => {});
    }
  }, [aspectRatio, dateTime, location, paid, renderOptions, selectedStyle, shape, textBoxes]);

  const handleShareImage = useCallback(async () => {
    // Ensure all fonts are loaded before export
    if (typeof document !== "undefined" && document.fonts) {
      await document.fonts.ready;
    }

    const recipe = buildRecipeFromState({
      dateTime,
      location,
      textBoxes,
      selectedStyle,
      aspectRatio,
      shape,
      renderOptions,
    });
    const width = 1200;
    // Selected aspect ratio only (E-2) — never the square shape viewBox.
    const { height } = getExportDimensions(width, recipe.aspectRatio);
    const canvas = document.createElement("canvas");
    await renderStarMap({
      recipe,
      canvas,
      width,
      height,
      watermark: true,
      quality: "export",
      premium: paid,
    });
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    track("share_image_clicked", { isPaid: paid, visualMode: renderOptions.visualMode });
    track("share", { platform: "image" });

    const file = new File([blob], "star-map-share.png", { type: "image/png" });
    const shareData: ShareData = { files: [file], title: "My Star Map", text: "See this night sky moment" };

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // fallback below
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "star-map-share.png";
    link.click();
    URL.revokeObjectURL(url);
  }, [aspectRatio, dateTime, location, paid, renderOptions, selectedStyle, shape, textBoxes]);

  const handleCustomizeMore = useCallback(() => {
    if (isQuick && !allowAdvancedInQuick) {
      router.push("/editor");
      return;
    }
    setShowAdvancedState(true);
    requestAnimationFrame(() => handleEditScroll());
  }, [handleEditScroll, isQuick, router, allowAdvancedInQuick]);

  const handleLessOptions = useCallback(() => {
    if (!allowAdvanced) return;
    setShowAdvancedState(false);
    requestAnimationFrame(() => {
      previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [allowAdvanced]);

  const showGuidedForm = !revealed;
  const showEditor = revealed && showAdvanced;
  const titleBoxText = textBoxes.find((box) => box.id === "title")?.text?.trim() ?? "";
  const showDefaultTitleHint =
    revealed && !showEditor && titleBoxText === CLASSIC_DEFAULT_TITLE;
  const showSetupPanels = !revealed || showEditor;
  const visibleTextBoxes = showGuidedForm ? textBoxes.slice(0, 1) : textBoxes;
  const cardIds = ["dateLocation", "textStyling", "style", "shape", "frame", "advanced"] as const;
  const allCardsCollapsed = cardIds.every((id) => collapsedCards[id]);

  return (
    <>
      <MetaPromoDisclosure
        source={searchParams.get("source")}
        couponDropped={metaCarry?.couponDropped}
        effectivePromoCode={typeof window === "undefined" ? undefined : getCheckoutPromoCode()}
      />
      <section
        ref={editorSectionRef}
        id="editor"
        className="mx-auto w-full max-w-7xl py-12 sm:py-14 lg:max-w-none lg:py-12"
        data-force={forceViewport || "none"}
        data-is-desktop={String(isDesktop)}
      >
        {/* S4 A2: a failed map-link load is never silent — the
            visitor is told the linked design did not load, and
            chooses explicitly between retrying and keeping the
            draft they are looking at. */}
        {mapHydrationFailure && mapHydrationFailure.mapId === mapIdFromQuery ? (
          <div
            className="mx-auto mb-4 w-full max-w-3xl rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-3"
            role="alert"
          >
            <p className="text-sm font-semibold text-amber-100">
              We couldn't load the design from your link.
            </p>
            <p className="mt-1 text-xs text-amber-100/80">
              You're seeing your saved draft instead. Try loading the linked design again, or
              keep working on this draft.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRetryMapHydration}
                className="rounded-full border border-amber-200/60 bg-amber-300/20 px-3 py-1.5 text-[11px] font-semibold text-amber-50 transition hover:bg-amber-300/30"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={handleContinueWithDraft}
                className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:border-white/40 hover:bg-white/10"
              >
                Continue with this draft
              </button>
            </div>
          </div>
        ) : null}
        {/* S4 A1 (gate fix, Codex P2 on #589): the autosave failure
            warning must reach mobile visitors too — both contextual
            save-copy sites live in the desktop branch below, and
            MobileCreate receives no save status, so on mobile a
            failed write updated the status invisibly. Rendered here,
            beside the map-load warning and outside the
            desktop/mobile conditional; desktop keeps its contextual
            copy, so the banner is mobile-only. */}
        {draftSaveStatus.state === "failed" && !isDesktop ? (
          <div
            className="mx-auto mb-4 w-full max-w-3xl rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-3"
            role="alert"
          >
            <p className="text-sm font-semibold text-amber-100">
              {draftSaveFailureText(draftSaveStatus)}
            </p>
          </div>
        ) : null}
        {/* Conditional rendering with key to force React to replace tree */}
        {!editorReady ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-sm text-neutral-300 shadow-sm shadow-black/30">
            Loading editor…
          </div>
        ) : isDesktop ? (
          <div key="desktop" data-component="desktop">
            <div className="space-y-4 text-[13px] font-[var(--font-montserrat)] text-neutral-100 lg:h-full">
              {/* Header section - above the grid */}
              {showSetupPanels && (
                <div ref={inputsRef} className="space-y-3">
                  <div className="space-y-2">
                    {!revealed ? (
                      <>
                        <p className="text-xs font-semibold tracking-[0.25em] text-[#d7b56c] uppercase">
                          Create your star map
                        </p>
                        <h2 className="text-3xl font-[var(--font-playfair)] font-semibold tracking-tight text-white sm:text-4xl">
                          Start with the moment, then preview
                        </h2>
                        <p className="text-base text-neutral-200 sm:text-lg">
                          Add the date, location, and words that matter, then generate a free preview before
                          opening any extra controls.
                        </p>
                        <div className="flex flex-wrap gap-2 text-[11px] font-semibold tracking-[0.14em] text-neutral-300 uppercase">
                          {setupSteps.map((step, index) => (
                            <span
                              key={step.label}
                              className={`rounded-full border px-3 py-1 ${
                                step.done
                                  ? "border-emerald-300/70 bg-emerald-300/20 text-emerald-100"
                                  : "border-white/12 bg-white/8"
                              }`}
                            >
                              {step.done ? "Done" : `${index + 1}.`} {step.label}
                              {step.optional && !step.done ? " (optional)" : ""}
                            </span>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={applySampleMoment}
                            className="text-midnight rounded-full border border-amber-200 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 px-4 py-2 text-xs font-semibold shadow-sm transition hover:-translate-y-[1px] hover:shadow-md"
                          >
                            Try a sample moment
                          </button>
                          <button
                            type="button"
                            onClick={handleStartPreset}
                            className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-[1px] hover:border-white/30 hover:bg-white/10"
                          >
                            Browse occasion presets
                          </button>
                          <button
                            type="button"
                            onClick={handleStartScratch}
                            className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-[1px] hover:border-white/30 hover:bg-white/10"
                          >
                            Start empty
                          </button>
                        </div>
                        <p className="text-xs text-neutral-300">
                          Advanced controls stay tucked away until you want them.
                        </p>
                        {draftSaveStatus.state === "failed" ? (
                          <p className="text-[11px] font-semibold text-amber-300">
                            {draftSaveFailureText(draftSaveStatus)}
                          </p>
                        ) : (
                          <p className="text-[11px] text-neutral-400">
                            {draftSaveStatus.state === "saved"
                              ? `Draft autosaved on this device at ${draftSaveStatus.savedAtLabel}.`
                              : "Draft autosaves on this device."}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                        <div>
                          <p className="text-[10px] font-semibold tracking-[0.22em] text-amber-200/80 uppercase">
                            Editing mode
                          </p>
                          <p className="text-sm font-semibold text-white">Refine your map</p>
                          {draftSaveStatus.state === "failed" ? (
                            <p className="text-[10px] font-semibold text-amber-300">
                              {draftSaveFailureText(draftSaveStatus)}
                            </p>
                          ) : draftSaveStatus.state === "saved" ? (
                            <p className="text-[10px] text-neutral-400">
                              Saved {draftSaveStatus.savedAtLabel}
                            </p>
                          ) : (
                            <p className="text-[10px] text-neutral-500">Draft autosaves on this device</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {isQuick && allowAdvancedInQuick ? (
                            <button
                              type="button"
                              onClick={handleLessOptions}
                              className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:border-white/40 hover:bg-white/15"
                            >
                              Back to preview
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={handleStartScratch}
                            className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:border-white/40 hover:bg-white/15"
                          >
                            Start over
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    ref={presetRailRef}
                    className="hidden rounded-2xl border border-[#d7b56c]/15 bg-[#0b1024]/85 p-3 shadow-lg ring-1 ring-white/5 backdrop-blur-sm lg:block"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-xs font-semibold text-neutral-300">Occasion presets (optional)</p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowOccasionPresets((prev) => !prev)}
                          className="rounded-full border border-white/15 bg-white/8 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-neutral-200 uppercase transition hover:border-white/25 hover:bg-white/12"
                        >
                          {showOccasionPresets ? "Hide presets" : "Show presets"}
                        </button>
                        {customOccasion && (
                          <span className="rounded-full border border-white/10 bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-neutral-200 uppercase">
                            Custom
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2">
                      {showOccasionPresets ? (
                        <div className="flex flex-wrap gap-1.5">
                          {occasionPresets.map((preset) => {
                            const occasionStyles = {
                              wedding:
                                "border-pink-300/40 bg-gradient-to-br from-pink-100/15 to-rose-100/15 text-pink-100 hover:border-pink-300/60 hover:bg-pink-100/20",
                              anniversary:
                                "border-amber-300/40 bg-gradient-to-br from-amber-100/15 to-orange-100/15 text-amber-100 hover:border-amber-300/60 hover:bg-amber-100/20",
                              birthday:
                                "border-cyan-300/40 bg-gradient-to-br from-cyan-100/15 to-blue-100/15 text-cyan-100 hover:border-cyan-300/60 hover:bg-cyan-100/20",
                              birth:
                                "border-green-300/40 bg-gradient-to-br from-green-100/15 to-emerald-100/15 text-green-100 hover:border-green-300/60 hover:bg-green-100/20",
                              memorial:
                                "border-purple-300/40 bg-gradient-to-br from-purple-100/15 to-violet-100/15 text-purple-100 hover:border-purple-300/60 hover:bg-purple-100/20",
                              graduation:
                                "border-yellow-300/40 bg-gradient-to-br from-yellow-100/15 to-amber-100/15 text-yellow-100 hover:border-yellow-300/60 hover:bg-yellow-100/20",
                            };

                            const occasionEmojis = {
                              wedding: "💍",
                              anniversary: "❤️",
                              birthday: "🎉",
                              birth: "👶",
                              memorial: "🕊️",
                              graduation: "🎓",
                            };

                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => applyPreset(preset.id)}
                                className={`rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm transition-all duration-200 hover:-translate-y-[1px] hover:shadow-md active:scale-95 ${
                                  occasionStyles[preset.id as keyof typeof occasionStyles]
                                } ${selectedOccasion === preset.id ? "btn-selection-pulse btn-selected-glow ring-2 ring-amber-300/70" : ""}`}
                              >
                                {occasionEmojis[preset.id as keyof typeof occasionEmojis]} {preset.label}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-neutral-300">
                          Keep this hidden if you already know the exact date and place.
                        </p>
                      )}
                      {showEditor && (
                        <div className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-2">
                          <div className="mb-1 flex items-center justify-between">
                            <p className="text-[10px] font-semibold tracking-[0.18em] text-neutral-200 uppercase">
                              Render mode
                            </p>
                            <p className="text-[10px] text-neutral-300">Tune the map mood</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {[
                              { id: "classic", label: "Classic", premium: false },
                              { id: "cinematic", label: "Enhanced", premium: true },
                              { id: "blueprint", label: "Blueprint", premium: false },
                              { id: "luxe", label: "Luxe", premium: true },
                            ].map((mode) => (
                              <button
                                key={mode.id}
                                type="button"
                                onClick={() => {
                                  if (!paid && mode.premium) {
                                    setPaywallIntent("digital");
                                    setPaywallOpen(true);
                                    trackPaywallOpenedEvent("digital", "premium_render_mode");
                                  }
                                  const targetLevel =
                                    mode.id === "cinematic"
                                      ? Math.max(intensityDisplay, 60)
                                      : intensityDisplay;
                                  setRenderMode(mode.id as RenderModeId);
                                  setIntensity(targetLevel);
                                  setIntensityDisplay(targetLevel);
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-[1px] hover:shadow active:scale-95 ${
                                  renderMode === mode.id
                                    ? "!text-midnight btn-selection-pulse btn-selected-glow border-amber-400 bg-amber-200"
                                    : "border-white/20 bg-white/10 text-white"
                                }`}
                                title={
                                  mode.premium && !paid
                                    ? "Unlock to export Enhanced. Preview stays free."
                                    : mode.label
                                }
                              >
                                {mode.premium && "🔒"} {mode.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    {showOccasionPresets && presetHint && (
                      <p className="mt-2 text-xs text-amber-100/80">{presetHint}</p>
                    )}

                    {showEditor && (
                      <div className="mt-2 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 shadow-inner shadow-black/30 backdrop-blur-sm">
                        <label className="flex items-center justify-between text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                          <span>Intensity</span>
                          <span className="text-[10px] font-semibold text-amber-200/70">
                            {intensityDisplay}%
                          </span>
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={intensityDisplay}
                          onChange={(e) => {
                            let next = Number(e.target.value);
                            if (!paid && next > 60) {
                              next = 60;
                              setPaywallIntent("digital");
                              setPaywallOpen(true);
                            }
                            setIntensityDisplay(next);
                          }}
                          aria-label="Star intensity"
                          aria-valuetext={`Intensity: ${intensityDisplay}%`}
                          className="mt-1 w-full accent-amber-400"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Main grid - Pro Presets + Form on left, Preview on right */}
              <div
                className={`grid gap-3 lg:gap-4 ${
                  showSetupPanels ? "lg:grid-cols-[3fr_2fr] lg:items-start" : "lg:grid-cols-1"
                }`}
              >
                {showSetupPanels && (
                  <div className="w-full">
                    <div className="space-y-2">
                      {/* Date & Location - FIRST (required input) */}
                      <section
                        ref={dateLocationRef}
                        className="hidden rounded-xl border border-white/15 bg-white/5 p-2.5 shadow-sm shadow-black/30 backdrop-blur-sm lg:block"
                      >
                        <button
                          type="button"
                          onClick={() => toggleCard("dateLocation")}
                          aria-expanded={!collapsedCards.dateLocation}
                          className="mb-1.5 flex w-full items-center justify-between text-left"
                        >
                          <h3 className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                            Date & Location
                          </h3>
                          <span className="text-[11px] font-semibold text-amber-100">
                            {collapsedCards.dateLocation ? "Show" : "Hide"}
                          </span>
                        </button>
                        {!collapsedCards.dateLocation && (
                          <div className="grid gap-2 md:grid-cols-2">
                            <LocationSearch onLocationChange={handleLocationChange} />
                            <DateTimeControls
                              dateTime={dateTime}
                              onChange={handleDateTimeChange}
                              timezone={location.timezone}
                            />
                          </div>
                        )}
                      </section>

                      {/* Pro Presets - SECOND (optional styling) */}
                      <section className="hidden rounded-xl border border-white/15 bg-white/5 p-2.5 shadow-sm shadow-black/30 backdrop-blur-sm lg:block">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                            Pro Presets
                          </h3>
                          <button
                            type="button"
                            onClick={() => setShowProPresets((prev) => !prev)}
                            className="text-[11px] font-semibold text-amber-100 transition hover:text-amber-50"
                          >
                            {showProPresets ? "Hide" : "Show"}
                          </button>
                        </div>
                        {showProPresets ? (
                          <div className="mt-2">
                            <ProPresetsPanel selectedOccasion={selectedOccasion} onSelect={applyProPreset} />
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-neutral-300">
                            Open this only when you want a curated style shortcut.
                          </p>
                        )}
                      </section>
                    </div>

                    {/* Your Message + Editor sections */}
                    <div className="mt-2 space-y-2">
                      {showGuidedForm && (
                        <div className="space-y-2">
                          <section className="rounded-xl border border-white/15 bg-white/5 p-2.5 shadow-sm shadow-black/30 backdrop-blur-sm">
                            <div className="mb-2 flex items-center gap-2">
                              <span className="text-amber-300">✎</span>
                              <h3 className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                                Your Message
                              </h3>
                            </div>
                            <div className="space-y-3">
                              <p className="text-[11px] text-neutral-400">Up to 240 characters per line.</p>
                              {visibleTextBoxes.map((box) => (
                                <div key={box.id} className="space-y-2">
                                  <label
                                    htmlFor={`message-text-${box.id}`}
                                    className="text-sm font-medium text-white"
                                  >
                                    {box.label}
                                  </label>
                                  <input
                                    id={`message-text-${box.id}`}
                                    type="text"
                                    maxLength={TEXT_BOX_MAX_TEXT_LENGTH}
                                    value={box.text}
                                    onChange={(e) => handleTextBoxTextChange(box.id, e.target.value)}
                                    className="h-10 w-full rounded-md border border-white/15 bg-white/10 px-3 py-2 text-sm text-white shadow-inner shadow-black/20 transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-200/40"
                                    placeholder={`Enter ${box.label.toLowerCase()}...`}
                                  />
                                  {textOverflowBoxIds.has(box.id) && <TextFitOverflowWarning />}
                                </div>
                              ))}
                            </div>
                          </section>
                          {!revealed && (
                            <button
                              type="button"
                              onClick={handleRevealButtonPress}
                              disabled={isRevealing}
                              aria-label={
                                isRevealing
                                  ? "Revealing your sky"
                                  : canReveal
                                    ? "Generate preview"
                                    : previewUnlockButtonLabel
                              }
                              className={`text-midnight inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-lg shadow-amber-200 transition hover:-translate-y-[1px] hover:shadow-xl focus:ring-2 focus:ring-amber-300 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none ${
                                canReveal && !isRevealing
                                  ? "bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400"
                                  : "bg-neutral-400/60 text-neutral-700 shadow-none"
                              }`}
                            >
                              {isRevealing
                                ? "Revealing your sky..."
                                : canReveal
                                  ? "Generate preview"
                                  : previewUnlockButtonLabel}
                            </button>
                          )}
                          {!revealed && (
                            <div className="space-y-1 text-xs text-neutral-400">
                              <p>
                                {isRevealing
                                  ? "Aligning constellations for your selected moment..."
                                  : canReveal
                                    ? previewReadyMessage
                                    : previewLockedMessage}
                              </p>
                              <p className="text-[11px] text-neutral-500">
                                {canReveal
                                  ? "Free preview, HD optional."
                                  : "Free preview, HD optional after you add date + place."}
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {showEditor && (
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-start">
                            <button
                              type="button"
                              onClick={() =>
                                setCardState(
                                  allCardsCollapsed
                                    ? {
                                        dateLocation: false,
                                        textStyling: false,
                                        style: false,
                                        shape: false,
                                        frame: false,
                                        advanced: false,
                                      }
                                    : {
                                        dateLocation: true,
                                        textStyling: true,
                                        style: true,
                                        shape: true,
                                        frame: true,
                                        advanced: true,
                                      }
                                )
                              }
                              className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-amber-300/60"
                            >
                              {allCardsCollapsed ? "Expand all" : "Collapse all"}
                            </button>
                          </div>

                          <div className="flex w-full flex-col gap-2">
                            <div
                              className={`flex flex-col gap-2 ${
                                collapsedCards.textStyling ? "" : "lg:flex-row"
                              }`}
                            >
                              <div
                                className={`flex flex-col gap-2 ${
                                  collapsedCards.textStyling ? "" : "lg:w-1/2"
                                }`}
                              >
                                <section className="rounded-xl border border-white/15 bg-white/5 p-2.5 shadow-inner shadow-black/20 backdrop-blur-sm">
                                  <button
                                    type="button"
                                    onClick={() => toggleCard("textStyling")}
                                    aria-expanded={!collapsedCards.textStyling}
                                    className="flex w-full items-center justify-between text-left"
                                  >
                                    <h3 className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                                      Text Styling
                                    </h3>
                                    <span className="text-[11px] font-semibold text-amber-100">
                                      {collapsedCards.textStyling ? "Show" : "Hide"}
                                    </span>
                                  </button>
                                  {!collapsedCards.textStyling && (
                                    <div className="mt-2 space-y-3">
                                      {textBoxes.map((box) => {
                                        const isCollapsed = collapsedTextBoxes[box.id] ?? false;

                                        return (
                                          <div
                                            key={box.id}
                                            className="space-y-2 rounded-lg border border-white/15 bg-white/5 p-3 backdrop-blur-sm"
                                          >
                                            <div className="flex items-center justify-between">
                                              <span className="text-xs font-semibold text-white">
                                                {box.label}
                                              </span>
                                              <div className="flex items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setCollapsedTextBoxes((prev) => ({
                                                      ...prev,
                                                      [box.id]: !isCollapsed,
                                                    }))
                                                  }
                                                  aria-expanded={!isCollapsed}
                                                  aria-controls={`text-style-${box.id}`}
                                                  className="text-[10px] font-semibold text-amber-200/70 hover:text-amber-200"
                                                >
                                                  {isCollapsed ? "Show" : "Hide"}
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => removeTextBox(box.id)}
                                                  aria-label={`Remove ${box.label} text box`}
                                                  className="text-[10px] text-rose-300 hover:text-rose-200"
                                                >
                                                  Remove
                                                </button>
                                              </div>
                                            </div>
                                            {textOverflowBoxIds.has(box.id) && <TextFitOverflowWarning />}
                                            {!isCollapsed && (
                                              <div id={`text-style-${box.id}`} className="space-y-2">
                                                <ApplyTextRowStyle sourceId={box.id} />
                                                <input
                                                  id={`style-text-${box.id}`}
                                                  type="text"
                                                  maxLength={TEXT_BOX_MAX_TEXT_LENGTH}
                                                  value={box.text}
                                                  onChange={(e) =>
                                                    handleTextBoxTextChange(box.id, e.target.value)
                                                  }
                                                  aria-label={box.label}
                                                  className="w-full rounded-md border border-white/15 bg-white/10 px-3 py-2 text-xs text-white shadow-inner shadow-black/20 transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-200/40"
                                                  placeholder={`Enter ${box.label.toLowerCase()}...`}
                                                />
                                                <div className="grid grid-cols-2 gap-2">
                                                  <div className="space-y-1">
                                                    <label htmlFor={`font-select-${box.id}`} className="text-[10px] text-neutral-300">
                                                      Font
                                                    </label>
                                                    <select
                                                      id={`font-select-${box.id}`}
                                                      value={box.fontFamily}
                                                      onChange={(e) => {
                                                        const next = e.target.value as TextBox["fontFamily"];
                                                        updateTextBox(box.id, { fontFamily: next });
                                                      }}
                                                      className="w-full rounded-md border border-white/15 bg-white/10 px-2 py-1.5 text-xs text-white"
                                                      style={{ color: "white" }}
                                                    >
                                                      {fontOptions.map((opt) => (
                                                        <option
                                                          key={opt.id}
                                                          value={opt.id}
                                                          style={{ color: "#111827" }}
                                                        >
                                                          {opt.label}
                                                        </option>
                                                      ))}
                                                    </select>
                                                  </div>
                                                  <div className="space-y-1">
                                                    <label htmlFor={`size-input-${box.id}`} className="text-[10px] text-neutral-300">
                                                      Size
                                                    </label>
                                                    <TextBoxSizeInput
                                                      id={`size-input-${box.id}`}
                                                      label={box.label}
                                                      value={box.size}
                                                      onCommit={(size) => updateTextBox(box.id, { size })}
                                                      className="w-full rounded-md border border-white/15 bg-white/10 px-2 py-1.5 text-xs text-white"
                                                    />
                                                    <input
                                                      type="range"
                                                      min={10}
                                                      max={64}
                                                      step={1}
                                                      value={box.size}
                                                      aria-label={`${box.label} size slider`}
                                                      onChange={(e) =>
                                                        updateTextBox(box.id, {
                                                          size: Number(e.target.value),
                                                        })
                                                      }
                                                      className="w-full accent-amber-400"
                                                    />
                                                  </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2">
                                                  <div className="space-y-1">
                                                    <label htmlFor={`color-input-${box.id}`} className="text-[10px] text-neutral-300">
                                                      Color
                                                    </label>
                                                    <input
                                                      id={`color-input-${box.id}`}
                                                      type="color"
                                                      value={box.color}
                                                      onChange={(e) =>
                                                        updateTextBox(box.id, { color: e.target.value })
                                                      }
                                                      className="h-8 w-full cursor-pointer rounded-md border border-white/15 bg-white/10"
                                                    />
                                                  </div>
                                                  <div className="space-y-1">
                                                    <label htmlFor={`align-select-${box.id}`} className="text-[10px] text-neutral-300">
                                                      Align
                                                    </label>
                                                    <select
                                                      id={`align-select-${box.id}`}
                                                      value={box.align}
                                                      onChange={(e) =>
                                                        updateTextBox(box.id, {
                                                          align: e.target.value as TextBox["align"],
                                                        })
                                                      }
                                                      className="w-full rounded-md border border-white/15 bg-white/10 px-2 py-1.5 text-xs text-white"
                                                      style={{ color: "white" }}
                                                    >
                                                      <option value="left" style={{ color: "#111827" }}>
                                                        Left
                                                      </option>
                                                      <option value="center" style={{ color: "#111827" }}>
                                                        Center
                                                      </option>
                                                      <option value="right" style={{ color: "#111827" }}>
                                                        Right
                                                      </option>
                                                    </select>
                                                  </div>
                                                </div>
                                                <div className="space-y-1">
                                                  <label className="text-[10px] text-neutral-300">
                                                    Weight
                                                  </label>
                                                  <div className="grid grid-cols-4 gap-1">
                                                    {(
                                                      [
                                                        { value: 400, label: "Regular" },
                                                        { value: 500, label: "Medium" },
                                                        { value: 600, label: "Semi-bold" },
                                                        { value: 700, label: "Bold" },
                                                      ] as const
                                                    ).map((option) => {
                                                      const effectiveWeight = box.fontWeight ?? 600;
                                                      return (
                                                        <button
                                                          key={option.value}
                                                          type="button"
                                                          onClick={() =>
                                                            updateTextBox(box.id, {
                                                              fontWeight: option.value,
                                                            })
                                                          }
                                                          aria-pressed={effectiveWeight === option.value}
                                                          className={`rounded-md border px-1 py-1.5 text-[10px] font-semibold transition ${
                                                            effectiveWeight === option.value
                                                              ? "!text-midnight border-amber-300 bg-amber-100"
                                                              : "border-white/15 bg-white/10 text-white"
                                                          }`}
                                                        >
                                                          {option.label}
                                                        </button>
                                                      );
                                                    })}
                                                  </div>
                                                </div>
                                                <div className="flex gap-2">
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      updateTextBox(box.id, { textShadow: !box.textShadow })
                                                    }
                                                    aria-pressed={Boolean(box.textShadow)}
                                                    aria-label={`${box.label} shadow`}
                                                    className={`flex-1 rounded-md border px-3 py-1.5 text-[10px] font-semibold transition ${
                                                      box.textShadow
                                                        ? "!text-midnight border-amber-300 bg-amber-100"
                                                        : "border-white/15 bg-white/10 text-white"
                                                    }`}
                                                  >
                                                    Shadow
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      updateTextBox(box.id, { textGlow: !box.textGlow })
                                                    }
                                                    aria-pressed={Boolean(box.textGlow)}
                                                    aria-label={`${box.label} glow`}
                                                    className={`flex-1 rounded-md border px-3 py-1.5 text-[10px] font-semibold transition ${
                                                      box.textGlow
                                                        ? "!text-midnight border-amber-300 bg-amber-100"
                                                        : "border-white/15 bg-white/10 text-white"
                                                    }`}
                                                  >
                                                    Glow
                                                  </button>
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                      <button
                                        type="button"
                                        onClick={addTextBox}
                                        className="w-full rounded-md border border-dashed border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
                                      >
                                        + Add Text Line
                                      </button>
                                      {autoCaption && (
                                        <button
                                          type="button"
                                          onClick={handleAddCaption}
                                          className="w-full rounded-md border border-dashed border-white/20 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
                                        >
                                          + Add Caption
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </section>
                              </div>
                              <div
                                className={`flex flex-col gap-2 ${
                                  collapsedCards.textStyling ? "" : "lg:w-1/2"
                                }`}
                              >
                                <section className="rounded-xl border border-white/15 bg-white/5 p-2.5 shadow-inner shadow-black/20 backdrop-blur-sm">
                                  <button
                                    type="button"
                                    onClick={() => toggleCard("style")}
                                    aria-expanded={!collapsedCards.style}
                                    className="flex w-full items-center justify-between text-left"
                                  >
                                    <h3 className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                                      Style
                                    </h3>
                                    <span className="text-[11px] font-semibold text-amber-100">
                                      {collapsedCards.style ? "Show" : "Hide"}
                                    </span>
                                  </button>
                                  {!collapsedCards.style && (
                                    <div className="mt-2 space-y-3">
                                      <div className="space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <p
                                            id="map-look-tier-label"
                                            className="text-[10px] font-semibold tracking-[0.14em] text-neutral-300 uppercase"
                                          >
                                            Map look
                                          </p>
                                          {resolveMapLookTier(renderOptions, selectedStyle) !== "custom" && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const tier = resolveMapLookTier(renderOptions, selectedStyle);
                                                setTextBoxes(
                                                  applyTierTypographyProtected(tier, selectedStyle, textBoxes)
                                                );
                                              }}
                                              className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[9px] font-semibold text-amber-100/90 transition hover:border-amber-300/40 hover:bg-white/10"
                                            >
                                              Reset typography
                                            </button>
                                          )}
                                        </div>
                                        <div
                                          role="radiogroup"
                                          aria-labelledby="map-look-tier-label"
                                          className="grid grid-cols-3 gap-1.5"
                                        >
                                          {mapLookTiers.map((tier) => {
                                            const activeTier = resolveMapLookTier(
                                              renderOptions,
                                              selectedStyle
                                            );
                                            return (
                                              <button
                                                key={tier.id}
                                                type="button"
                                                role="radio"
                                                aria-checked={activeTier === tier.id}
                                                aria-label={`${tier.label}: ${tier.description}`}
                                                onClick={() => {
                                                  const tierOptions = applyMapLookTier(
                                                    tier.id,
                                                    selectedStyle
                                                  );
                                                  setRenderOptions(tierOptions);
                                                  setTextBoxes(
                                                    applyTierTypographyProtected(tier.id, selectedStyle, textBoxes)
                                                  );
                                                }}
                                                onKeyDown={(event) => {
                                                  const tierIndex = mapLookTiers.findIndex(
                                                    (item) => item.id === tier.id
                                                  );
                                                  if (tierIndex < 0) return;
                                                  let nextIndex: number | null = null;
                                                  if (
                                                    event.key === "ArrowRight" ||
                                                    event.key === "ArrowDown"
                                                  ) {
                                                    nextIndex = (tierIndex + 1) % mapLookTiers.length;
                                                  } else if (
                                                    event.key === "ArrowLeft" ||
                                                    event.key === "ArrowUp"
                                                  ) {
                                                    nextIndex =
                                                      (tierIndex - 1 + mapLookTiers.length) %
                                                      mapLookTiers.length;
                                                  }
                                                  if (nextIndex === null) return;
                                                  event.preventDefault();
                                                  const nextTier = mapLookTiers[nextIndex];
                                                  if (!nextTier) return;
                                                  const tierOptions = applyMapLookTier(
                                                    nextTier.id,
                                                    selectedStyle
                                                  );
                                                  setRenderOptions(tierOptions);
                                                  setTextBoxes(
                                                    applyTierTypographyProtected(nextTier.id, selectedStyle, textBoxes)
                                                  );
                                                }}
                                                className={`min-h-[3.25rem] rounded-md border px-2 py-2 text-left transition ${
                                                  activeTier === tier.id
                                                    ? "!text-midnight border-amber-300 bg-amber-100"
                                                    : "border-white/15 bg-white/10 text-white hover:border-amber-400/40"
                                                }`}
                                              >
                                                <div className="text-[11px] font-semibold">{tier.label}</div>
                                                <div className="mt-0.5 text-[9px] leading-snug opacity-80">
                                                  {tier.description}
                                                </div>
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                      <div className="grid grid-cols-1 gap-2">
                                        {styles.map((style) => {
                                          const styleClasses = {
                                            evergreenAtlas:
                                              selectedStyle === style.id
                                                ? "border-[#C8D8BB] bg-[#071B17] text-[#E8F0DF]"
                                                : "border-[#C8D8BB]/40 bg-[#071B17] text-[#C8D8BB]",
                                            navyGold:
                                              selectedStyle === style.id
                                                ? "border-amber-400 bg-gradient-to-br from-[#0d1b2a] to-[#1b2838] text-amber-300 shadow-amber-500/20"
                                                : "border-amber-500/30 bg-gradient-to-br from-[#0d1b2a]/80 to-[#1b2838]/80 text-amber-200/80 hover:border-amber-400/50",
                                            vintageEngraving:
                                              selectedStyle === style.id
                                                ? "border-amber-300 bg-gradient-to-br from-[#2d2d2d] to-[#1a1a1a] text-amber-100 shadow-amber-500/20"
                                                : "border-neutral-400/30 bg-gradient-to-br from-[#2d2d2d]/80 to-[#1a1a1a]/80 text-neutral-200/80 hover:border-neutral-300/50",
                                            parchmentScroll:
                                              selectedStyle === style.id
                                                ? "border-amber-400 bg-gradient-to-br from-[#f5f0e6] to-[#e8dcc8] text-amber-900 shadow-amber-500/20"
                                                : "border-amber-500/30 bg-gradient-to-br from-[#f5f0e6]/90 to-[#e8dcc8]/90 text-amber-800/80 hover:border-amber-400/50",
                                            midnightMinimal:
                                              selectedStyle === style.id
                                                ? "border-blue-400 bg-gradient-to-br from-[#0a0a0a] to-[#1a1a2e] text-blue-300 shadow-blue-500/20"
                                                : "border-blue-500/30 bg-gradient-to-br from-[#0a0a0a]/80 to-[#1a1a2e]/80 text-blue-200/80 hover:border-blue-400/50",
                                          };

                                          return (
                                            <button
                                              key={style.id}
                                              type="button"
                                              onClick={() => {
                                                setStyle(style.id);
                                                const tier: MapLookTier =
                                                  renderOptions.mapLookTier ??
                                                  resolveMapLookTier(renderOptions, selectedStyle);
                                                const tierOptions =
                                                  tier === "custom" ? {} : applyMapLookTier(tier, style.id);
                                                const defaults = applyStyleDefaults(style.id, textBoxes);
                                                const mergedOptions = {
                                                  ...defaults.renderOptions,
                                                  ...tierOptions,
                                                  mapLookTier: tier,
                                                };
                                                if (Object.keys(mergedOptions).length) {
                                                  setRenderOptions(mergedOptions);
                                                }
                                                const nextText =
                                                  tier === "custom"
                                                    ? defaults.textBoxes
                                                    : applyTierTypographyProtected(tier, style.id, defaults.textBoxes);
                                                if (nextText !== textBoxes) {
                                                  setTextBoxes(nextText);
                                                }
                                              }}
                                              className={`flex h-full flex-col justify-center rounded-lg border px-3 py-2 text-left shadow-sm transition-all duration-200 hover:-translate-y-[1px] hover:shadow-md active:scale-[0.98] ${
                                                styleClasses[style.id as keyof typeof styleClasses]
                                              } ${selectedStyle === style.id ? "btn-selection-pulse" : ""}`}
                                            >
                                              <div className="text-sm font-semibold">{style.name}</div>
                                              <div className="mt-1 text-xs opacity-80">{style.note}</div>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </section>
                                <section className="rounded-xl border border-white/15 bg-white/5 p-2.5 shadow-inner shadow-black/20 backdrop-blur-sm">
                                  <button
                                    type="button"
                                    onClick={() => toggleCard("shape")}
                                    aria-expanded={!collapsedCards.shape}
                                    className="flex w-full items-center justify-between text-left"
                                  >
                                    <h3 className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                                      Shape
                                    </h3>
                                    <span className="text-[11px] font-semibold text-amber-100">
                                      {collapsedCards.shape ? "Show" : "Hide"}
                                    </span>
                                  </button>
                                  {!collapsedCards.shape && (
                                    <>
                                      <div className="mt-2 grid grid-cols-4 gap-2">
                                        {shapes.map((shapeOption) => {
                                          const isPremium =
                                            shapeOption.id !== "rectangle" && shapeOption.id !== "circle";
                                          const isSelected = shape === shapeOption.id;

                                          return (
                                            <button
                                              key={shapeOption.id}
                                              type="button"
                                              onClick={() => {
                                                if (isPremium && !paid) {
                                                  // Allow preview, but note that HD export requires payment
                                                  setShape(shapeOption.id);
                                                } else {
                                                  setShape(shapeOption.id);
                                                }
                                              }}
                                              className={`flex flex-col items-center justify-center rounded-lg border px-2 py-3 text-xs font-semibold transition hover:-translate-y-[1px] hover:shadow-md ${
                                                isSelected
                                                  ? // Solid gold fill: midnight text on the old
                                                    // amber-500/20-over-navy composite measured
                                                    // ~1.55:1 (fleet U13); solid amber-400 with
                                                    // midnight text is ~11:1 and matches the
                                                    // design system's gold-fill/ink-text pair.
                                                    "!text-midnight border-amber-400 bg-amber-400 shadow-amber-500/20"
                                                  : "border-white/15 bg-white/5 text-white hover:border-amber-400/50"
                                              }`}
                                            >
                                              <ShapeIcon shape={shapeOption.id} className="mb-1" />
                                              <span className="text-[10px]">{shapeOption.label}</span>
                                              {isPremium && (
                                                <span
                                                  className={`mt-0.5 text-[9px] ${
                                                    isSelected ? "text-midnight/70" : "text-amber-400"
                                                  }`}
                                                >
                                                  HD only
                                                </span>
                                              )}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      {shape !== "rectangle" && (
                                        <div className="mt-2 space-y-1">
                                          <label
                                            htmlFor="shape-background-color"
                                            className="text-[10px] text-neutral-300"
                                          >
                                            Background Color
                                          </label>
                                          <input
                                            id="shape-background-color"
                                            type="color"
                                            value={renderOptions.backgroundColor || "#0b1a30"}
                                            onChange={(e) =>
                                              setRenderOptions({ backgroundColor: e.target.value })
                                            }
                                            className="h-8 w-full cursor-pointer rounded-md border border-white/15 bg-white/10"
                                          />
                                        </div>
                                      )}
                                    </>
                                  )}
                                </section>

                                <section className="rounded-xl border border-white/15 bg-white/5 p-2.5 shadow-inner shadow-black/20 backdrop-blur-sm">
                                  <button
                                    type="button"
                                    onClick={() => toggleCard("frame")}
                                    aria-expanded={!collapsedCards.frame}
                                    className="flex w-full items-center justify-between text-left"
                                  >
                                    <h3 className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                                      Frame
                                    </h3>
                                    <span className="text-[11px] font-semibold text-amber-100">
                                      {collapsedCards.frame ? "Show" : "Hide"}
                                    </span>
                                  </button>
                                  {!collapsedCards.frame && (
                                    <>
                                      <div className="mt-2 grid grid-cols-2 gap-2">
                                        {ASPECT_OPTIONS.map((ratio) => {
                                          const isSelected = aspectRatio === ratio.id;

                                          return (
                                            <button
                                              key={ratio.id}
                                              type="button"
                                              onClick={() => setAspectRatio(ratio.id)}
                                              className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-xs font-semibold transition hover:-translate-y-[1px] hover:shadow-md ${
                                                isSelected
                                                  ? "!text-midnight border-amber-400 bg-amber-400 shadow-amber-500/20"
                                                  : "border-white/15 bg-white/5 text-white hover:border-amber-400/50"
                                              }`}
                                            >
                                              <span className="text-[10px]">{ratio.label}</span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <PrintAspectMismatchNotice aspectRatio={aspectRatio} className="mt-2" />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRenderOptions({ frameEnabled: !renderOptions.frameEnabled })
                                        }
                                        className={`mt-2 w-full rounded-md border px-3 py-2 text-xs font-semibold transition ${
                                          renderOptions.frameEnabled
                                            ? "!text-midnight border-amber-300 bg-amber-100"
                                            : "border-white/15 bg-white/10 text-white"
                                        }`}
                                      >
                                        {renderOptions.frameEnabled ? "Frame Border On" : "Frame Border Off"}
                                      </button>
                                      {renderOptions.frameEnabled && (
                                        <div className="mt-2 grid grid-cols-3 gap-2">
                                          {FRAME_STYLE_OPTIONS.map((option) => {
                                            const isSelected =
                                              resolveFrameStyle(renderOptions.frameStyle) === option.id;

                                            return (
                                              <button
                                                key={option.id}
                                                type="button"
                                                onClick={() => setRenderOptions({ frameStyle: option.id })}
                                                className={`flex items-center justify-center rounded-lg border px-2 py-2 text-xs font-semibold transition hover:-translate-y-[1px] hover:shadow-md ${
                                                  isSelected
                                                    ? "!text-midnight border-amber-400 bg-amber-400 shadow-amber-500/20"
                                                    : "border-white/15 bg-white/5 text-white hover:border-amber-400/50"
                                                }`}
                                              >
                                                {option.label}
                                              </button>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </>
                                  )}
                                </section>
                              </div>
                            </div>

                            <section className="rounded-xl border border-white/15 bg-white/5 p-2.5 shadow-inner shadow-black/20 backdrop-blur-sm">
                              <button
                                type="button"
                                onClick={() => toggleCard("advanced")}
                                aria-expanded={!collapsedCards.advanced}
                                className="flex w-full items-center justify-between text-left"
                              >
                                <h3 className="text-xs font-semibold tracking-[0.2em] text-amber-200/90 uppercase">
                                  Advanced
                                </h3>
                                <span className="rounded-full border border-amber-200/35 bg-amber-100/10 px-2 py-0.5 text-[10px] font-semibold text-amber-100">
                                  {collapsedCards.advanced ? "Open" : "Hide"}
                                </span>
                              </button>
                              <p className="mt-1 text-[11px] text-neutral-200">
                                Fine-tune realism, line behavior, and premium preview controls.
                              </p>
                              {!collapsedCards.advanced && (
                                <AdvancedPanel
                                  selectedStyle={selectedStyle}
                                  renderOptions={renderOptions}
                                  setRenderOptions={setRenderOptions}
                                  textBoxes={textBoxes}
                                  setTextBoxes={setTextBoxes}
                                  previewFidelity={previewFidelity}
                                  setPreviewFidelity={setPreviewFidelity}
                                  paid={paid}
                                  onPremiumPreview={(feature, level) =>
                                    track("premium_preview_enabled", { feature, level })
                                  }
                                />
                              )}
                            </section>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div
                  ref={previewRef}
                  id="preview"
                  className="order-1 flex w-full flex-col gap-3 pb-4 lg:order-2 lg:pb-0"
                >
                  <section className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-[#0b0f24]/90 p-3 shadow-xl shadow-black/30 backdrop-blur">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-white">Preview</h3>
                      {revealed && (
                        <div className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white uppercase shadow-sm">
                          {styles.find((s) => s.id === selectedStyle)?.name ?? "Style"}
                        </div>
                      )}
                    </div>
                    <div
                      className="relative mx-auto overflow-hidden"
                      style={{
                        width: "100%",
                        maxWidth: "600px",
                        aspectRatio: `${aspectRatioToNumber(aspectRatio)} / 1`,
                        ...(revealed
                          ? {}
                          : {
                              backgroundColor: "#0b0f3b",
                              backgroundImage:
                                "url('/ribbon-overlay.webp'), radial-gradient(circle at 50% 65%, rgba(28, 34, 94, 0.55), rgba(7, 9, 26, 0.98))",
                              backgroundRepeat: "no-repeat, no-repeat",
                              backgroundSize: "100% auto, cover",
                              backgroundPosition: "center 26px, center",
                            }),
                      }}
                    >
                      <div
                        className={`relative flex flex-col rounded-xl ${
                          revealed ? "" : "bg-transparent"
                        } transition-opacity duration-200 ${isUpdating ? "opacity-80" : "opacity-100"}`}
                        style={{ height: "100%" }}
                      >
                        {!revealed && (
                          <div className="absolute inset-0 z-10">
                            <div className="absolute top-[62%] left-1/2 flex w-full max-w-[320px] -translate-x-1/2 flex-col items-center gap-2 px-4 text-center">
                              {canReveal ? (
                                isRevealing ? (
                                  <div className="reveal-loader-card w-full rounded-xl px-4 py-3 text-center">
                                    <div className="reveal-glow reveal-glow-left" aria-hidden="true" />
                                    <div className="reveal-glow reveal-glow-right" aria-hidden="true" />
                                    <div className="mb-2 flex items-center justify-between gap-3 text-[10px] font-semibold tracking-[0.22em] text-amber-100/75 uppercase">
                                      <span>Free preview</span>
                                      <span>{revealProgress}</span>
                                    </div>
                                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-amber-200/60 bg-amber-100/10">
                                      <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-amber-200/70 border-t-transparent" />
                                    </div>
                                    <p className="text-[10px] font-semibold tracking-[0.24em] text-amber-100/80 uppercase">
                                      Revealing your sky
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-amber-50">
                                      {revealStage.title}
                                    </p>
                                    <p className="mt-1 text-[11px] leading-5 text-neutral-200">
                                      {revealStage.description}
                                    </p>
                                    <div className="reveal-star-row mt-3">
                                      <span className="reveal-star-dot" />
                                      <span className="reveal-star-dot" />
                                      <span className="reveal-star-dot" />
                                    </div>
                                    <div className="mt-3 grid grid-cols-3 gap-1.5 text-[9px] font-semibold tracking-[0.22em] text-neutral-300 uppercase">
                                      {REVEAL_STAGES.map((stage, index) => {
                                        const isActive = index === revealStageIndex;
                                        const isComplete = index < revealStageIndex;
                                        return (
                                          <span
                                            key={stage.label}
                                            className={`rounded-full border px-2 py-1 ${
                                              isComplete
                                                ? "border-amber-200/50 bg-amber-200/18 text-amber-50"
                                                : isActive
                                                  ? "border-amber-200/45 bg-white/8 text-amber-100"
                                                  : "border-white/10 bg-white/[0.04] text-neutral-400"
                                            }`}
                                          >
                                            {stage.label}
                                          </span>
                                        );
                                      })}
                                    </div>
                                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                                      <div
                                        className="reveal-progress-fill h-full rounded-full bg-gradient-to-r from-amber-300 via-amber-100 to-amber-300 transition-[width] duration-200"
                                        style={{ width: revealProgress }}
                                      />
                                    </div>
                                    <p className="mt-2 text-[10px] text-neutral-300">
                                      Usually takes about a second. No charge yet — HD and print options come
                                      after this.
                                    </p>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={handleReveal}
                                    aria-label="Generate preview"
                                    className="text-midnight focus:ring-gold inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 px-4 py-2 text-xs font-semibold shadow-lg transition hover:-translate-y-[1px] hover:shadow-xl focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none"
                                  >
                                    Generate preview
                                  </button>
                                )
                              ) : (
                                <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-neutral-200 shadow-sm backdrop-blur">
                                  {previewLockedMessage}
                                </div>
                              )}
                              {canReveal && (
                                <p className="text-[11px] text-neutral-300">
                                  {isRevealing
                                    ? "This usually takes about a second."
                                    : "Free preview, HD optional."}
                                </p>
                              )}
                              {canReveal && printCheckoutEnabled && (
                                <p className="text-[11px] text-amber-100/90">
                                  {requestedMerchFamily
                                    ? `Designing your ${requestedMerchFamily.label.toLowerCase()} — checkout unlocks right after the preview.`
                                    : "Printed and framed options unlock after preview."}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                        {revealed && (
                          <>
                            <PreviewCanvas
                              onRendered={() => {
                                setCanvasReady(true);
                                setIsUpdating(false);
                              }}
                              onTextOverflowChange={setTextOverflowBoxIds}
                            />
                            {(isUpdating || !canvasReady) && (
                              <div className="absolute inset-0 z-10 rounded-xl bg-gradient-to-b from-white/5 to-white/0 transition-opacity duration-300">
                                <div className="absolute top-3 left-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-white uppercase shadow-sm backdrop-blur">
                                  <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                                  Rendering sky…
                                </div>
                                <div
                                  className="pointer-events-none absolute inset-0 animate-pulse bg-[linear-gradient(110deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.08)_50%,rgba(255,255,255,0)_100%)] bg-[length:200%_100%] opacity-60"
                                  style={{ animationDuration: "1.5s" }}
                                />
                              </div>
                            )}
                            <div className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-white uppercase shadow-sm backdrop-blur">
                              <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.15)]" />
                              {isUpdating ? "Rendering…" : "Updated ✓"}
                            </div>
                            <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-white/5" />
                            <button
                              type="button"
                              onClick={() => setIsFullscreen(true)}
                              className="focus:ring-gold absolute right-3 bottom-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-lg text-white shadow-md backdrop-blur transition hover:-translate-y-[1px] hover:shadow-lg focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none"
                              aria-label="Open fullscreen"
                            >
                              ⤢
                            </button>
                            {showEditor && (
                              <button
                                type="button"
                                onClick={handleEditScroll}
                                className="focus:ring-gold absolute top-3 left-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-[1px] hover:shadow focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none"
                              >
                                ← Edit
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    {revealed && (
                      <div className="mx-auto w-full max-w-[600px]">
                        <div className="flex flex-wrap items-center justify-start gap-2 sm:justify-start">
                          <button
                            type="button"
                            onClick={() => void handleExport("preview")}
                            aria-label="Free export"
                            data-cta-priority="secondary"
                            className="focus:ring-gold inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-[1px] hover:shadow focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none"
                          >
                            Free preview
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleExport("hd")}
                            aria-label="HD export"
                            data-testid="desktop-unlock-hd"
                            data-digital-offer={paid ? undefined : true}
                            data-cta-priority="primary"
                            disabled={hdExportInFlight}
                            className="text-midnight focus:ring-gold inline-flex items-center justify-center gap-2 rounded-full border border-amber-200 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 px-4 py-2 text-xs font-semibold shadow-md transition hover:-translate-y-[1px] hover:shadow-lg focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
                            title="Unlock to export HD without watermark; preview stays free."
                          >
                            {hdExportInFlight ? "Preparing..." : paid ? "HD download" : "Unlock HD"}
                          </button>
                          {printCheckoutEnabled && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaywallIntent("print");
                                setPaywallOpen(true);
                                setCheckoutError(null);
                                trackPaywallOpenedEvent("print", "preview_primary_print_cta");
                                track("print_option_clicked", {
                                  source: "preview_primary_print_cta",
                                  variant: preferredPrintVariant,
                                  includeDigitalAddOn: false,
                                });
                              }}
                              data-cta-priority="secondary"
                              data-testid="desktop-print-frame"
                              className="focus:ring-gold inline-flex items-center justify-center gap-2 rounded-full border border-amber-300/70 bg-amber-300/25 px-4 py-2 text-xs font-semibold text-amber-100 shadow-sm transition hover:-translate-y-[1px] hover:bg-amber-300/35 focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none"
                              title="Buy a printed star map with framing options."
                            >
                              Print & frame
                            </button>
                          )}
                          {!showEditor && (
                            <button
                              type="button"
                              onClick={handleCustomizeMore}
                              data-testid="desktop-customize-more"
                              data-cta-priority="secondary"
                              className="focus:ring-gold inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-[1px] hover:bg-white/15 hover:shadow focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none"
                            >
                              Customize more
                            </button>
                          )}
                          {hdCreditLabel && (
                            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white/80">
                              {hdCreditLabel}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={handleShareImage}
                            data-cta-priority="secondary"
                            className="focus:ring-gold inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-[1px] hover:shadow focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none"
                          >
                            🔗 Share
                          </button>
                          {showEditor && (
                            <button
                              type="button"
                              onClick={handleShare}
                              data-cta-priority="secondary"
                              className="focus:ring-gold inline-flex items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-[1px] hover:shadow focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0b1a30] focus:outline-none"
                            >
                              💾 Save & Remix
                            </button>
                          )}
                        </div>
                        {showDefaultTitleHint && (
                          <p
                            className="mt-2 text-[11px] text-amber-100/90"
                            data-testid="default-title-hint"
                          >
                            Default title — change it in Customize more.
                          </p>
                        )}
                        {printCheckoutEnabled && posterAspectMismatch && (
                          <PrintAspectMismatchNotice aspectRatio={aspectRatio} className="mt-2" />
                        )}
                        {paid &&
                          (currentPlan === "subscription" ||
                            (typeof creditsRemaining === "number" && creditsRemaining > 0)) && (
                            <p className="mt-2 text-[11px] text-neutral-300">
                              {currentPlan === "subscription"
                                ? "Unlimited HD exports on your active subscription."
                                : `${creditsRemaining} HD export credit${creditsRemaining === 1 ? "" : "s"} remaining.`}
                            </p>
                          )}
                        {currentPlan !== "subscription" && (
                          <p className="mt-1 text-[11px] text-neutral-300/95">
                            Each HD download exports the{" "}
                            <span className="font-semibold text-white">map currently on screen</span>. Making
                            more than one file? Finish editing each map before you download it.
                          </p>
                        )}
                        {downloadHint && (
                          <div className="mt-2 rounded-lg border border-emerald-300/35 bg-emerald-500/10 px-3 py-2">
                            <p className="text-[11px] text-emerald-100">{downloadHint}</p>
                            <a
                              href="/my-downloads"
                              className="mt-1 inline-flex text-[11px] font-semibold text-emerald-50 underline underline-offset-2 hover:text-white"
                            >
                              Open my downloads
                            </a>
                          </div>
                        )}
                        {showFreeExportUpsell && !paid && (
                          <div className="mt-2 rounded-xl border border-amber-300/50 bg-amber-400/15 px-3 py-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-amber-100">
                                {"That's the watermarked preview (1,200 px)."}
                              </p>
                              <button
                                type="button"
                                onClick={() => setShowFreeExportUpsell(false)}
                                aria-label="Dismiss"
                                className="flex-shrink-0 text-amber-200/60 hover:text-amber-100"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 16 16"
                                  fill="currentColor"
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                >
                                  <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z" />
                                </svg>
                              </button>
                            </div>
                            <p className="mt-0.5 text-[11px] text-amber-100/80">
                              Unlock the full 6,000 px HD version — no watermark, print-ready.
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setShowFreeExportUpsell(false);
                                  setPaywallIntent("digital");
                                  setPaywallOpen(true);
                                  track("free_export_upsell_clicked", { action: "hd" });
                                }}
                                data-cta-priority="secondary"
                                data-testid="desktop-free-export-hd-upsell"
                                data-digital-offer
                                className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white transition hover:-translate-y-[1px] hover:bg-white/15"
                              >
                                Unlock HD &rarr;
                              </button>
                              {printCheckoutEnabled && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowFreeExportUpsell(false);
                                    setPaywallIntent("print");
                                    setPaywallOpen(true);
                                    track("free_export_upsell_clicked", { action: "print" });
                                  }}
                                  data-cta-priority="secondary"
                                  data-testid="desktop-free-export-print-upsell"
                                  className="rounded-full border border-amber-300/50 bg-transparent px-3 py-1 text-xs font-semibold text-amber-100 transition hover:-translate-y-[1px] hover:border-amber-200"
                                >
                                  Get it framed &rarr;
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        {printCheckoutEnabled && (
                          <div className="mt-3 rounded-xl border border-amber-300/35 bg-amber-300/10 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-amber-100">
                                Buy a physical gift from this exact preview
                              </p>
                              <span className="rounded-full border border-amber-300/40 bg-amber-300/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-100 uppercase">
                                Framed + HD recommended
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-amber-100/85">
                              Secure Stripe checkout. Shipping is shown before payment, and your print order
                              is submitted after payment for production. Apple Pay, Google Pay, and Link show
                              when available. {getPrintProductionTimelineLine()} {shippingDisclosure}
                            </p>
                            {activeMapLookTier === "minimal" && (
                              <p className="mt-2 rounded-lg border border-amber-200/30 bg-black/15 px-3 py-2 text-[11px] text-amber-50/90">
                                Print preview note: your editor uses a transparent mat on Minimal. The print
                                file adds a filled border so fulfillment has no transparent edges.
                              </p>
                            )}
                            {posterAspectMismatch && (
                              <PrintAspectMismatchNotice aspectRatio={aspectRatio} className="mt-2" />
                            )}
                            <div className="mt-3 grid gap-2 sm:grid-cols-3">
                              <div className="rounded-xl border border-amber-300/25 bg-black/15 px-3 py-2 text-[11px] text-amber-100/90">
                                <p className="font-semibold text-amber-100">Fastest</p>
                                <p className="mt-1">Digital only. Access right after payment.</p>
                              </div>
                              <div className="rounded-xl border border-amber-300/35 bg-black/20 px-3 py-2 text-[11px] text-amber-100/90">
                                <p className="font-semibold text-amber-100">Premium gift</p>
                                <p className="mt-1">
                                  Framed + HD — HD file plus shipped wall art.{" "}
                                  {getPrintFramedHdBundleShortLine()}
                                </p>
                              </div>
                              <div className="rounded-xl border border-amber-300/25 bg-black/15 px-3 py-2 text-[11px] text-amber-100/90">
                                <p className="font-semibold text-amber-100">Lower total</p>
                                <p className="mt-1">Unframed poster if you already have a frame plan.</p>
                              </div>
                            </div>
                            <div className="mt-3" data-testid="print-shipping-country-control">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-[11px] font-semibold text-amber-100/80">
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
                                value={printShippingCountry ?? ""}
                                onChange={(event) => {
                                  const next = event.target.value;
                                  setPrintShippingCountryValue(next, "editor-panel");
                                }}
                                aria-label="Change shipping country"
                                className="print-country-select text-midnight mt-1 w-full rounded-lg border border-amber-200/50 bg-white px-3 py-2 text-xs"
                                style={{
                                  color: "#111827",
                                  WebkitTextFillColor: "#111827",
                                  colorScheme: "light",
                                }}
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
                              {printShippingCountry ? (
                                <p className="mt-1 text-[10px] text-amber-100/80">
                                  Shipping is priced for{" "}
                                  {getPrintShippingCountryLabel(printShippingCountry)}.
                                  {posterShippingFootnote
                                    ? ` Estimated: ${posterShippingFootnote}.`
                                    : ""}{" "}
                                  Shipping elsewhere? Change country here before checkout.
                                </p>
                              ) : null}
                              <PrintGiftDecisionPanel
                                printShippingCountry={printShippingCountry}
                                sizingVariant={preferredPrintVariant}
                                compact
                              />
                            </div>
                            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-amber-100/90">
                              <input
                                type="checkbox"
                                checked={isGiftOrder}
                                onChange={(event) => setIsGiftOrder(event.target.checked)}
                                className="h-4 w-4 shrink-0 accent-amber-300"
                              />
                              <span>
                                <span className="font-semibold text-amber-100">This is a gift</span>{" "}
                                — we won&apos;t email you a review request for this order.
                              </span>
                            </label>
                            {secondCopyOffered && isSecondCopyEligibleVariant(preferredPrintVariant) ? (
                              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-amber-100/90">
                                <input
                                  type="checkbox"
                                  checked={includeSecondCopy}
                                  onChange={(event) => setIncludeSecondCopy(event.target.checked)}
                                  className="h-4 w-4 shrink-0 accent-amber-300"
                                />
                                <span>
                                  <span className="font-semibold text-amber-100">
                                    Add a second copy — 10% off
                                  </span>{" "}
                                  — a second copy of the same print, in the same parcel. Its price is
                                  shown on each format below.
                                </span>
                              </label>
                            ) : null}
                            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                              {printCheckoutRows.map((row) => (
                                <button
                                  key={paywallPrintCheckoutRowKey(row)}
                                  type="button"
                                  onClick={() =>
                                    startPrintCheckout({
                                      source: "editor_print_panel",
                                      variant: row.variant,
                                      includeDigitalAddOn: row.includeDigitalAddOn,
                                      includeCardAddOn: row.includeCardAddOn,
                                      includeSecondCopy:
                                        includeSecondCopy &&
                                        secondCopyOffered &&
                                        isSecondCopyEligibleVariant(row.variant),
                                      isGift: isGiftOrder,
                                    })
                                  }
                                  disabled={checkoutInFlight || !printShippingCountry || !row.checkoutAvailable}
                                  className={paywallPrintSkuButtonClassesEditorPanel(
                                    row,
                                    preferredPrintVariant,
                                    preferredIncludeDigitalAddOn
                                  )}
                                >
                                  {checkoutInFlight ? (
                                    "Opening secure checkout..."
                                  ) : (
                                    <span className="text-center leading-tight">
                                      <span className="block text-[11px] font-semibold">{row.headline}</span>
                                      <span className="block text-[10px] text-amber-100/95">
                                        {row.secondaryLine}
                                      </span>
                                      {row.unavailableNote ? (
                                        <span className="block text-[10px] font-semibold text-rose-200">
                                          {row.unavailableNote}
                                        </span>
                                      ) : row.freeShippingProgressLine ? (
                                        <span className="block text-[10px] text-amber-100/80">
                                          {row.freeShippingProgressLine}
                                        </span>
                                      ) : null}
                                      {secondCopyOffered && row.secondCopyPriceLine ? (
                                        <span className="block text-[10px] text-amber-100/80">
                                          {row.secondCopyPriceLine}
                                        </span>
                                      ) : null}
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                            <CheckoutLegalNotice tone="dark" className="mt-2" />
                            {!printShippingCountry && (
                              <p className="mt-2 text-[11px] font-semibold text-amber-100/80">
                                Choose a shipping country to unlock print checkout.
                              </p>
                            )}
                            <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                              <a
                                href="/star-map-gift-formats"
                                className="font-semibold text-amber-100 underline decoration-amber-300/60 underline-offset-2 hover:text-white"
                              >
                                Compare formats
                              </a>
                              <a
                                href="/shipping"
                                className="font-semibold text-amber-100 underline decoration-amber-300/60 underline-offset-2 hover:text-white"
                              >
                                Shipping details
                              </a>
                            </div>
                            {enabledMerchFamilies.length ? (
                              <MerchPurchasePanel
                                families={enabledMerchFamilies}
                                familyId={selectedMerchFamily}
                                size={selectedMerchSize}
                                color={selectedMerchColor}
                                onFamilyChange={setSelectedMerchFamily}
                                onSizeChange={setSelectedMerchSize}
                                onColorChange={setSelectedMerchColor}
                                onCheckout={startMerchCheckout}
                                checkoutInFlight={checkoutInFlight}
                                shippingCountryMissing={!printShippingCountry}
                              />
                            ) : null}
                            {checkoutError && (
                              <div className="mt-2 space-y-2">
                                <p className="text-[11px] font-semibold text-rose-200">{checkoutError}</p>
                                {checkoutFallbackOffer === "digital_single" ? (
                                  <button
                                    type="button"
                                    disabled={checkoutInFlight}
                                    onClick={() => {
                                      setCheckoutFallbackOffer(null);
                                      track("checkout_fallback_selected", {
                                        fallback: "digital_single",
                                        source: "editor_inline",
                                      });
                                      void startCheckout("single", { isGift: isGiftOrder });
                                    }}
                                    className="w-full rounded-full border border-amber-200/60 bg-amber-400/20 px-3 py-1.5 text-[11px] font-semibold text-amber-50 transition hover:bg-amber-400/30 disabled:cursor-not-allowed disabled:opacity-70"
                                  >
                                    {DIGITAL_SINGLE_FALLBACK_LABEL}
                                  </button>
                                ) : null}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Mobile: Use MobileCreate component */
          <div key="mobile">
            <MobileCreate
              onExport={handleExport}
              onShareImage={handleShareImage}
              onShare={handleShare}
              onCanvasReady={() => {
                setCanvasReady(true);
                setIsUpdating(false);
              }}
              variant={variant}
              allowAdvancedInQuick={allowAdvancedInQuick}
              onCustomizeMore={handleCustomizeMore}
              creditsRemaining={creditsRemaining}
              currentPlan={currentPlan}
              printCheckoutEnabled={printCheckoutEnabled}
              mobileChoice={mobileChoice}
              preferredPrintVariant={mobileChoice?.variant ?? preferredPrintVariant}
              preferredIncludeDigitalAddOn={mobileChoice?.includeDigitalAddOn ?? preferredIncludeDigitalAddOn}
              includeSecondCopy={includeSecondCopy}
              onIncludeSecondCopyChange={setIncludeSecondCopy}
              printShippingCountry={printShippingCountry}
              printShippingCountries={printShippingCountries}
              printCheckoutInFlight={checkoutInFlight}
              onPrintShippingCountryChange={(country) => {
                setPrintShippingCountryValue(country, "mobile-preview");
              }}
              onStartPrintCheckout={
                printCheckoutEnabled
                  ? (options) => {
                      startPrintCheckout({
                        source: "mobile_preview",
                        variant: options.variant,
                        includeDigitalAddOn: options.includeDigitalAddOn,
                        includeCardAddOn: options.includeCardAddOn,
                        includeSecondCopy: options.includeSecondCopy,
                        isGift: isGiftOrder,
                      });
                    }
                  : undefined
              }
              merchFamilies={enabledMerchFamilies}
              selectedMerchFamily={selectedMerchFamily}
              selectedMerchSize={selectedMerchSize}
              selectedMerchColor={selectedMerchColor}
              onMerchFamilyChange={setSelectedMerchFamily}
              onMerchSizeChange={setSelectedMerchSize}
              onMerchColorChange={setSelectedMerchColor}
              onStartMerchCheckout={startMerchCheckout}
              merchCheckoutInFlight={checkoutInFlight}
              merchCheckoutError={checkoutError}
              requestedMerchFamilyLabel={requestedMerchFamily?.label ?? null}
              onIntensityPaywall={() => {
                setPaywallIntent("digital");
                setPaywallOpen(true);
                trackPaywallOpenedEvent("digital", "mobile_intensity");
              }}
            />
          </div>
        )}
      </section>
      {paywallOpen && mounted && typeof document !== "undefined"
        ? createPortal(
            <PaywallModal
              checkoutInFlight={checkoutInFlight}
              checkoutError={checkoutError}
              checkoutFallbackLabel={
                checkoutFallbackOffer === "digital_single" ? DIGITAL_SINGLE_FALLBACK_LABEL : null
              }
              priceLabels={priceLabels}
              printShippingCountry={printShippingCountry}
              printShippingCountries={printShippingCountries}
              onPrintShippingCountryChange={(country) => {
                setPrintShippingCountryValue(country, "paywall-modal");
              }}
              variant={paywallVariant}
              purchaseIntent={paywallIntent}
              preferredDigitalPlan={metaCarry?.plan}
              preferredIncludeCardAddOn={isDesktop || !mobileChoice ? undefined : Boolean(mobileChoice.includeCardAddOn)}
              preferredPrintVariant={isDesktop ? preferredPrintVariant : mobileChoice?.variant ?? preferredPrintVariant}
              preferredIncludeDigitalAddOn={
                isDesktop ? preferredIncludeDigitalAddOn : mobileChoice?.includeDigitalAddOn ?? preferredIncludeDigitalAddOn
              }
              includeSecondCopy={includeSecondCopy}
              onIncludeSecondCopyChange={setIncludeSecondCopy}
              giftPaywallContext={
                isWeddingCommerceContext(searchParams.get("source")) ? "wedding" : undefined
              }
              showReferralHint={Boolean(getCheckoutReferralCode())}
              promoCode={editorPromoCode}
              onPromoCodeChange={persistPromoCode}
              isGift={isGiftOrder}
              onIsGiftChange={setIsGiftOrder}
              onStartCheckout={(plan, options) => {
                setPaywallIntent("digital");
                void startCheckout(plan, { customerEmail: options?.customerEmail, isGift: isGiftOrder });
              }}
              onCheckoutFallback={
                checkoutFallbackOffer === "digital_single"
                  ? () => {
                      setCheckoutFallbackOffer(null);
                      setPaywallIntent("digital");
                      track("checkout_fallback_selected", {
                        fallback: "digital_single",
                        source: "paywall_modal",
                      });
                      void startCheckout("single", { isGift: isGiftOrder });
                    }
                  : undefined
              }
              onStartPrintCheckout={
                printCheckoutEnabled
                  ? (options) => {
                      startPrintCheckout({
                        source: "paywall_modal",
                        variant: options.variant,
                        includeDigitalAddOn: options.includeDigitalAddOn,
                        includeCardAddOn: options.includeCardAddOn,
                        includeSecondCopy: options.includeSecondCopy,
                        isGift: isGiftOrder,
                        customerEmail: options.customerEmail,
                      });
                    }
                  : undefined
              }
              onClose={() => {
                setPaywallOpen(false);
                setPendingExport(null);
                setCheckoutError(null);
                setCheckoutFallbackOffer(null);
              }}
            />,
            document.body
          )
        : null}
      {shareLink && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-40 w-[90%] max-w-xl -translate-x-1/2 rounded-full bg-[rgba(247,241,227,0.95)] px-4 py-2 text-center text-xs font-semibold text-neutral-800 shadow-lg"
        >
          Link copied: {shareLink}
        </div>
      )}
      {isFullscreen && (
        <FullscreenPreview
          onClose={() => {
            setIsFullscreen(false);
            requestAnimationFrame(() => {
              previewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            });
          }}
        >
          <PreviewCanvas fullscreen />
        </FullscreenPreview>
      )}
    </>
  );
}
