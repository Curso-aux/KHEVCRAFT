"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useTheme } from "@/components/providers/ThemeProvider";
import {
  DAY_NAMES_FULL,
  DEFAULT_TIME_SLOTS,
  formatFriendlyDate,
  formatSlotTime12h,
  formatTimeRange12h,
  getManilaTodayDateString,
} from "@/lib/schedule-utils";
import {
  formatFileSize,
  getAttachmentBadgeLabel,
  INPUT_LIMITS,
  isPdfFilename,
  RESERVATION_CATEGORIES,
} from "@/lib/validation";
import {
  scheduleSessionRestore,
  SESSION_DRAFT_KEYS,
  writeSessionDraft,
} from "@/lib/session-draft";
import type {
  AvailabilityOverride,
  AvailabilityRule,
  ClientReservation,
  ReservationStatus,
} from "@/lib/types";

type SubView = "queue" | "schedule";
type StatusFilter =
  | "active"
  | "pending"
  | "confirmed"
  | "completed"
  | "rejected"
  | "cancelled"
  | "all"
  | "archived";
type FileFilter = "all" | "with_file" | "no_file";
type SortOrder = "slot_asc" | "slot_desc" | "newest" | "oldest";

type ReservationsManagerProps = {
  reservations: ClientReservation[];
  rules: AvailabilityRule[];
  overrides: AvailabilityOverride[];
  onRefresh: () => Promise<void>;
  onUpdateReservation: (
    id: number,
    patch: {
      status?: ReservationStatus;
      adminNote?: string;
      meetingUrl?: string;
      isArchived?: boolean;
    }
  ) => Promise<void>;
  onDeleteReservation: (id: number) => Promise<void>;
  onSaveSchedule: (
    rules: AvailabilityRule[],
    overrides: AvailabilityOverride[]
  ) => Promise<void>;
};

function AdminClientAvatar({
  name,
  avatarUrl,
}: {
  name: string;
  avatarUrl: string;
}) {
  const [failed, setFailed] = useState(false);

  if (avatarUrl && !failed) {
    return (
      <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-line bg-bg">
        <Image
          src={avatarUrl}
          alt={name}
          fill
          unoptimized
          referrerPolicy="no-referrer"
          sizes="44px"
          onError={() => setFailed(true)}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 font-mono text-xs font-semibold text-fg">
      {(name[0] || "C").toUpperCase()}
    </div>
  );
}

export function ReservationsManager({
  reservations,
  rules,
  overrides,
  onRefresh,
  onUpdateReservation,
  onDeleteReservation,
  onSaveSchedule,
}: ReservationsManagerProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";

  const [subView, setSubView] = useState<SubView>("queue");
  const [filter, setFilter] = useState<StatusFilter>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [fileFilter, setFileFilter] = useState<FileFilter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("slot_asc");
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Per-reservation draft notes & meeting URLs
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [urlDrafts, setUrlDrafts] = useState<Record<number, string>>({});

  // Editable schedule state
  const [draftRules, setDraftRules] = useState<AvailabilityRule[]>(rules);
  const [draftOverrides, setDraftOverrides] =
    useState<AvailabilityOverride[]>(overrides);
  const [newBlockDate, setNewBlockDate] = useState<string>(() =>
    getManilaTodayDateString()
  );
  const [newBlockReason, setNewBlockReason] = useState<string>("");
  const [savingSchedule, setSavingSchedule] = useState(false);
  const inquiriesHydratedRef = useRef(false);

  // Restore & persist Admin inquiry reply drafts, filters, and blocked-date form across refresh
  useEffect(() => {
    type AdminInquiriesDraft = {
      subView?: SubView;
      filter?: StatusFilter;
      searchQuery?: string;
      categoryFilter?: string;
      dateFilter?: string;
      fileFilter?: FileFilter;
      sortOrder?: SortOrder;
      noteDrafts?: Record<number, string>;
      urlDrafts?: Record<number, string>;
      newBlockDate?: string;
      newBlockReason?: string;
    };
    return scheduleSessionRestore<AdminInquiriesDraft>(
      SESSION_DRAFT_KEYS.adminInquiries,
      (draft) => {
        if (draft) {
          if (draft.subView === "queue" || draft.subView === "schedule") {
            setSubView(draft.subView);
          }
          if (
            draft.filter === "active" ||
            draft.filter === "pending" ||
            draft.filter === "confirmed" ||
            draft.filter === "completed" ||
            draft.filter === "rejected" ||
            draft.filter === "cancelled" ||
            draft.filter === "all" ||
            draft.filter === "archived"
          ) {
            setFilter(draft.filter);
          }
          if (typeof draft.searchQuery === "string") {
            setSearchQuery(draft.searchQuery);
          }
          if (typeof draft.categoryFilter === "string") {
            setCategoryFilter(draft.categoryFilter);
          }
          if (typeof draft.dateFilter === "string") {
            setDateFilter(draft.dateFilter);
          }
          if (
            draft.fileFilter === "all" ||
            draft.fileFilter === "with_file" ||
            draft.fileFilter === "no_file"
          ) {
            setFileFilter(draft.fileFilter);
          }
          if (
            draft.sortOrder === "slot_asc" ||
            draft.sortOrder === "slot_desc" ||
            draft.sortOrder === "newest" ||
            draft.sortOrder === "oldest"
          ) {
            setSortOrder(draft.sortOrder);
          }
          if (draft.noteDrafts && typeof draft.noteDrafts === "object") {
            setNoteDrafts(draft.noteDrafts);
          }
          if (draft.urlDrafts && typeof draft.urlDrafts === "object") {
            setUrlDrafts(draft.urlDrafts);
          }
          if (typeof draft.newBlockDate === "string" && draft.newBlockDate) {
            setNewBlockDate(draft.newBlockDate);
          }
          if (typeof draft.newBlockReason === "string") {
            setNewBlockReason(
              draft.newBlockReason.slice(
                0,
                INPUT_LIMITS.availabilityOverrideReasonMax
              )
            );
          }
        }
        inquiriesHydratedRef.current = true;
      }
    );
  }, []);

  useEffect(() => {
    if (!inquiriesHydratedRef.current) return;
    writeSessionDraft(SESSION_DRAFT_KEYS.adminInquiries, {
      subView,
      filter,
      searchQuery,
      categoryFilter,
      dateFilter,
      fileFilter,
      sortOrder,
      noteDrafts,
      urlDrafts,
      newBlockDate,
      newBlockReason,
    });
  }, [
    subView,
    filter,
    searchQuery,
    categoryFilter,
    dateFilter,
    fileFilter,
    sortOrder,
    noteDrafts,
    urlDrafts,
    newBlockDate,
    newBlockReason,
  ]);

  const counts = useMemo(() => {
    let inProgress = 0;
    let confirmed = 0;
    let pending = 0;
    let completed = 0;
    let rejected = 0;
    let cancelled = 0;
    let archived = 0;
    let nonArchivedTotal = 0;
    for (const r of reservations) {
      if (r.isArchived) {
        archived++;
        continue;
      }
      nonArchivedTotal++;
      if (r.status === "in_progress") inProgress++;
      else if (r.status === "confirmed") confirmed++;
      else if (r.status === "pending") pending++;
      else if (r.status === "completed") completed++;
      else if (r.status === "rejected") rejected++;
      else if (r.status === "cancelled") cancelled++;
    }
    return {
      active: inProgress + confirmed + pending,
      inProgress,
      confirmed,
      pending,
      completed,
      rejected,
      cancelled,
      nonArchivedTotal,
      archived,
    };
  }, [reservations]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(RESERVATION_CATEGORIES);
    for (const r of reservations) {
      if (r.projectCategory) set.add(r.projectCategory);
    }
    return Array.from(set);
  }, [reservations]);

  const hasSecondaryFilters = Boolean(
    searchQuery.trim() ||
      categoryFilter !== "all" ||
      dateFilter ||
      fileFilter !== "all" ||
      sortOrder !== "slot_asc"
  );

  const resetSecondaryFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setDateFilter("");
    setFileFilter("all");
    setSortOrder("slot_asc");
  };

  const tabItems = useMemo(() => {
    if (filter === "archived") {
      return reservations.filter((r) => r.isArchived);
    }
    const visible = reservations.filter((r) => !r.isArchived);
    if (filter === "active") {
      return visible.filter(
        (r) =>
          r.status === "in_progress" ||
          r.status === "confirmed" ||
          r.status === "pending"
      );
    }
    if (filter === "all") return visible;
    return visible.filter((r) => r.status === filter);
  }, [reservations, filter]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tabItems.filter((r) => {
      if (categoryFilter !== "all" && r.projectCategory !== categoryFilter) {
        return false;
      }
      if (dateFilter && r.slotDate !== dateFilter) {
        return false;
      }
      if (fileFilter === "with_file" && !r.attachmentName) {
        return false;
      }
      if (fileFilter === "no_file" && Boolean(r.attachmentName)) {
        return false;
      }
      if (q) {
        const haystack = [
          r.clientName,
          r.clientEmail,
          r.projectTitle,
          r.projectDetails,
          r.projectCategory,
          r.contactHandle,
          r.attachmentName,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortOrder === "slot_asc") {
        return `${a.slotDate} ${a.slotTime}`.localeCompare(
          `${b.slotDate} ${b.slotTime}`
        );
      }
      if (sortOrder === "slot_desc") {
        return `${b.slotDate} ${b.slotTime}`.localeCompare(
          `${a.slotDate} ${a.slotTime}`
        );
      }
      if (sortOrder === "newest") {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return a.createdAt.localeCompare(b.createdAt);
    });
    return sorted;
  }, [tabItems, searchQuery, categoryFilter, dateFilter, fileFilter, sortOrder]);

  const allSlotsList = useMemo(() => {
    const set = new Set<string>(DEFAULT_TIME_SLOTS);
    for (const r of draftRules) set.add(r.slotTime);
    return Array.from(set).sort();
  }, [draftRules]);

  const isSlotEnabled = (dow: number, slotTime: string) =>
    draftRules.some(
      (r) => r.dayOfWeek === dow && r.slotTime === slotTime && r.isActive
    );

  const toggleSlot = (dow: number, slotTime: string) => {
    setDraftRules((prev) => {
      const idx = prev.findIndex(
        (r) => r.dayOfWeek === dow && r.slotTime === slotTime
      );
      if (idx >= 0) {
        return prev.map((r, i) =>
          i === idx ? { ...r, isActive: !r.isActive } : r
        );
      }
      return [...prev, { dayOfWeek: dow, slotTime, isActive: true }];
    });
  };

  const toggleWholeDay = (dow: number) => {
    const anyActive = allSlotsList.some((t) => isSlotEnabled(dow, t));
    const targetSlots = ["10:00", "13:00", "15:00", "17:00", "19:00"];
    setDraftRules((prev) => {
      const withoutDay = prev.filter((r) => r.dayOfWeek !== dow);
      if (anyActive) {
        return [
          ...withoutDay,
          ...targetSlots.map((slotTime) => ({
            dayOfWeek: dow,
            slotTime,
            isActive: false,
          })),
        ];
      }
      return [
        ...withoutDay,
        ...targetSlots.map((slotTime) => ({
          dayOfWeek: dow,
          slotTime,
          isActive: true,
        })),
      ];
    });
  };

  const addBlockedDate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlockDate) return;
    setDraftOverrides((prev) => {
      const filteredPrev = prev.filter((o) => o.overrideDate !== newBlockDate);
      return [
        ...filteredPrev,
        {
          overrideDate: newBlockDate,
          isBlocked: true,
          reason: newBlockReason
            .trim()
            .slice(0, INPUT_LIMITS.availabilityOverrideReasonMax),
        },
      ].sort((a, b) => a.overrideDate.localeCompare(b.overrideDate));
    });
    setNewBlockReason("");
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

  const handleStatusChange = async (
    reservation: ClientReservation,
    nextStatus: ReservationStatus
  ) => {
    if (busyId !== null) return;
    setBusyId(reservation.id);
    try {
      await onUpdateReservation(reservation.id, {
        status: nextStatus,
        adminNote: noteDrafts[reservation.id] ?? reservation.adminNote,
        meetingUrl: urlDrafts[reservation.id] ?? reservation.meetingUrl,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveNoteOnly = async (reservation: ClientReservation) => {
    if (busyId !== null) return;
    setBusyId(reservation.id);
    try {
      await onUpdateReservation(reservation.id, {
        status: reservation.status,
        adminNote: noteDrafts[reservation.id] ?? reservation.adminNote,
        meetingUrl: urlDrafts[reservation.id] ?? reservation.meetingUrl,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleArchiveToggle = async (
    reservation: ClientReservation,
    nextArchived: boolean
  ) => {
    if (busyId !== null) return;
    setBusyId(reservation.id);
    setConfirmDeleteId(null);
    try {
      await onUpdateReservation(reservation.id, {
        isArchived: nextArchived,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (busyId !== null) return;
    setBusyId(id);
    try {
      await onDeleteReservation(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveScheduleClick = async () => {
    if (savingSchedule) return;
    setSavingSchedule(true);
    try {
      await onSaveSchedule(draftRules, draftOverrides);
    } finally {
      setSavingSchedule(false);
    }
  };

  const badgeTone = (status: ReservationStatus) => {
    if (status === "in_progress") {
      return isLight
        ? "border-emerald-600/35 bg-emerald-500/12 text-emerald-800"
        : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
    }
    if (status === "confirmed") {
      return isLight
        ? "border-sky-600/35 bg-sky-500/12 text-sky-800"
        : "border-sky-500/40 bg-sky-500/15 text-sky-300";
    }
    if (status === "pending") {
      return isLight
        ? "border-amber-600/35 bg-amber-500/12 text-amber-800"
        : "border-amber-500/40 bg-amber-500/15 text-amber-300";
    }
    if (status === "rejected") {
      return isLight
        ? "border-rose-600/35 bg-rose-500/12 text-rose-800"
        : "border-rose-500/40 bg-rose-500/15 text-rose-300";
    }
    if (status === "cancelled") {
      return isLight
        ? "border-red-500/35 bg-red-500/10 text-red-700"
        : "border-red-500/35 bg-red-500/10 text-red-300";
    }
    return "border-line bg-surface-2 text-muted";
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Sub-view Switcher + Live Queue Stats */}
      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted mb-1">
            Client Assisting, Private Briefs &amp; Availability
          </p>
          <p className="text-xs sm:text-sm text-muted">
            Manage client reservations, view private project details, send
            meeting links, and control your open schedule slots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-full border border-line bg-input p-1">
            <button
              type="button"
              onClick={() => setSubView("queue")}
              className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                subView === "queue"
                  ? "bg-fg text-bg font-medium"
                  : "text-muted hover:text-fg"
              }`}
            >
              Client Queue ({counts.active})
            </button>
            <button
              type="button"
              onClick={() => setSubView("schedule")}
              className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                subView === "schedule"
                  ? "bg-fg text-bg font-medium"
                  : "text-muted hover:text-fg"
              }`}
            >
              My Schedule
            </button>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="rounded-full border border-line bg-surface-2 px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-fg hover:border-fg disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {subView === "queue" ? (
        <div className="space-y-4">
          {/* Status & Archive Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full border border-line bg-surface p-1">
              {(
                [
                  { id: "active", label: `Active Queue (${counts.active})` },
                  { id: "pending", label: `Pending (${counts.pending})` },
                  { id: "confirmed", label: `Confirmed (${counts.confirmed})` },
                  { id: "completed", label: `Completed (${counts.completed})` },
                  { id: "rejected", label: `Rejected (${counts.rejected})` },
                  { id: "cancelled", label: `Cancelled (${counts.cancelled})` },
                  { id: "all", label: `All (${counts.nonArchivedTotal})` },
                  { id: "archived", label: `Archived (${counts.archived})` },
                ] as { id: StatusFilter; label: string }[]
              ).map((pill) => {
                const active = filter === pill.id;
                const isArchivePill = pill.id === "archived";
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setFilter(pill.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`rounded-full px-3 py-1.5 font-mono text-[10px] sm:text-[11px] uppercase tracking-wider transition-colors ${
                      active
                        ? isArchivePill
                          ? "bg-amber-600 text-white font-medium"
                          : "bg-fg text-bg font-medium"
                        : isArchivePill
                          ? isLight
                            ? "text-amber-800 hover:bg-amber-500/10"
                            : "text-amber-300 hover:bg-amber-500/10"
                          : "text-muted hover:text-fg"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <a
              href="/reserve"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"
            >
              Open Public Inquiry Page ↗
            </a>
          </div>

          {/* Multi-Criteria Search & Filter Bar */}
          <div className="rounded-2xl border border-line bg-surface p-3.5 sm:p-4 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search client name, email, project title, or notes..."
                  aria-label="Search inquiries"
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg placeholder:text-muted/60 focus:border-fg/60 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-muted hover:text-fg"
                  >
                    ×
                  </button>
                )}
              </div>

              <select
                aria-label="Filter by project category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg focus:border-fg/60 focus:outline-none"
              >
                <option value="all">All Categories</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div className="relative">
                <input
                  type="date"
                  aria-label="Filter by scheduled date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 font-mono text-xs text-fg focus:border-fg/60 focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter by attached file"
                value={fileFilter}
                onChange={(e) => setFileFilter(e.target.value as FileFilter)}
                className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg focus:border-fg/60 focus:outline-none"
              >
                <option value="all">All Attachments</option>
                <option value="with_file">With PDF / Word</option>
                <option value="no_file">No Attachment</option>
              </select>

              <select
                aria-label="Sort inquiries"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg focus:border-fg/60 focus:outline-none"
              >
                <option value="slot_asc">Schedule: Soonest</option>
                <option value="slot_desc">Schedule: Latest</option>
                <option value="newest">Submitted: Newest</option>
                <option value="oldest">Submitted: Oldest</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
              <span className="font-mono uppercase tracking-wider">
                Showing <strong className="text-fg">{filtered.length}</strong>{" "}
                of <strong className="text-fg">{tabItems.length}</strong>{" "}
                {filter === "archived" ? "archived" : "matching"} inquir
                {tabItems.length === 1 ? "y" : "ies"}
              </span>

              {hasSecondaryFilters && (
                <button
                  type="button"
                  onClick={resetSecondaryFilters}
                  className="rounded-full border border-line bg-surface-2 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {filter === "archived" && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs leading-relaxed ${
                isLight
                  ? "border-amber-600/30 bg-amber-500/8 text-amber-900"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-200"
              }`}
            >
              <strong className="font-semibold">Archive Vault:</strong> Archived
              inquiries are hidden from the public queue and their time windows
              are free for new clients. You can{" "}
              <strong>Restore</strong> any inquiry back to the queue or{" "}
              <strong>Delete Permanently</strong> below.
            </div>
          )}

          {/* Reservations List */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface px-6 py-12 text-center space-y-2">
              <p className="text-sm font-medium text-fg">
                {filter === "archived"
                  ? "Archive is empty"
                  : hasSecondaryFilters
                    ? "No inquiries match your current filters"
                    : "No client inquiries in this view"}
              </p>
              <p className="text-xs text-muted">
                {filter === "archived"
                  ? "Use the Archive button on any inquiry to safely move it here before permanent deletion."
                  : hasSecondaryFilters
                    ? "Try clearing your search, category, date, or attachment filters."
                    : "Project inquiries submitted on /reserve will appear here with their private briefs and contact details."}
              </p>
              {hasSecondaryFilters && (
                <button
                  type="button"
                  onClick={resetSecondaryFilters}
                  className="mt-2 rounded-full border border-line-strong bg-surface-2 px-4 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {filtered.map((res) => {
                const isBusy = busyId === res.id;
                const isConfirming = confirmDeleteId === res.id;
                const noteVal = noteDrafts[res.id] ?? res.adminNote;
                const urlVal = urlDrafts[res.id] ?? res.meetingUrl;
                const noteDirty =
                  noteVal !== res.adminNote || urlVal !== res.meetingUrl;

                const gmailUrl = res.clientEmail
                  ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
                      res.clientEmail
                    )}&su=${encodeURIComponent(`Re: ${res.projectTitle}`)}`
                  : "";

                return (
                  <div
                    key={res.id}
                    className={`rounded-2xl border bg-surface p-4 sm:p-5 space-y-4 ${
                      res.status === "in_progress"
                        ? "border-emerald-500/45"
                        : "border-line"
                    }`}
                  >
                    {/* Header: Client Face, Name, Slot & Status Controls */}
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex items-start gap-3 min-w-0">
                        <AdminClientAvatar
                          name={res.clientName}
                          avatarUrl={res.avatarUrl}
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-fg">
                              {res.clientName}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${badgeTone(
                                res.status
                              )}`}
                            >
                              {res.status.replace("_", " ")}
                            </span>
                            <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] text-muted">
                              {res.projectCategory}
                            </span>
                            {res.isArchived && (
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                                  isLight
                                    ? "border-amber-600/35 bg-amber-500/12 text-amber-800"
                                    : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                }`}
                              >
                                Archived
                              </span>
                            )}
                            {res.attachmentName && (
                              <span className="rounded-full border border-accent/35 bg-accent/12 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                                {getAttachmentBadgeLabel(res.attachmentName)}{" "}
                                Attached
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-fg/85">
                            {formatFriendlyDate(res.slotDate)} ·{" "}
                            {formatTimeRange12h(res.slotTime, res.slotEndTime)}{" "}
                            PHT
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                            {res.clientEmail && (
                              <a
                                href={gmailUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline decoration-line-strong underline-offset-2 hover:text-fg"
                              >
                                {res.clientEmail}
                              </a>
                            )}
                            {res.preferredChannel && (
                              <>
                                {res.clientEmail && <span>·</span>}
                                <span>{res.preferredChannel}</span>
                              </>
                            )}
                            {res.contactHandle && (
                              <>
                                {(res.clientEmail || res.preferredChannel) && (
                                  <span>·</span>
                                )}
                                <strong className="font-medium text-fg/85">
                                  {res.contactHandle}
                                </strong>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Workflow Action Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!res.isArchived ? (
                          <>
                            {res.status === "pending" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleStatusChange(res, "confirmed")
                                }
                                className={`rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                  isLight
                                    ? "border-sky-600/40 text-sky-800 hover:bg-sky-500/10"
                                    : "border-sky-500/40 text-sky-300 hover:bg-sky-500/10"
                                }`}
                              >
                                Confirm
                              </button>
                            )}
                            {(res.status === "pending" ||
                              res.status === "confirmed") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleStatusChange(res, "in_progress")
                                }
                                className={`rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                  isLight
                                    ? "border-emerald-600/40 text-emerald-800 hover:bg-emerald-500/10"
                                    : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                                }`}
                              >
                                Start Assisting
                              </button>
                            )}
                            {(res.status === "in_progress" ||
                              res.status === "confirmed") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleStatusChange(res, "completed")
                                }
                                className="rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-bg hover:opacity-90 disabled:opacity-50"
                              >
                                Mark Completed
                              </button>
                            )}
                            {res.status !== "cancelled" &&
                              res.status !== "completed" &&
                              res.status !== "rejected" && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleStatusChange(res, "cancelled")
                                    }
                                    className={`rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                      isLight
                                        ? "border-amber-600/40 text-amber-800 hover:bg-amber-500/10"
                                        : "border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                                    }`}
                                  >
                                    Cancel Slot
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleStatusChange(res, "rejected")
                                    }
                                    className={`rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                      isLight
                                        ? "border-rose-600/40 text-rose-800 hover:bg-rose-500/10"
                                        : "border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                                    }`}
                                  >
                                    Reject
                                  </button>
                                </>
                              )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleArchiveToggle(res, true)}
                              className="rounded-full border border-line-strong bg-surface-2 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg disabled:opacity-50"
                            >
                              {isBusy ? "Archiving..." : "Archive"}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleArchiveToggle(res, false)}
                              className={`rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                isLight
                                  ? "border-emerald-600/40 text-emerald-800 hover:bg-emerald-500/10"
                                  : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                              }`}
                            >
                              {isBusy ? "Restoring..." : "Restore"}
                            </button>

                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-full border border-line px-2.5 py-1.5 font-mono text-[10px] uppercase text-muted hover:text-fg"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDelete(res.id)}
                                  className="rounded-full bg-red-600 px-3 py-1.5 font-mono text-[10px] uppercase text-white hover:bg-red-500 disabled:opacity-50"
                                >
                                  Confirm Permanent Delete
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(res.id)}
                                className={`rounded-full border border-red-500/40 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider hover:bg-red-500/10 disabled:opacity-50 ${
                                  isLight ? "text-red-700" : "text-red-400"
                                }`}
                              >
                                Delete Permanently
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Private Project Brief (Admin Only) */}
                    <div className="rounded-xl border border-line bg-input p-3.5 sm:p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-fg">
                          {res.projectTitle}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                          <span>Budget: {res.budgetRange}</span>
                          <span>·</span>
                          <span>Timeline: {res.targetTimeline}</span>
                          <span>·</span>
                          <span>Channel: {res.preferredChannel}</span>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed text-fg/85 whitespace-pre-line break-words">
                        {res.projectDetails}
                      </p>
                      {res.attachmentName && (
                        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-line-strong bg-surface px-3.5 py-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 font-mono text-[10px] font-bold uppercase text-accent">
                              {getAttachmentBadgeLabel(res.attachmentName)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-fg">
                                {res.attachmentName}
                              </p>
                              <p className="font-mono text-[10px] text-muted">
                                Client Instructions / Structure
                                {res.attachmentSize > 0
                                  ? ` · ${formatFileSize(res.attachmentSize)}`
                                  : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isPdfFilename(res.attachmentName) && (
                              <a
                                href={`/api/admin/reservations/${res.id}/attachment`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-bg hover:opacity-90"
                              >
                                View PDF ↗
                              </a>
                            )}
                            <a
                              href={`/api/admin/reservations/${res.id}/attachment?download=1`}
                              className={
                                isPdfFilename(res.attachmentName)
                                  ? "rounded-full border border-line-strong bg-surface-2 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg"
                                  : "rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-bg hover:opacity-90"
                              }
                            >
                              {isPdfFilename(res.attachmentName)
                                ? "Download"
                                : "Download Word ↓"}
                            </a>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Private Client Reply & Meeting Link */}
                    <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] items-end pt-1">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-1">
                          Meeting Link (Visible only to this client)
                        </label>
                        <input
                          type="url"
                          maxLength={INPUT_LIMITS.reservationMeetingUrlMax}
                          value={urlVal}
                          onChange={(e) =>
                            setUrlDrafts((prev) => ({
                              ...prev,
                              [res.id]: e.target.value.slice(
                                0,
                                INPUT_LIMITS.reservationMeetingUrlMax
                              ),
                            }))
                          }
                          placeholder="https://meet.google.com/..."
                          className="w-full rounded-xl border border-line bg-input px-3 py-2 font-mono text-xs text-fg placeholder:text-muted/55 focus:border-fg/60 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-1">
                          Note to Client ({noteVal.length}/
                          {INPUT_LIMITS.reservationAdminNoteMax})
                        </label>
                        <input
                          type="text"
                          maxLength={INPUT_LIMITS.reservationAdminNoteMax}
                          value={noteVal}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [res.id]: e.target.value.slice(
                                0,
                                INPUT_LIMITS.reservationAdminNoteMax
                              ),
                            }))
                          }
                          placeholder="e.g. Confirmed! See you on Google Meet at 1 PM."
                          className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg placeholder:text-muted/55 focus:border-fg/60 focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={isBusy || !noteDirty}
                        onClick={() => handleSaveNoteOnly(res)}
                        className="rounded-xl bg-accent px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-40"
                      >
                        {isBusy ? "Saving..." : "Save Reply"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Schedule & Blocked Dates Manager */
        <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr] items-start">
          {/* Weekly Recurring Slot Matrix */}
          <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-fg">
                  Weekly Free Schedule (PHT · UTC+8)
                </p>
                <p className="text-xs text-muted mt-0.5">
                  Toggle which days and time slots clients can reserve.
                </p>
              </div>
              <button
                type="button"
                disabled={savingSchedule}
                onClick={handleSaveScheduleClick}
                className="rounded-full bg-accent px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-50"
              >
                {savingSchedule ? "Saving..." : "Save Schedule"}
              </button>
            </div>

            <div className="space-y-3">
              {DAY_NAMES_FULL.map((dayName, dow) => {
                const activeCount = allSlotsList.filter((t) =>
                  isSlotEnabled(dow, t)
                ).length;

                return (
                  <div
                    key={dayName}
                    className="rounded-xl border border-line bg-input p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-fg">
                          {dayName}
                        </span>
                        <span className="font-mono text-[10px] text-muted">
                          {activeCount > 0
                            ? `${activeCount} open slot${activeCount === 1 ? "" : "s"}`
                            : "Day Off"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleWholeDay(dow)}
                        className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:border-fg hover:text-fg"
                      >
                        {activeCount > 0 ? "Set Day Off" : "Enable Default"}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {allSlotsList.map((slotTime) => {
                        const active = isSlotEnabled(dow, slotTime);
                        return (
                          <button
                            key={slotTime}
                            type="button"
                            onClick={() => toggleSlot(dow, slotTime)}
                            className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                              active
                                ? "border-fg bg-fg text-bg font-medium"
                                : "border-line bg-surface text-muted hover:border-line-strong hover:text-fg"
                            }`}
                          >
                            {formatSlotTime12h(slotTime)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Specific Blocked Dates / Days Off */}
          <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-4">
            <div className="border-b border-line pb-3">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-fg">
                Blocked Dates / Days Off
              </p>
              <p className="text-xs text-muted mt-0.5">
                Block exam days, holidays, or busy dates so clients cannot book
                them. Click Save Schedule after editing.
              </p>
            </div>

            <form onSubmit={addBlockedDate} className="space-y-3">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-1">
                  Date to Block
                </label>
                <input
                  type="date"
                  value={newBlockDate}
                  onChange={(e) => setNewBlockDate(e.target.value)}
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 font-mono text-xs text-fg focus:border-fg/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase tracking-widest text-muted mb-1">
                  Reason (Optional)
                </label>
                <input
                  type="text"
                  maxLength={INPUT_LIMITS.availabilityOverrideReasonMax}
                  value={newBlockReason}
                  onChange={(e) =>
                    setNewBlockReason(
                      e.target.value.slice(
                        0,
                        INPUT_LIMITS.availabilityOverrideReasonMax
                      )
                    )
                  }
                  placeholder="e.g. Exam Week, Holiday, Personal Errand"
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg placeholder:text-muted/55 focus:border-fg/60 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-full border border-line-strong bg-surface-2 px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-fg hover:border-fg"
              >
                + Block This Date
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t border-line">
              {draftOverrides.length === 0 ? (
                <p className="text-xs text-muted py-3 text-center">
                  No specific dates blocked.
                </p>
              ) : (
                draftOverrides.map((ov) => (
                  <div
                    key={ov.overrideDate}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-input px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-fg">
                        {formatFriendlyDate(ov.overrideDate)}
                      </p>
                      {ov.reason && (
                        <p className="truncate text-[11px] text-muted">
                          {ov.reason}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftOverrides((prev) =>
                          prev.filter((o) => o.overrideDate !== ov.overrideDate)
                        )
                      }
                      className="shrink-0 font-mono text-[10px] uppercase text-red-500 hover:underline"
                    >
                      Unblock
                    </button>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              disabled={savingSchedule}
              onClick={handleSaveScheduleClick}
              className="w-full rounded-full bg-accent px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-50"
            >
              {savingSchedule ? "Saving Schedule..." : "Save Schedule Changes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
