"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { track } from "@/lib/analytics";
import {
  buildLoveShareUrl,
  LOVE_SHARE_CTA_LABEL,
  LOVE_SHARE_MESSAGE,
  type LoveShareSurface,
} from "@/lib/loveShare";

type LoveShareCardProps = {
  surface: LoveShareSurface;
  referralLink?: string | null;
  onBeforeAction?: () => void;
};

export default function LoveShareCard({
  surface,
  referralLink,
  onBeforeAction,
}: LoveShareCardProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://starmapco.com";
    return buildLoveShareUrl({ origin, referralUrl: referralLink, surface });
  }, [referralLink, surface]);

  const editorHref = useMemo(() => {
    const params = new URLSearchParams({
      utm_source: "delivery_share_card",
      utm_medium: "referral",
      utm_campaign: "make_one_for_someone_you_love",
      utm_content: `${surface}_make_another`,
    });
    return `/editor?${params.toString()}`;
  }, [surface]);

  const handleCopy = useCallback(async () => {
    onBeforeAction?.();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
      track("share_click", { surface: `${surface}_love_card`, method: "copy" });
    } catch {
      // Ignore clipboard failures on restricted contexts.
    }
  }, [onBeforeAction, shareUrl, surface]);

  const handleShare = useCallback(async () => {
    onBeforeAction?.();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: LOVE_SHARE_CTA_LABEL,
          text: LOVE_SHARE_MESSAGE,
          url: shareUrl,
        });
        track("share_click", { surface: `${surface}_love_card`, method: "native" });
        return;
      } catch {
        // Fall through to copy on cancel/error.
      }
    }
    await handleCopy();
  }, [handleCopy, onBeforeAction, shareUrl, surface]);

  return (
    <section
      data-testid="love-share-card"
      aria-labelledby={`love-share-title-${surface}`}
      className="mt-4 rounded-2xl border border-amber-200/35 bg-gradient-to-br from-[#12203f] via-[#0e1a34] to-[#0a1328] p-4 text-left shadow-lg sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-200/90">
            Share card
          </p>
          <h3
            id={`love-share-title-${surface}`}
            className="mt-1 text-base font-semibold text-white sm:text-lg"
          >
            {LOVE_SHARE_CTA_LABEL}
          </h3>
        </div>
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-200/40 bg-amber-300/15 text-base text-amber-200"
        >
          ✦
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-neutral-200">
        Send this link to someone special — they can preview a custom night sky for an anniversary,
        birthday, or first date free in under a minute.
      </p>

      <div className="mt-3 rounded-xl border border-white/10 bg-black/25 px-3 py-2 font-mono text-[11px] text-amber-100/90 break-all">
        {shareUrl}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-amber-300 px-4 py-2 text-xs font-semibold text-midnight shadow transition hover:-translate-y-[1px] hover:bg-amber-200"
        >
          Share card
        </button>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-amber-200/40 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/25"
        >
          {copied ? "Link copied" : "Copy referral link"}
        </button>
        <Link
          href={editorHref}
          onClick={() => {
            onBeforeAction?.();
            track("share_click", { surface: `${surface}_love_card`, method: "make_another" });
          }}
          className="inline-flex min-h-[40px] items-center justify-center rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white transition hover:border-white/40 hover:bg-white/10"
        >
          {LOVE_SHARE_CTA_LABEL} →
        </Link>
      </div>
    </section>
  );
}
