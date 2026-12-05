"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { trackGrowthLoopEvent } from "@/lib/analytics";
import { normalizeReferralCode, writeStoredReferralCode } from "@/lib/referrals";
import { getReferralAttributionFromSearchParams } from "@/lib/referralAttribution";

export default function ReferralAttributionClient() {
  const searchParams = useSearchParams();
  const lastHandledCodeRef = useRef<string | null>(null);
  const lastTrackedReferralSourceRef = useRef<string | null>(null);
  const queryReferralCode = normalizeReferralCode(searchParams.get("ref"));
  const attribution = getReferralAttributionFromSearchParams(searchParams);
  const utmMedium = searchParams.get("utm_medium")?.trim().toLowerCase() || "";
  const utmCampaign = searchParams.get("utm_campaign")?.trim().toLowerCase() || "";
  const utmSource = searchParams.get("utm_source")?.trim().toLowerCase() || "";
  const isUtmReferral =
    utmMedium === "referral" ||
    utmMedium === "referral_social" ||
    utmCampaign === "free_hd_referral" ||
    utmCampaign === "make_one_for_someone_you_love";

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!queryReferralCode && !isUtmReferral) return;
    const sourceLabel = attribution?.source || utmSource || (queryReferralCode ? "referral_link" : "referral");
    if (lastTrackedReferralSourceRef.current === sourceLabel) return;
    lastTrackedReferralSourceRef.current = sourceLabel;
    const growthMarker = `growth:referral-visit:${sourceLabel}`;
    try {
      if (window.sessionStorage.getItem(growthMarker) === "1") return;
      window.sessionStorage.setItem(growthMarker, "1");
    } catch {
      // ignore sessionStorage errors
    }
    trackGrowthLoopEvent("referral_visit", { source: sourceLabel });
  }, [attribution?.source, isUtmReferral, queryReferralCode, utmSource]);

  useEffect(() => {
    if (!queryReferralCode || typeof window === "undefined") return;
    if (lastHandledCodeRef.current === queryReferralCode) return;
    lastHandledCodeRef.current = queryReferralCode;
    writeStoredReferralCode(queryReferralCode);

    void fetch("/api/referrals/attribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: queryReferralCode,
        ...attribution,
      }),
    }).catch(() => {
      // ignore attribution failures; checkout still has localStorage fallback
    });

    const marker = `referral-visit:${queryReferralCode}`;
    try {
      if (window.sessionStorage.getItem(marker) === "1") {
        return;
      }
      window.sessionStorage.setItem(marker, "1");
    } catch {
      // ignore sessionStorage errors
    }

    void fetch("/api/referrals/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: queryReferralCode,
        ...attribution,
      }),
    }).then((res) => {
      if (res.ok) return;
      try {
        window.sessionStorage.removeItem(marker);
      } catch {
        // ignore sessionStorage errors
      }
    }).catch(() => {
      try {
        window.sessionStorage.removeItem(marker);
      } catch {
        // ignore sessionStorage errors
      }
    });
  }, [attribution, queryReferralCode]);

  return null;
}
