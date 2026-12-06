"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import type { ClientReview } from "@/lib/types";
import { useTheme } from "@/components/providers/ThemeProvider";

type FilterMode = "all" | "visible" | "hidden";

type ReviewsModeratorProps = {
  reviews: ClientReview[];
  onToggleVisibility: (id: number, nextVisible: boolean) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onRefresh: () => Promise<void>;
  onResetCooldowns: () => Promise<string | null>;
};

function StarRow({ rating }: { rating: number }) {
  return (
    <div
      className="flex items-center gap-0.5 text-amber-500"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          viewBox="0 0 24 24"
          fill={star <= rating ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
          className="h-3.5 w-3.5"
        >
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </div>
  );
}

function AdminAvatar({
  name,
  avatarUrl,
  isAnonymous,
}: {
  name: string;
  avatarUrl: string;
  isAnonymous: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (isAnonymous) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-muted font-mono text-xs">
        ?
      </div>
    );
  }

  if (avatarUrl && !failed) {
    return (
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-line bg-bg">
        <Image
          src={avatarUrl}
          alt={name}
          fill
          unoptimized
          referrerPolicy="no-referrer"
          sizes="40px"
          onError={() => setFailed(true)}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 font-mono text-xs text-fg/80">
      {(name[0] || "C").toUpperCase()}
    </div>
  );
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ReviewsModerator({
  reviews,
  onToggleVisibility,
  onDelete,
  onRefresh,
  onResetCooldowns,
}: ReviewsModeratorProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const [filter, setFilter] = useState<FilterMode>("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resettingCooldowns, setResettingCooldowns] = useState(false);
  const [lastResetAt, setLastResetAt] = useState<string | null>(null);
  const [expandedOriginals, setExpandedOriginals] = useState<
    Record<number, boolean>
  >({});

  const visibleCount = useMemo(
    () => reviews.filter((r) => r.isVisible).length,
    [reviews]
  );
  const hiddenCount = reviews.length - visibleCount;

  const avgRating = useMemo(() => {
    const visible = reviews.filter((r) => r.isVisible);
    if (visible.length === 0) return "—";
    const sum = visible.reduce((acc, r) => acc + r.rating, 0);
    return (sum / visible.length).toFixed(1);
  }, [reviews]);

  const filtered = useMemo(() => {
    if (filter === "visible") return reviews.filter((r) => r.isVisible);
    if (filter === "hidden") return reviews.filter((r) => !r.isVisible);
    return reviews;
  }, [reviews, filter]);

  const handleToggle = async (review: ClientReview) => {
    if (busyId !== null) return;
    setBusyId(review.id);
    try {
      await onToggleVisibility(review.id, !review.isVisible);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (busyId !== null) return;
    setBusyId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleResetCooldownsClick = async () => {
    if (resettingCooldowns) return;
    setResettingCooldowns(true);
    try {
      const ts = await onResetCooldowns();
      if (ts) {
        setLastResetAt(ts);
        setConfirmReset(false);
      }
    } finally {
      setResettingCooldowns(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary & Controls Bar */}
      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted mb-1">
            Client Ratings &amp; Comment Moderation
          </p>
          <p className="text-xs sm:text-sm text-muted">
            Hide comments to archive them off the public site, reset all weekly
            commenting cooldowns (accounts &amp; anonymous devices), or delete
            spam.
          </p>
          {lastResetAt && (
            <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-emerald-500">
              Cooldowns reset: {formatDateTime(lastResetAt)}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-3 rounded-full border border-line bg-input px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums">
            <span>Avg: {avgRating}★</span>
            <span className="h-3 w-px bg-line" aria-hidden="true" />
            <span className={isLight ? "text-emerald-700" : "text-emerald-300"}>
              {visibleCount} Visible
            </span>
            <span className="h-3 w-px bg-line" aria-hidden="true" />
            <span className={isLight ? "text-amber-700" : "text-amber-300"}>
              {hiddenCount} Hidden
            </span>
          </div>

          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={resettingCooldowns}
                onClick={() => setConfirmReset(false)}
                className="rounded-full border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resettingCooldowns}
                onClick={handleResetCooldownsClick}
                className="rounded-full bg-accent px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-50"
              >
                {resettingCooldowns ? "Resetting..." : "Confirm Reset All"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className={`rounded-full border px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                isLight
                  ? "border-amber-600/45 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20"
                  : "border-amber-500/40 bg-amber-500/12 text-amber-300 hover:bg-amber-500/20"
              }`}
            >
              Reset Cooldowns
            </button>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="rounded-full border border-line bg-surface-2 px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-fg hover:border-fg disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-line bg-surface p-1">
        {(
          [
            { id: "all", label: `All (${reviews.length})` },
            { id: "visible", label: `Visible (${visibleCount})` },
            { id: "hidden", label: `Hidden (${hiddenCount})` },
          ] as { id: FilterMode; label: string }[]
        ).map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                active
                  ? "bg-fg text-bg font-medium"
                  : "text-muted hover:text-fg"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Reviews List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-10 text-center">
          <p className="text-sm font-medium text-fg">
            No reviews in this view
          </p>
          <p className="mt-1 text-xs text-muted">
            Client ratings submitted on your portfolio will appear here for
            moderation.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((review) => {
            const isBusy = busyId === review.id;
            const isConfirming = confirmDeleteId === review.id;

            return (
              <div
                key={review.id}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                  review.isVisible
                    ? "border-line bg-surface"
                    : "border-amber-500/35 bg-surface/70 opacity-90"
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <AdminAvatar
                      name={review.authorName}
                      avatarUrl={review.avatarUrl}
                      isAnonymous={review.isAnonymous}
                    />

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-fg">
                          {review.authorName}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                            review.isVisible
                              ? isLight
                                ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700"
                                : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                              : isLight
                                ? "border-amber-500/40 bg-amber-500/12 text-amber-800"
                                : "border-amber-500/35 bg-amber-500/10 text-amber-300"
                          }`}
                        >
                          {review.isVisible ? "Visible" : "Hidden"}
                        </span>
                        <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                          {review.isAnonymous
                            ? "Anonymous"
                            : review.authProvider === "google"
                              ? "Google PFP"
                              : "Client"}
                        </span>
                        {review.originalComment && (
                          <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                            Edited
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted">
                        <StarRow rating={review.rating} />
                        {review.authorRole && <span>· {review.authorRole}</span>}
                        <span>· {formatDateTime(review.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Moderation Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggle(review)}
                      className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors disabled:opacity-50 ${
                        review.isVisible
                          ? isLight
                            ? "border-amber-500/45 text-amber-800 hover:bg-amber-500/10"
                            : "border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                          : isLight
                            ? "border-emerald-500/45 text-emerald-700 hover:bg-emerald-500/10"
                            : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                      }`}
                    >
                      {isBusy
                        ? "Updating..."
                        : review.isVisible
                          ? "Hide"
                          : "Unhide"}
                    </button>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-full border border-line px-3 py-1.5 font-mono text-[11px] uppercase text-muted hover:text-fg"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(review.id)}
                          className="rounded-full bg-red-600 px-3 py-1.5 font-mono text-[11px] uppercase text-white hover:bg-red-500 disabled:opacity-50"
                        >
                          Confirm Delete
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(review.id)}
                        className={`rounded-full border border-red-500/40 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider hover:bg-red-500/10 disabled:opacity-50 ${
                          isLight ? "text-red-700" : "text-red-400"
                        }`}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-3 rounded-xl border border-line bg-input p-3.5 text-sm leading-relaxed text-fg/90 whitespace-pre-line break-words">
                  {review.comment}
                </p>

                {review.originalComment && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedOriginals((prev) => ({
                          ...prev,
                          [review.id]: !prev[review.id],
                        }))
                      }
                      className="font-mono text-[10px] uppercase tracking-wider text-muted underline decoration-line-strong underline-offset-4 hover:text-fg"
                    >
                      {expandedOriginals[review.id]
                        ? "Hide original comment"
                        : "See original comment"}
                    </button>

                    {expandedOriginals[review.id] && (
                      <div className="mt-2 rounded-xl border border-dashed border-line-strong bg-input/70 p-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                            Original Comment
                          </span>
                          {review.originalRating !== null &&
                            review.originalRating !== review.rating && (
                              <span className="font-mono text-[10px] text-amber-500">
                                Originally rated {review.originalRating}★
                              </span>
                            )}
                        </div>
                        <p className="text-xs leading-relaxed text-muted whitespace-pre-line break-words">
                          {review.originalComment}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
