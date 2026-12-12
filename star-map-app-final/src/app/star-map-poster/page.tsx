import ResilientImage from "@/components/ResilientImage";
import luxury from "../LuxuryStorefront.module.css";
import Link from "next/link";
import { Breadcrumbs, BreadcrumbSchema } from "@/components/Breadcrumbs";
import DeliveryFormatModule from "@/components/DeliveryFormatModule";
import FramedProofSection from "@/components/FramedProofSection";
import GoogleRatingsTrust from "@/components/GoogleRatingsTrust";
import FaqSchema from "@/components/FaqSchema";
import OccasionLinks from "@/components/OccasionLinks";
import PhysicalProductGallerySection from "@/components/PhysicalProductGallerySection";
import PreviewStartForm from "@/components/PreviewStartForm";
import { HOME_MOCKUPS } from "@/lib/homeMockups";
import PurchaseTrustPanel from "@/components/PurchaseTrustPanel";
import StickyCtaBar from "@/components/StickyCtaBar";
import VariantFormatLinks from "@/components/VariantFormatLinks";
import {
  formatPrintPriceWithShipping,
  formatStandalonePrintPriceWithShipping,
  getPrintProductionReviewDisclosure,
  getPrintProductionReviewTrustPoint,
  getPrintFreeShippingShortTag,
  getPrintShippingDisclosure,
} from "@/lib/printCheckoutConfig";
import { FRAMED_HD_RECOMMENDED_BADGE } from "@/lib/moneyPageGiftCheckout";
import { getBusinessProfile } from "@/lib/businessProfile";
import { getPrintPricingTiers } from "@/lib/pricing";
import { resolveSecondCopyOfferVisibility } from "@/lib/secondCopyOffer";
import SecondCopyOfferNote from "@/components/SecondCopyOfferNote";
import type { Metadata } from "next";

export const revalidate = 86400; // refresh once per day

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://starmapco.com";
const ogImage = `${siteUrl}/custom-star-map-anniversary.webp`;
const breadcrumbs = [
  { href: "/", label: "Home" },
  { href: "/star-map-poster", label: "Star map poster" },
];

export const metadata: Metadata = {
  title: "Custom Star Map Poster — Framed & Unframed Prints | StarMapCo",
  description:
    "Create a custom star map poster from any date and location. Free preview, then choose unframed poster or framed wall art with shipping shown before payment.",
  alternates: { canonical: `${siteUrl}/star-map-poster` },
  openGraph: {
    title: "Custom Star Map Poster — Framed & Unframed Prints | StarMapCo",
    description:
      "Create a custom star map poster from any date and location. Free preview, then unframed or framed print checkout after you approve the design.",
    url: `${siteUrl}/star-map-poster`,
    images: [{ url: ogImage, width: 1200, height: 630 }],
    type: "website",
  },
  twitter: { card: "summary_large_image", images: [ogImage] },
};

export default function StarMapPosterPage() {
  const shippingDisclosure = getPrintShippingDisclosure();
  const freeShippingShortTag = getPrintFreeShippingShortTag();
  // Secondary mentions use the short tag; the full disclosure is carried once by PurchaseTrustPanel.
  const shippingTagSentence = freeShippingShortTag ? `${freeShippingShortTag}.` : shippingDisclosure;
  const productionReviewDisclosure = getPrintProductionReviewDisclosure();
  const productionReviewTrustPoint = getPrintProductionReviewTrustPoint();
  const profile = getBusinessProfile();
  const printTiers = getPrintPricingTiers();
  // Lever A note (S55-7): both hero paths (framed + unframed poster)
  // are second-copy eligible and land in the editor, whose purchase
  // panel exposes the choice — so one joint note covers both.
  const showSecondCopyOffer = resolveSecondCopyOfferVisibility();
  const framedPrice = formatStandalonePrintPriceWithShipping("poster_framed");
  const unframedPrice = formatPrintPriceWithShipping(
    printTiers.poster_unframed.amountCents,
    printTiers.poster_unframed.currency
  );
  const unframed16Price = formatPrintPriceWithShipping(
    printTiers.poster_unframed_16x16.amountCents,
    printTiers.poster_unframed_16x16.currency
  );
  const faqItems = [
    {
      question: "Is this a physical star map poster?",
      answer: `Yes. After preview, you can choose an unframed poster or framed print from the same approved design. ${shippingTagSentence}`,
    },
    {
      question: "Which route is recommended for gifting?",
      answer:
        "Framed is the premium ready-to-hang gift presentation. Unframed is the lower-cost option when you already have a frame plan, and the same approved map can still stay digital.",
    },
    {
      question: "Do I see shipping before paying?",
      answer: `Yes. Physical checkout shows the shipping charge before payment is finalized. ${productionReviewDisclosure}`,
    },
    {
      question: "What happens after I approve the preview?",
      answer: `After you approve the design, the same map moves into print checkout. ${productionReviewDisclosure} Support stays with StarMapCo if there is a print issue.`,
    },
    {
      question: "What sizes do star map posters come in?",
      answer:
        "StarMapCo posters are made to order from your approved design. Framed 14×14 is the premium gift presentation; unframed posters come in 16×16 (the lowest-cost print entry) and 18×18. Preview first, then pick the format at checkout.",
    },
  ] as const;
  const priceValidUntil = (() => {
    const now = new Date();
    const nextYear = new Date(Date.UTC(now.getUTCFullYear() + 1, now.getUTCMonth(), now.getUTCDate()));
    return nextYear.toISOString().slice(0, 10);
  })();
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: "Custom Star Map Poster",
        description:
          "Made-to-order custom star map wall art created from your chosen date and location, available as an unframed poster or framed print after preview.",
        brand: { "@type": "Brand", name: "StarMapCo" },
        image: [`${siteUrl}${HOME_MOCKUPS.unframedPoster}`, `${siteUrl}${HOME_MOCKUPS.framedBedroom}`],
        category: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork",
        offers: [
          {
            "@type": "Offer",
            name: "Custom Star Map Poster 16×16 (Unframed)",
            priceCurrency: (printTiers.poster_unframed_16x16.currency || "USD").toUpperCase(),
            price: (printTiers.poster_unframed_16x16.amountCents / 100).toFixed(2),
            availability: "https://schema.org/InStock",
            url: `${siteUrl}/editor?mode=quick&source=poster-schema-print-unframed-16x16&checkout=print&print_variant=poster_unframed_16x16`,
          },
          {
            "@type": "Offer",
            name: "Custom Star Map Poster 18×18 (Unframed)",
            priceCurrency: (printTiers.poster_unframed.currency || "USD").toUpperCase(),
            price: (printTiers.poster_unframed.amountCents / 100).toFixed(2),
            priceValidUntil,
            availability: "https://schema.org/InStock",
            url: `${siteUrl}/star-map-poster`,
          },
          {
            "@type": "Offer",
            name: "Custom Star Map Framed Print",
            priceCurrency: (printTiers.poster_framed.currency || "USD").toUpperCase(),
            price: (printTiers.poster_framed.amountCents / 100).toFixed(2),
            priceValidUntil,
            availability: "https://schema.org/InStock",
            url: `${siteUrl}/star-map-poster`,
          },
        ],
      },
    ],
  };

  return (
    <main className="mx-auto max-w-6xl px-4 pt-5 pb-12 sm:px-6 lg:pt-10">
      <section className={luxury.posterFrame}>
        <div className={luxury.commerceHero}>
          <header className={luxury.commerceCopy}>
            <Breadcrumbs items={breadcrumbs} className={luxury.breadcrumbs} />
            <div className="space-y-3">
              <p className="text-xs tracking-[0.3em] text-amber-300 uppercase">StarMapCo</p>
              <h1 className={luxury.commerceTitle}>
                Custom star map poster for any date and place
              </h1>
              <p className={luxury.intro}>
                Build the map once from the exact night sky of a special moment, approve the preview, then
                choose the physical route that fits the occasion. Framed is the premium default because it
                arrives ready to hang. Unframed stays available if you already have a frame plan.
              </p>
            </div>
            <div className={luxury.actions}>
              <Link
                href="/editor?mode=quick&source=star-map-poster-hero-framed&checkout=print&print_variant=poster_framed"
                className={luxury.primary}
              >
                Start with framed print preview
              </Link>
              <Link
                href="/editor?mode=quick&source=star-map-poster-hero-unframed-16x16&checkout=print&print_variant=poster_unframed_16x16"
                className={luxury.secondary}
              >
                See 16×16 unframed route
              </Link>
            </div>
            <dl className={luxury.posterPrices}>
              {[
                { title: "Framed starts at", value: framedPrice },
                { title: "Unframed 16×16 starts at", value: unframed16Price, },
              ].map(({ title, value }) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {showSecondCopyOffer ? <SecondCopyOfferNote className="text-white/75" /> : null}
          </header>
          <figure className={luxury.commerceArt}>
            <ResilientImage
              src="/printproof/framed-mockup.jpg"
              fallbackSrc="/printproof/framed-mockup.jpg"
              alt="Example of a custom star map in a black frame"
              fill
              sizes="(min-width: 820px) 480px, 90vw"
              decoding="async"
              className={luxury.artImage}
            />
          </figure>
        </div>

        <aside className={luxury.posterOffers}>
            <div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.18em] text-amber-100/80 uppercase">
                    Default recommendation
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-white">Why framed is the safer default</h2>
                </div>
                <span className="rounded-full border border-amber-200/40 bg-amber-300/20 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-amber-100 uppercase">
                  {FRAMED_HD_RECOMMENDED_BADGE}
                </span>
              </div>

              <div className={luxury.posterChoices}>
                <div className="rounded-2xl border border-amber-200/35 bg-amber-300/12 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-white">{printTiers.poster_framed.label}</p>
                    <span className="rounded-full border border-amber-200/35 bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-100 uppercase">
                      Premium gift
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-amber-100">{framedPrice}</p>
                  <p className="mt-2 text-xs leading-relaxed text-white/78">
                    Finished, ready-to-hang presentation with less work on the buyer side after checkout.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-white">{printTiers.poster_unframed_16x16.label}</p>
                    <span className="rounded-full border border-white/10 bg-white/8 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/72 uppercase">
                      Entry poster
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-white">{unframed16Price}</p>
                  <p className="mt-2 text-xs leading-relaxed text-white/70">
                    Lowest-cost physical print when you already have a 16×16 frame plan.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-white">{printTiers.poster_unframed.label}</p>
                    <span className="rounded-full border border-white/10 bg-white/8 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/72 uppercase">
                      Large poster
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-white">{unframedPrice}</p>
                  <p className="mt-2 text-xs leading-relaxed text-white/70">
                    Larger 18×18 gallery poster if you want extra wall presence and plan to frame it yourself.
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-white/10 bg-black/12 p-4">
                <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-100/80 uppercase">
                  Purchase path
                </p>
                <ol className="mt-3 space-y-2 text-sm text-white/80">
                  <li>1. Enter the date and location and approve the preview.</li>
                  <li>2. Move the same approved map into framed or unframed checkout.</li>
                  <li>3. Shipping appears before payment. {productionReviewDisclosure}</li>
                </ol>
                <p className="mt-3 text-xs text-white/65">
                  Digital can still stay secondary as an add-on or immediate backup, but this page stays
                  focused on the physical gift route.
                </p>
              </div>
            </div>
        </aside>
      </section>

      <PreviewStartForm
        source="star-map-poster"
        title="Start your poster preview"
        description="Enter the date and location, then choose whether to open the editor with the framed path, the unframed path, or a neutral preview-first start. If you want the easiest gift route, start framed."
        intentOptions={[
          {
            label: "Start framed preview",
            sourceSuffix: "framed",
            checkout: "print",
            printVariant: "poster_framed",
            plan: "print_framed",
            tone: "recommended",
            detail: "Recommended if you want the finished piece to arrive ready to display.",
          },
          {
            label: "Start unframed preview",
            sourceSuffix: "unframed",
            checkout: "print",
            printVariant: "poster_unframed",
            plan: "print_unframed",
            tone: "default",
            detail: "Lower total if you already know how you want to frame it yourself.",
          },
          {
            label: "Preview first, decide later",
            plan: "preview",
            tone: "neutral",
            detail: "Open the editor without preselecting checkout if you want to compare first.",
          },
        ]}
      />
      <StickyCtaBar source="sticky-star-map-poster" />

      <GoogleRatingsTrust className="mt-8" />

      <section className="content-visibility-auto mt-8 grid gap-4 lg:grid-cols-[1.05fr,0.95fr]">
        <div className="space-y-4 rounded-3xl border border-black/5 bg-white/90 p-6 shadow-xl shadow-black/10">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.24em] text-amber-700 uppercase">
              How physical checkout works
            </p>
            <h2 className="text-midnight text-xl font-semibold">
              Approve the map first, then commit to the print route
            </h2>
            <p className="text-sm leading-relaxed text-neutral-800 sm:text-base">
              This page is built to reduce print friction. The design is approved first, framed stays visually
              primary, and support, shipping, and damage handling stay visible before payment.
            </p>
          </div>
          <div className="grid gap-3">
            {[
              {
                step: "01",
                title: "Build and approve the preview",
                detail:
                  "Enter the date, time, and location, then adjust the poster style, text, and layout before checkout.",
              },
              {
                step: "02",
                title: "Choose framed or unframed with the same map attached",
                detail:
                  "No rebuild step. The approved poster design carries straight into the physical checkout path you pick.",
              },
              {
                step: "03",
                title: "See shipping before payment, then fulfillment after checkout",
                detail: `Physical checkout shows the shipping charge before you pay. ${productionReviewDisclosure}`,
              },
            ].map((item) => (
              <div
                key={item.step}
                className="grid gap-3 rounded-2xl border border-black/5 bg-amber-50/70 p-4 sm:grid-cols-[auto,1fr] sm:items-start"
              >
                <div className="bg-midnight inline-flex h-10 w-10 items-center justify-center rounded-2xl text-sm font-semibold text-white">
                  {item.step}
                </div>
                <div>
                  <h3 className="text-midnight text-sm font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm text-neutral-700">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 rounded-3xl border border-black/5 bg-amber-50/80 p-6 shadow-inner shadow-black/5">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.24em] text-amber-700 uppercase">
              Quick decision guide
            </p>
            <h2 className="text-midnight text-lg font-semibold">Which poster route fits the moment?</h2>
          </div>
          <div className="space-y-3">
            <div className="rounded-2xl border border-amber-300/55 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-midnight text-sm font-semibold">{printTiers.poster_framed.label}</h3>
                <span className="rounded-full border border-amber-300/70 bg-amber-300/20 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-900 uppercase">
                  Recommended
                </span>
              </div>
              <p className="text-midnight mt-2 text-sm font-semibold">{framedPrice}</p>
              <p className="mt-2 text-sm text-neutral-700">
                Use framed when the gift should arrive finished, premium, and ready to hang.
              </p>
            </div>
            <div className="rounded-2xl border border-black/10 bg-white/85 p-4 shadow-sm">
              <h3 className="text-midnight text-sm font-semibold">{printTiers.poster_unframed.label}</h3>
              <p className="text-midnight mt-2 text-sm font-semibold">{unframedPrice}</p>
              <p className="mt-2 text-sm text-neutral-700">
                Use unframed when price matters more or you already know exactly how you want to frame it
                later.
              </p>
            </div>
          </div>
          <div className="rounded-2xl border border-black/5 bg-white p-4">
            <p className="text-midnight text-sm font-semibold">Keep the decision simple</p>
            <p className="mt-2 text-sm text-neutral-700">
              If this is a gift, start framed. If you already have the frame plan, start unframed. If you are
              still deciding, use the neutral preview and compare after you see the map.
            </p>
          </div>
          <div className="pt-1">
            <Link
              href="/editor?mode=quick&source=star-map-poster-cta&checkout=print&print_variant=poster_framed"
              className="text-midnight focus:ring-amber-700 inline-flex items-center justify-center rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-amber-400 px-5 py-3 text-sm font-semibold shadow-lg shadow-amber-200 transition hover:-translate-y-[1px] hover:shadow-xl focus:ring-2 focus:ring-offset-2 focus:ring-offset-amber-50 focus:outline-none"
            >
              Design your framed poster first
            </Link>
          </div>
        </div>
      </section>

      <PurchaseTrustPanel
        showSecondCopyOffer={showSecondCopyOffer}
        heading="Before you buy"
        intro="This is a custom physical product, so the important things should be clear before payment: what you are ordering, when shipping appears, how support works, and what happens after you approve the preview."
        leftTitle="What you are ordering"
        leftPoints={[
          "A made-to-order custom star map created from your approved preview.",
          `Choose unframed poster or framed print in checkout, with framed kept as the premium default on this page.`,
          `Support is handled directly by ${profile.name} at ${profile.email}.`,
        ]}
        rightTitle="What happens after you approve the preview"
        rightPoints={[
          "The same approved map carries into the physical checkout path you choose.",
          shippingDisclosure,
          `${productionReviewTrustPoint} Damaged prints can be reported to support with photos and order details.`,
        ]}
      />

      <DeliveryFormatModule
        showSecondCopyOffer={showSecondCopyOffer}
        heading="Choose the physical format after preview"
        intro={`Preview the artwork first, then decide whether this moment should arrive as an unframed poster or a ready-to-hang framed print. ${shippingTagSentence}`}
        sourcePrefix="poster-format"
      />

      <FramedProofSection
        heading="Poster design on screen, framed result on the wall"
        intro={`Use the poster layout to approve the composition, then move into physical checkout if you want the finished piece to arrive ready to gift or display. ${shippingTagSentence}`}
        sourcePrefix="poster-proof"
      />
      <PhysicalProductGallerySection
        heading="See the poster and framed finish in real rooms"
        intro="Room mockups from current StarMapCo artwork — framed, unframed, and in-home styling."
        sourcePrefix="poster-physical-proof"
      />

      <section className="content-visibility-auto mt-6 space-y-3 rounded-3xl border border-black/5 bg-white/90 p-6 shadow-xl shadow-black/10">
        <h2 className="text-midnight text-lg font-semibold">More ways to explore</h2>
        <p className="text-sm text-neutral-800 sm:text-base">
          Start from curated hubs or jump to adjacent intent pages.
        </p>
        <div className="flex flex-wrap gap-2 text-sm font-semibold text-amber-700">
          <Link
            href="/star-map-for"
            className="rounded-full border border-amber-200/60 bg-amber-50/70 px-3 py-1.5 transition hover:border-amber-400 hover:bg-amber-100"
          >
            Occasion hub
          </Link>
          <Link
            href="/star-map-in"
            className="rounded-full border border-amber-200/60 bg-white/70 px-3 py-1.5 transition hover:border-amber-400 hover:bg-amber-50"
          >
            Location hub
          </Link>
          <Link
            href="/star-map-generator"
            className="rounded-full border border-amber-200/60 bg-white/70 px-3 py-1.5 transition hover:border-amber-400 hover:bg-amber-50"
          >
            Star map generator
          </Link>
          <Link
            href="/star-map-gallery"
            className="rounded-full border border-amber-200/60 bg-white/70 px-3 py-1.5 transition hover:border-amber-400 hover:bg-amber-50"
          >
            Star map gallery
          </Link>
          <Link
            href="/compare/starmapco-vs-the-night-sky"
            className="rounded-full border border-amber-200/60 bg-white/70 px-3 py-1.5 transition hover:border-amber-400 hover:bg-amber-50"
          >
            StarMapCo vs The Night Sky
          </Link>
        </div>
      </section>

      <section className="content-visibility-auto mt-6 rounded-3xl border border-black/5 bg-white/90 p-6 shadow-xl shadow-black/10">
        <VariantFormatLinks tone="light" />
      </section>

      <OccasionLinks />

      <section className="content-visibility-auto mt-6 space-y-4 rounded-3xl border border-black/5 bg-white/90 p-6 shadow-xl shadow-black/10">
        <h2 className="text-midnight text-lg font-semibold">Star map poster FAQ</h2>
        <div className="space-y-4 text-sm text-neutral-800 sm:text-base">
          {faqItems.map((item) => (
            <div key={item.question}>
              <h3 className="text-midnight font-semibold">{item.question}</h3>
              <p>{item.answer}</p>
            </div>
          ))}
        </div>
      </section>
      <FaqSchema items={[...faqItems]} />
      <BreadcrumbSchema items={breadcrumbs} baseUrl={siteUrl} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
    </main>
  );
}
