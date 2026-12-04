"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { PortfolioData } from "@/lib/types";
import { ProjectsEditor } from "./ProjectsEditor";
import { ResumeEditor } from "./ResumeEditor";
import { ContactEditor } from "./ContactEditor";

type TabId = "projects" | "resume" | "contact";

type ToastState = {
  type: "success" | "error";
  message: string;
} | null;

export function AdminDashboard({
  initialData,
}: {
  initialData: PortfolioData;
}) {
  const router = useRouter();
  const [savedSnapshot, setSavedSnapshot] = useState<PortfolioData>(initialData);
  const [draft, setDraft] = useState<PortfolioData>(initialData);
  const [activeTab, setActiveTab] = useState<TabId>("projects");
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedSnapshot),
    [draft, savedSnapshot]
  );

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
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  };

  const tabs: { id: TabId; label: string }[] = [
    { id: "projects", label: `Projects (${draft.projects.length})` },
    { id: "resume", label: `Resume & Skills (${draft.profile.skills.length})` },
    { id: "contact", label: "Contact & Socials" },
  ];

  return (
    <div className="relative min-h-screen bg-bg text-fg">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-grid opacity-45"
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="font-display text-2xl tracking-wide uppercase text-fg hover:text-white"
            >
              {draft.profile.brand}
            </Link>
            <span className="h-4 w-px bg-line" aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
              Owner Admin Console
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-wider ${
                isDirty
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                  : "border-line bg-[#111113] text-muted"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDirty ? "bg-amber-400" : "bg-emerald-400"
                }`}
              />
              {isDirty ? "Unsaved Changes" : "All Saved"}
            </span>

            {isDirty && (
              <button
                type="button"
                onClick={() => setDraft(savedSnapshot)}
                className="rounded-full border border-line px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:border-fg hover:text-fg"
              >
                Discard
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !isDirty}
              className="rounded-full bg-accent px-5 py-2 font-mono text-[11px] uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-fg hover:border-fg"
            >
              <span>Live Site</span>
              <span aria-hidden="true">↗</span>
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-full border border-line px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-muted hover:border-red-500/60 hover:text-red-300 disabled:opacity-50"
            >
              {signingOut ? "Signing out..." : "Sign Out"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Admin sections"
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full border border-line bg-[#111113] p-1"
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
                className={`relative rounded-full px-4 py-2 font-mono text-xs uppercase tracking-wider transition-colors ${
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
                <span className="relative z-10">{tab.label}</span>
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
            className={`fixed bottom-6 right-6 z-50 rounded-full border px-5 py-3 font-mono text-xs shadow-2xl backdrop-blur-md ${
              toast.type === "success"
                ? "border-emerald-500/40 bg-[#111113]/95 text-emerald-300"
                : "border-red-500/40 bg-[#111113]/95 text-red-300"
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
