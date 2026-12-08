export type LoveShareSurface = "success" | "download";

export const LOVE_SHARE_CTA_LABEL = "Make one for someone you love";
export const LOVE_SHARE_MESSAGE =
  "I just made a custom star map with StarMapCo — make one for someone you love and preview your night sky free:";

/**
 * Builds the UTM-tagged Loop 3 referral/share URL.
 * Pure URL helper (UI + link only; never touches Stripe or discount code logic).
 */
export function buildLoveShareUrl(input: {
  origin?: string;
  referralUrl?: string | null;
  surface: LoveShareSurface;
}): string {
  const baseOrigin = (input.origin || "https://starmapco.com").replace(/\/+$/u, "");
  const rawTarget =
    input.referralUrl && input.referralUrl.trim().length > 0
      ? input.referralUrl.trim()
      : `${baseOrigin}/editor`;

  try {
    const url = new URL(rawTarget, baseOrigin);
    url.searchParams.set("utm_source", "delivery_share_card");
    url.searchParams.set("utm_medium", "referral");
    url.searchParams.set("utm_campaign", "make_one_for_someone_you_love");
    url.searchParams.set("utm_content", input.surface);
    return url.toString();
  } catch {
    return `${baseOrigin}/editor?utm_source=delivery_share_card&utm_medium=referral&utm_campaign=make_one_for_someone_you_love&utm_content=${encodeURIComponent(input.surface)}`;
  }
}
