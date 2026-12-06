"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type {
  AdminReservationsPayload,
  AvailabilityOverride,
  AvailabilityRule,
  ClientReservation,
  ClientReview,
  PortfolioData,
  ReservationStatus,
} from "@/lib/types";
import { useTheme } from "@/components/providers/ThemeProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
  clearSessionDraft,
  scheduleSessionRestore,
  SESSION_DRAFT_KEYS,
  writeSessionDraft,
} from "@/lib/session-draft";
import { ProjectsEditor } from "./ProjectsEditor";
import { ResumeEditor } from "./ResumeEditor";
import { ContactEditor } from "./ContactEditor";
import { ReviewsModerator } from "./ReviewsModerator";
import { ReservationsManager } from "./ReservationsManager";
import {
  IconExternal,
  IconInbox,
  IconLayers,
  IconLogOut,
  IconSave,
  IconShare,
  IconShield,
  IconStar,
  IconUndo,
  IconUser,
} from "./AdminIcons";

type TabId = "projects" | "resume" | "contact" | "reviews" | "reservations";

type ToastState = {
  type: "success" | "error";
  message: string;
} | null;

export function AdminDashboard({
  initialData,
  initialReviews = [],
  initialReservationsData = { reservations: [], rules: [], overrides: [] },
}: {
  initialData: PortfolioData;
  initialReviews?: ClientReview[];
  initialReservationsData?: AdminReservationsPayload;
}) {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const [savedSnapshot, setSavedSnapshot] = useState<PortfolioData>(initialData);
  const [draft, setDraft] = useState<PortfolioData>(initialData);
  const [reviews, setReviews] = useState<ClientReview[]>(initialReviews);
  const [reservationsData, setReservationsData] =
    useState<AdminReservationsPayload>(initialReservationsData);
  const [activeTab, setActiveTab] = useState<TabId>("projects");
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const adminSessionHydratedRef = useRef(false);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedSnapshot),
    [draft, savedSnapshot]
  );

  // Restore active tab & unsaved portfolio draft across browser refresh
  useEffect(() => {
    const cancelTab = scheduleSessionRestore<TabId>(
      SESSION_DRAFT_KEYS.adminTab,
      (savedTab) => {
        if (
          savedTab === "projects" ||
          savedTab === "resume" ||
          savedTab === "contact" ||
          savedTab === "reviews" ||
          savedTab === "reservations"
        ) {
          setActiveTab(savedTab);
        }
      }
    );
    const cancelDraft = scheduleSessionRestore<PortfolioData>(
      SESSION_DRAFT_KEYS.adminPortfolio,
      (savedDraft) => {
        if (
          savedDraft &&
          typeof savedDraft === "object" &&
          savedDraft.profile &&
          Array.isArray(savedDraft.projects)
        ) {
          setDraft(savedDraft);
        }
        adminSessionHydratedRef.current = true;
      }
    );
    return () => {
      cancelTab();
      cancelDraft();
    };
  }, []);

  useEffect(() => {
    if (!adminSessionHydratedRef.current) return;
    writeSessionDraft(SESSION_DRAFT_KEYS.adminTab, activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (!adminSessionHydratedRef.current) return;
    if (isDirty) {
      writeSessionDraft(SESSION_DRAFT_KEYS.adminPortfolio, draft);
    } else {
      clearSessionDraft(SESSION_DRAFT_KEYS.adminPortfolio);
    }
  }, [draft, isDirty]);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 3200);
  };

  const handleUploadFile = async (file: File): Promise<string | null> => {
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        showToast("error", data.error || "Image upload failed.");
        return null;
      }
      showToast("success", "Image uploaded. Click Save Changes to publish.");
      return data.url;
    } catch {
      showToast("error", "Network error while uploading image.");
      return null;
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/portfolio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        data?: PortfolioData;
        error?: string;
      };

      if (res.status === 401) {
        router.push("/");
        return;
      }

      if (!res.ok || !payload.data) {
        showToast("error", payload.error || "Could not save changes.");
        return;
      }

      setSavedSnapshot(payload.data);
      setDraft(payload.data);
      clearSessionDraft(SESSION_DRAFT_KEYS.adminPortfolio);
      showToast("success", "Portfolio updated and synced to live site.");
    } catch {
      showToast("error", "Network error while saving portfolio.");
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      clearSessionDraft(SESSION_DRAFT_KEYS.adminPortfolio);
      clearSessionDraft(SESSION_DRAFT_KEYS.adminTab);
      clearSessionDraft(SESSION_DRAFT_KEYS.adminInquiries);
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  };

  const handleRefreshReviews = async () => {
    try {
      const res = await fetch("/api/admin/reviews", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/");
        return;
      }
      if (!res.ok) {
        showToast("error", "Could not load reviews.");
        return;
      }
      const data = (await res.json()) as { reviews?: ClientReview[] };
      if (Array.isArray(data.reviews)) {
        setReviews(data.reviews);
      }
    } catch {
      showToast("error", "Network error while refreshing reviews.");
    }
  };

  const handleToggleReviewVisibility = async (
    id: number,
    nextVisible: boolean
  ) => {
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible: nextVisible }),
      });
      if (res.status === 401) {
        router.push("/");
        return;
      }
      const payload = (await res.json()) as {
        ok?: boolean;
        review?: ClientReview;
        error?: string;
      };
      if (!res.ok || !payload.review) {
        showToast("error", payload.error || "Could not update review.");
        return;
      }
      setReviews((prev) =>
        prev.map((r) => (r.id === id ? payload.review! : r))
      );
      showToast(
        "success",
        nextVisible
          ? "Review is now visible on your live site."
          : "Review hidden from your live site."
      );
    } catch {
      showToast("error", "Network error while updating review.");
    }
  };

  const handleDeleteReview = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "DELETE",
      });
      if (res.status === 401) {
        router.push("/");
        return;
      }
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        showToast("error", payload.error || "Could not delete review.");
        return;
      }
      setReviews((prev) => prev.filter((r) => r.id !== id));
      showToast("success", "Review permanently deleted.");
    } catch {
      showToast("error", "Network error while deleting review.");
    }
  };

  const handleResetReviewCooldowns = async (): Promise<string | null> => {
    try {
      const res = await fetch("/api/admin/reviews/reset-cooldowns", {
        method: "POST",
      });
      if (res.status === 401) {
        router.push("/");
        return null;
      }
      const payload = (await res.json()) as {
        ok?: boolean;
        resetAt?: string;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        showToast(
          "error",
          payload.error || "Could not reset commenting cooldowns."
        );
        return null;
      }
      showToast(
        "success",
        "All account & anonymous device commenting cooldowns reset!"
      );
      return payload.resetAt ?? new Date().toISOString();
    } catch {
      showToast("error", "Network error while resetting cooldowns.");
      return null;
    }
  };

  const handleRefreshReservations = async () => {
    try {
      const res = await fetch("/api/admin/reservations", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/");
        return;
      }
      if (!res.ok) {
        showToast("error", "Could not load reservations.");
        return;
      }
      const data = (await res.json()) as AdminReservationsPayload;
      setReservationsData({
        reservations: Array.isArray(data.reservations) ? data.reservations : [],
        rules: Array.isArray(data.rules) ? data.rules : [],
        overrides: Array.isArray(data.overrides) ? data.overrides : [],
      });
    } catch {
      showToast("error", "Network error while refreshing reservations.");
    }
  };

  const handleUpdateReservation = async (
    id: number,
    patch: {
      status?: ReservationStatus;
      adminNote?: string;
      meetingUrl?: string;
      isArchived?: boolean;
    }
  ) => {
    try {
      const res = await fetch(`/api/admin/reservations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.status === 401) {
        router.push("/");
        return;
      }
      const payload = (await res.json()) as {
        ok?: boolean;
        reservation?: ClientReservation;
        error?: string;
      };
      if (!res.ok || !payload.reservation) {
        showToast("error", payload.error || "Could not update inquiry.");
        return;
      }
      setReservationsData((prev) => ({
        ...prev,
        reservations: prev.reservations.map((r) =>
          Number(r.id) === Number(id) ? payload.reservation! : r
        ),
      }));
      if (patch.isArchived === true) {
        showToast("success", "Inquiry moved to Archive.");
      } else if (patch.isArchived === false) {
        showToast("success", "Inquiry restored from Archive.");
      } else if (patch.status === "rejected") {
        showToast("success", "Inquiry marked as rejected.");
      } else {
        showToast("success", "Client inquiry updated.");
      }
      await handleRefreshReservations();
    } catch {
      showToast("error", "Network error while updating inquiry.");
    }
  };

  const handleDeleteReservation = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/reservations/${id}`, {
        method: "DELETE",
      });
      if (res.status === 401) {
        router.push("/");
        return;
      }
      const payload = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !payload.ok) {
        showToast("error", payload.error || "Could not delete inquiry.");
        return;
      }
      setReservationsData((prev) => ({
        ...prev,
        reservations: prev.reservations.filter(
          (r) => Number(r.id) !== Number(id)
        ),
      }));
      showToast("success", "Archived inquiry permanently deleted.");
      await handleRefreshReservations();
    } catch {
      showToast("error", "Network error while deleting inquiry.");
    }
  };

  const handleSaveSchedule = async (
    rules: AvailabilityRule[],
    overrides: AvailabilityOverride[]
  ) => {
    try {
      const res = await fetch("/api/admin/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules, overrides }),
      });
      if (res.status === 401) {
        router.push("/");
        return;
      }
      const payload = (await res.json()) as {
        ok?: boolean;
        rules?: AvailabilityRule[];
        overrides?: AvailabilityOverride[];
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        showToast("error", payload.error || "Could not save schedule.");
        return;
      }
      setReservationsData((prev) => ({
        ...prev,
        rules: payload.rules ?? rules,
        overrides: payload.overrides ?? overrides,
      }));
      showToast("success", "Availability schedule saved and synced live.");
    } catch {
      showToast("error", "Network error while saving schedule.");
    }
  };

  const activeQueueCount = reservationsData.reservations.filter(
    (r) =>
      !r.isArchived &&
      (r.status === "pending" ||
        r.status === "confirmed" ||
        r.status === "in_progress")
  ).length;

  const tabs: {
    id: TabId;
    label: string;
    count?: number;
    highlight?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: "projects",
      label: "Projects",
      count: draft.projects.length,
      icon: <IconLayers className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: "resume",
      label: "Resume",
      count: draft.profile.skills.length,
      icon: <IconUser className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: "contact",
      label: "Contact",
      icon: <IconShare className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: "reviews",
      label: "Reviews",
      count: reviews.length,
      icon: <IconStar className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: "reservations",
      label: "Inquiries",
      count: activeQueueCount,
      highlight: activeQueueCount > 0,
      icon: <IconInbox className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  return (
    <div className="relative min-h-screen bg-bg text-fg">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-grid opacity-45"
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="font-display text-xl sm:text-2xl tracking-wide uppercase text-fg hover:opacity-80 shrink-0"
            >
              {draft.profile.brand}
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
              <IconShield className="h-3 w-3 text-accent" />
              <span>Admin</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <span
              title={isDirty ? "Unsaved changes" : "All changes saved"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider ${
                isDirty
                  ? isLight
                    ? "border-amber-500/40 bg-amber-500/12 text-amber-800"
                    : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-line bg-surface text-muted"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDirty ? "bg-amber-500" : "bg-emerald-500"
                }`}
              />
              <span className="hidden sm:inline">
                {isDirty ? "Unsaved" : "Saved"}
              </span>
            </span>

            {isDirty && (
              <button
                type="button"
                title="Discard unsaved changes"
                aria-label="Discard unsaved changes"
                onClick={() => {
                  setDraft(savedSnapshot);
                  clearSessionDraft(SESSION_DRAFT_KEYS.adminPortfolio);
                }}
                className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-fg hover:text-fg"
              >
                <IconUndo className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !isDirty}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 sm:px-4 sm:py-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              <IconSave className="h-3.5 w-3.5" />
              <span>{saving ? "Saving..." : "Save"}</span>
            </button>

            <Link
              href="/"
              title="Open live site"
              aria-label="Open live site"
              className="inline-flex h-8 w-8 sm:h-9 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-full border border-line bg-surface font-mono text-[10px] uppercase tracking-wider text-fg transition-colors hover:border-fg"
            >
              <IconExternal className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Site</span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              title="Sign out"
              aria-label="Sign out"
              className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-red-500/60 disabled:opacity-50 ${
                isLight ? "hover:text-red-700" : "hover:text-red-300"
              }`}
            >
              <IconLogOut className="h-3.5 w-3.5" />
            </button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {/* Icon-Led Tab Bar */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex max-w-full overflow-x-auto no-scrollbar sm:inline-flex flex-nowrap items-center gap-1 rounded-full border border-line bg-surface p-1"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 sm:px-4 py-2 font-mono text-[11px] sm:text-xs uppercase tracking-wider transition-colors ${
                  active ? "text-white" : "text-muted hover:text-fg"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-active-tab"
                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-accent"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  {tab.icon}
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && (
                    <span
                      className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none ${
                        active
                          ? "bg-white/20 text-white"
                          : tab.highlight
                            ? "bg-accent/15 text-accent"
                            : "bg-surface-2 text-muted"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Editor */}
        {activeTab === "projects" && (
          <ProjectsEditor
            projects={draft.projects}
            onChange={(projects) => setDraft((prev) => ({ ...prev, projects }))}
            onUploadFile={handleUploadFile}
          />
        )}

        {activeTab === "resume" && (
          <ResumeEditor
            profile={draft.profile}
            onChange={(profile) => setDraft((prev) => ({ ...prev, profile }))}
            onUploadFile={handleUploadFile}
          />
        )}

        {activeTab === "contact" && (
          <ContactEditor
            contact={draft.profile.contact}
            onChange={(contact) =>
              setDraft((prev) => ({
                ...prev,
                profile: { ...prev.profile, contact },
              }))
            }
          />
        )}

        {activeTab === "reviews" && (
          <ReviewsModerator
            reviews={reviews}
            onToggleVisibility={handleToggleReviewVisibility}
            onDelete={handleDeleteReview}
            onRefresh={handleRefreshReviews}
            onResetCooldowns={handleResetReviewCooldowns}
          />
        )}

        {activeTab === "reservations" && (
          <ReservationsManager
            reservations={reservationsData.reservations}
            rules={reservationsData.rules}
            overrides={reservationsData.overrides}
            onRefresh={handleRefreshReservations}
            onUpdateReservation={handleUpdateReservation}
            onDeleteReservation={handleDeleteReservation}
            onSaveSchedule={handleSaveSchedule}
          />
        )}
      </main>

      {/* Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.message}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            role="status"
            className={`fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-6 sm:right-6 z-50 rounded-2xl sm:rounded-full border px-4 sm:px-5 py-3 text-center font-mono text-xs shadow-2xl backdrop-blur-md ${
              toast.type === "success"
                ? isLight
                  ? "border-emerald-500/40 bg-surface/95 text-emerald-700"
                  : "border-emerald-500/40 bg-surface/95 text-emerald-300"
                : isLight
                  ? "border-red-500/40 bg-surface/95 text-red-700"
                  : "border-red-500/40 bg-surface/95 text-red-300"
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
