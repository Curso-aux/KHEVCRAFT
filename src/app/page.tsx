import { headers } from "next/headers";
import { Navbar } from "@/components/ui/Navbar";
import { HeroSplit } from "@/components/sections/HeroSplit";
import { ResumeSection } from "@/components/sections/ResumeSection";
import { ReviewsSection } from "@/components/sections/ReviewsSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { PortfolioProvider } from "@/components/providers/PortfolioProvider";
import { OwnerPortalTrigger } from "@/components/admin/OwnerPortalTrigger";
import { readPortfolioData } from "@/lib/portfolio-store";
import {
  readPublicReviews,
  readReviewerCooldownState,
} from "@/lib/reviews-store";
import {
  hashClientIp,
  hashDeviceToken,
  readVerifiedDeviceToken,
} from "@/lib/device-token";
import { getSupabaseEnv } from "@/lib/env";
import { getVerifiedReviewer } from "@/lib/supabase-auth";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  // Kick off public data fetches immediately so they run in parallel with cookie/cooldown checks
  const portfolioPromise = readPortfolioData();
  const baseReviewsPromise = readPublicReviews();

  const [verifiedReviewer, deviceToken, hdrs, params] = await Promise.all([
    getVerifiedReviewer(),
    readVerifiedDeviceToken(),
    headers(),
    searchParams,
  ]);

  const rawIp =
    hdrs.get("cf-connecting-ip")?.trim() ||
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip")?.trim() ||
    "";

  const [data, baseReviewsData, cooldownState] = await Promise.all([
    portfolioPromise,
    baseReviewsPromise,
    readReviewerCooldownState({
      userId: verifiedReviewer?.userId ?? null,
      deviceHash: hashDeviceToken(deviceToken),
      ipHash: hashClientIp(rawIp),
    }),
  ]);

  const editableSet =
    cooldownState.editableReviewIds.length > 0
      ? new Set(cooldownState.editableReviewIds)
      : null;

  const reviewsData = editableSet
    ? {
        ...baseReviewsData,
        reviews: baseReviewsData.reviews.map((r) => ({
          ...r,
          canEdit: editableSet.has(r.id),
        })),
      }
    : baseReviewsData;

  const initialReviewer = verifiedReviewer
    ? {
        name: verifiedReviewer.name,
        avatarUrl: verifiedReviewer.avatarUrl,
      }
    : null;

  const { supabaseUrl, supabasePublishableKey } = getSupabaseEnv();

  return (
    <PortfolioProvider data={data}>
      <Navbar />
      <main className="flex-1">
        <HeroSplit />
        <ResumeSection />
        <ReviewsSection
          initialData={reviewsData}
          initialReviewer={initialReviewer}
          initialCooldown={cooldownState}
          initialAuthError={params.auth_error === "google"}
          supabaseUrl={supabaseUrl}
          supabasePublishableKey={supabasePublishableKey}
        />
        <ContactSection />
      </main>
      <OwnerPortalTrigger />
    </PortfolioProvider>
  );
}
