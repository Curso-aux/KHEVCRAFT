import type { Metadata } from "next";
import { getSupabaseEnv } from "@/lib/env";
import { readPortfolioData } from "@/lib/portfolio-store";
import {
  readPublicScheduleAndQueue,
  readUserReservations,
} from "@/lib/reservations-store";
import { getVerifiedReviewer } from "@/lib/supabase-auth";
import { ReservationPortal } from "@/components/reservations/ReservationPortal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book a Consultation & Live Queue — KHEVCRAFT",
  description:
    "Check available consultation dates, join the live client queue, and submit your private project brief.",
};

export default async function ReservePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParams ? await searchParams : {};
  const authError = params.auth_error === "google";
  const { supabaseUrl, supabasePublishableKey } = getSupabaseEnv();

  const [portfolio, schedule, verifiedUser] = await Promise.all([
    readPortfolioData(),
    readPublicScheduleAndQueue(),
    getVerifiedReviewer(),
  ]);

  const myReservations = verifiedUser
    ? await readUserReservations(verifiedUser.userId)
    : [];

  return (
    <ReservationPortal
      brand={portfolio.profile.brand}
      ownerName={portfolio.profile.name}
      initialSchedule={schedule}
      initialMyReservations={myReservations}
      initialClient={
        verifiedUser
          ? {
              name: verifiedUser.name,
              avatarUrl: verifiedUser.avatarUrl,
              email: verifiedUser.email,
            }
          : null
      }
      initialAuthError={authError}
      supabaseUrl={supabaseUrl}
      supabasePublishableKey={supabasePublishableKey}
    />
  );
}
