import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  extractRequestMeta,
  notifyOwnerAdminAccessAttempt,
} from "@/lib/owner-notifications";
import { readPortfolioData } from "@/lib/portfolio-store";
import { readAllReviewsAdmin } from "@/lib/reviews-store";
import { readAllReservationsAdmin } from "@/lib/reservations-store";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Owner Console — KHEVCRAFT",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    const reqHeaders = await headers();
    const isPrefetch =
      Boolean(reqHeaders.get("next-router-prefetch")) ||
      reqHeaders.get("purpose") === "prefetch" ||
      reqHeaders.get("sec-purpose") === "prefetch";

    if (!isPrefetch) {
      const meta = extractRequestMeta(reqHeaders);
      await notifyOwnerAdminAccessAttempt({
        kind: "direct_url",
        ip: meta.ip,
        userAgent: meta.userAgent,
        country: meta.country,
        detail: "Direct visit to /admin without an active admin session",
      });
    }
    redirect("/");
  }

  const [data, reviewsData, reservationsData] = await Promise.all([
    readPortfolioData({ includeDrafts: true }),
    readAllReviewsAdmin(),
    readAllReservationsAdmin(),
  ]);

  return (
    <AdminDashboard
      initialData={data}
      initialReviews={reviewsData.reviews}
      initialReservationsData={reservationsData}
    />
  );
}
