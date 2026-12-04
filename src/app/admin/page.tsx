import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { readPortfolioData } from "@/lib/portfolio-store";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const metadata: Metadata = {
  title: "Owner Console — KHEVCRAFT",
  robots: { index: false, follow: false },
};

async function AdminGate() {
  await connection();
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    redirect("/");
  }

  const data = await readPortfolioData();
  return <AdminDashboard initialData={data} />;
}

function AdminLoadingShell() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg text-fg">
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted">
        Verifying Owner Session...
      </p>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoadingShell />}>
      <AdminGate />
    </Suspense>
  );
}
