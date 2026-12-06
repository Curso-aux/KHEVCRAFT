import { Navbar } from "@/components/ui/Navbar";
import { HeroSplit } from "@/components/sections/HeroSplit";
import { ResumeSection } from "@/components/sections/ResumeSection";
import { ReviewsSection } from "@/components/sections/ReviewsSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { PortfolioProvider } from "@/components/providers/PortfolioProvider";
import { OwnerPortalTrigger } from "@/components/admin/OwnerPortalTrigger";
import { readPortfolioData } from "@/lib/portfolio-store";
import { readPublicReviews } from "@/lib/reviews-store";
import { getSupabaseEnv } from "@/lib/env";
import { getVerifiedReviewer } from "@/lib/supabase-auth";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  const [data, reviewsData, verifiedReviewer, params] = await Promise.all([
    readPortfolioData(),
    readPublicReviews(),
    getVerifiedReviewer(),
    searchParams,
  ]);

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
