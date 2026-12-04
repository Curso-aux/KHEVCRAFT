import { Navbar } from "@/components/ui/Navbar";
import { HeroSplit } from "@/components/sections/HeroSplit";
import { ResumeSection } from "@/components/sections/ResumeSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { PortfolioProvider } from "@/components/providers/PortfolioProvider";
import { OwnerPortalTrigger } from "@/components/admin/OwnerPortalTrigger";
import { getCachedPortfolioData } from "@/lib/portfolio-store";

export default async function Home() {
  const data = await getCachedPortfolioData();

  return (
    <PortfolioProvider data={data}>
      <Navbar />
      <main className="flex-1">
        <HeroSplit />
        <ResumeSection />
        <ContactSection />
      </main>
      <OwnerPortalTrigger />
    </PortfolioProvider>
  );
}
