import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/auth";
import { readPortfolioData } from "@/lib/portfolio-store";
import { readAllReviewsAdmin } from "@/lib/reviews-store";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Owner Console — KHEVCRAFT",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    redirect("/");
  }

  const [data, reviewsData] = await Promise.all([
    readPortfolioData({ includeDrafts: true }),
    readAllReviewsAdmin(),
  ]);

  return (
    <AdminDashboard
      initialData={data}
      initialReviews={reviewsData.reviews}
    />
  );
}
