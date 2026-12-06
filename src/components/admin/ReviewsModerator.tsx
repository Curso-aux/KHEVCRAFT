"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import type { ClientReview } from "@/lib/types";
import { useTheme } from "@/components/providers/ThemeProvider";
import {
  IconCheck,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconRefresh,
  IconRotateCcw,
  IconStar,
  IconTrash,
  IconUser,
  IconX,
} from "./AdminIcons";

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
      <div className="rounded-2xl border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg">
            <IconStar className="h-4 w-4 text-amber-500" />
          </span>
          <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-input px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums">
            <span className="inline-flex items-center gap-1 text-fg font-semibold">
              <IconStar className="h-3.5 w-3.5 text-amber-500" />
              {avgRating}
            </span>
            <span className="h-3 w-px bg-line" aria-hidden="true" />
            <span
              title={`${visibleCount} Visible`}
              className={`inline-flex items-center gap-1 ${
                isLight ? "text-emerald-700" : "text-emerald-300"
              }`}
            >
              <IconEye className="h-3.5 w-3.5" />
              {visibleCount}
            </span>
            <span className="h-3 w-px bg-line" aria-hidden="true" />
            <span
              title={`${hiddenCount} Hidden`}
              className={`inline-flex items-center gap-1 ${
                isLight ? "text-amber-700" : "text-amber-300"
              }`}
            >
              <IconEyeOff className="h-3.5 w-3.5" />
              {hiddenCount}
            </span>
          </div>
          {lastResetAt && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-emerald-500">
              <IconCheck className="h-3 w-3" />
              <span>Reset {formatDateTime(lastResetAt)}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={resettingCooldowns}
                title="Cancel"
                aria-label="Cancel reset"
                onClick={() => setConfirmReset(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:text-fg"
              >
                <IconX className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={resettingCooldowns}
                onClick={handleResetCooldownsClick}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-50"
              >
                <IconCheck className="h-3.5 w-3.5" />
                <span>{resettingCooldowns ? "Resetting..." : "Confirm"}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              title="Reset weekly commenting cooldowns for all accounts & anonymous devices"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-[10px] sm:text-[11px] uppercase tracking-wider transition-colors ${
                isLight
                  ? "border-amber-600/45 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20"
                  : "border-amber-500/40 bg-amber-500/12 text-amber-300 hover:bg-amber-500/20"
              }`}
            >
              <IconRotateCcw className="h-3.5 w-3.5" />
              <span>Reset Cooldowns</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh reviews"
            aria-label="Refresh reviews"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-2 text-fg hover:border-fg disabled:opacity-50"
          >
            <IconRefresh
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-line bg-surface p-1">
        {(
          [
            { id: "all", label: "All", count: reviews.length, icon: null },
            {
              id: "visible",
              label: "Visible",
              count: visibleCount,
              icon: <IconEye className="h-3.5 w-3.5" />,
            },
            {
              id: "hidden",
              label: "Hidden",
              count: hiddenCount,
              icon: <IconEyeOff className="h-3.5 w-3.5" />,
            },
          ] as {
            id: FilterMode;
            label: string;
            count: number;
            icon: React.ReactNode;
          }[]
        ).map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                active
                  ? "bg-fg text-bg font-medium"
                  : "text-muted hover:text-fg"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              <span className="tabular-nums opacity-75">{item.count}</span>
            </button>
          );
        })}
      </div>

      {/* Reviews List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-10 text-center space-y-1.5">
          <IconStar className="mx-auto h-6 w-6 text-muted/60" />
          <p className="text-sm font-medium text-fg">No reviews</p>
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-medium text-fg">
                          {review.authorName}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                            review.isVisible
                              ? isLight
                                ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700"
                                : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                              : isLight
                                ? "border-amber-500/40 bg-amber-500/12 text-amber-800"
                                : "border-amber-500/35 bg-amber-500/10 text-amber-300"
                          }`}
                        >
                          {review.isVisible ? (
                            <IconEye className="h-3 w-3" />
                          ) : (
                            <IconEyeOff className="h-3 w-3" />
                          )}
                          <span>{review.isVisible ? "Visible" : "Hidden"}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                          <IconUser className="h-3 w-3" />
                          <span>
                            {review.isAnonymous
                              ? "Anon"
                              : review.authProvider === "google"
                                ? "Google"
                                : "Client"}
                          </span>
                        </span>
                        {review.originalComment && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                            <IconEdit className="h-3 w-3" />
                            <span>Edited</span>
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
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggle(review)}
                      title={review.isVisible ? "Hide review" : "Show review"}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider transition-colors disabled:opacity-50 ${
                        review.isVisible
                          ? isLight
                            ? "border-amber-500/45 text-amber-800 hover:bg-amber-500/10"
                            : "border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                          : isLight
                            ? "border-emerald-500/45 text-emerald-700 hover:bg-emerald-500/10"
                            : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                      }`}
                    >
                      {review.isVisible ? (
                        <IconEyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <IconEye className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isBusy ? "..." : review.isVisible ? "Hide" : "Show"}
                      </span>
                    </button>

                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          title="Cancel"
                          aria-label="Cancel delete"
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:text-fg"
                        >
                          <IconX className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(review.id)}
                          className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 font-mono text-[10px] uppercase text-white hover:bg-red-500 disabled:opacity-50"
                        >
                          <IconCheck className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        title="Delete review"
                        aria-label="Delete review"
                        onClick={() => setConfirmDeleteId(review.id)}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-500/40 hover:bg-red-500/10 disabled:opacity-50 ${
                          isLight ? "text-red-700" : "text-red-400"
                        }`}
                      >
                        <IconTrash className="h-3.5 w-3.5" />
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
                      className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg"
                    >
                      <IconRotateCcw className="h-3 w-3" />
                      <span>
                        {expandedOriginals[review.id]
                          ? "Hide original"
                          : "Original"}
                      </span>
                    </button>

                    {expandedOriginals[review.id] && (
                      <div className="mt-2 rounded-xl border border-dashed border-line-strong bg-input/70 p-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                            Original
                          </span>
                          {review.originalRating !== null &&
                            review.originalRating !== review.rating && (
                              <span className="font-mono text-[10px] text-amber-500">
                                {review.originalRating}★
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
