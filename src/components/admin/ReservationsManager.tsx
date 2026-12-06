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
import {
  IconArchive,
  IconBan,
  IconCalendar,
  IconCheck,
  IconClock,
  IconDownload,
  IconExternal,
  IconInbox,
  IconLink,
  IconMail,
  IconMessage,
  IconMoon,
  IconPaperclip,
  IconPhone,
  IconPlay,
  IconPlus,
  IconRefresh,
  IconRotateCcw,
  IconSave,
  IconSearch,
  IconSend,
  IconTrash,
  IconVideo,
  IconWallet,
  IconX,
} from "./AdminIcons";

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
      {/* Top Bar: Sub-view Switcher + Quick Icon Controls */}
      <div className="rounded-2xl border border-line bg-surface p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-full border border-line bg-input p-1">
          <button
            type="button"
            onClick={() => setSubView("queue")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              subView === "queue"
                ? "bg-fg text-bg font-medium"
                : "text-muted hover:text-fg"
            }`}
          >
            <IconInbox className="h-3.5 w-3.5" />
            <span>Queue</span>
            <span className="tabular-nums opacity-75">{counts.active}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView("schedule")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              subView === "schedule"
                ? "bg-fg text-bg font-medium"
                : "text-muted hover:text-fg"
            }`}
          >
            <IconCalendar className="h-3.5 w-3.5" />
            <span>Schedule</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/reserve"
            target="_blank"
            rel="noopener noreferrer"
            title="Open public /reserve page"
            aria-label="Open public inquiry page"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg"
          >
            <IconExternal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">/reserve</span>
          </a>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh inquiries"
            aria-label="Refresh inquiries"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface-2 text-fg hover:border-fg disabled:opacity-50"
          >
            <IconRefresh
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {subView === "queue" ? (
        <div className="space-y-4">
          {/* Status & Archive Filter Pills */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl sm:rounded-full border border-line bg-surface p-1">
            {(
              [
                {
                  id: "active",
                  label: "Active",
                  count: counts.active,
                  icon: <IconPlay className="h-3 w-3" />,
                },
                {
                  id: "pending",
                  label: "Pending",
                  count: counts.pending,
                  icon: <IconClock className="h-3 w-3" />,
                },
                {
                  id: "confirmed",
                  label: "Confirmed",
                  count: counts.confirmed,
                  icon: <IconCheck className="h-3 w-3" />,
                },
                {
                  id: "completed",
                  label: "Done",
                  count: counts.completed,
                  icon: <IconCheck className="h-3 w-3" />,
                },
                {
                  id: "rejected",
                  label: "Rejected",
                  count: counts.rejected,
                  icon: <IconBan className="h-3 w-3" />,
                },
                {
                  id: "cancelled",
                  label: "Cancelled",
                  count: counts.cancelled,
                  icon: <IconX className="h-3 w-3" />,
                },
                {
                  id: "all",
                  label: "All",
                  count: counts.nonArchivedTotal,
                  icon: null,
                },
                {
                  id: "archived",
                  label: "Archive",
                  count: counts.archived,
                  icon: <IconArchive className="h-3 w-3" />,
                },
              ] as {
                id: StatusFilter;
                label: string;
                count: number;
                icon: React.ReactNode;
              }[]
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
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[10px] sm:text-[11px] uppercase tracking-wider transition-colors ${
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
                  {pill.icon}
                  <span>{pill.label}</span>
                  <span className="tabular-nums opacity-75">{pill.count}</span>
                </button>
              );
            })}
          </div>

          {/* Multi-Criteria Search & Filter Bar */}
          <div className="rounded-2xl border border-line bg-surface p-3 sm:p-3.5 space-y-2.5">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
              <div className="relative">
                <IconSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  aria-label="Search inquiries"
                  className="w-full rounded-xl border border-line bg-input pl-8 pr-7 py-2 text-xs text-fg placeholder:text-muted/60 focus:border-fg/60 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-fg"
                  >
                    <IconX className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <select
                aria-label="Filter by project category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg focus:border-fg/60 focus:outline-none"
              >
                <option value="all">Category: All</option>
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
                <option value="all">Files: All</option>
                <option value="with_file">With File</option>
                <option value="no_file">No File</option>
              </select>

              <select
                aria-label="Sort inquiries"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg focus:border-fg/60 focus:outline-none"
              >
                <option value="slot_asc">Slot: Soonest</option>
                <option value="slot_desc">Slot: Latest</option>
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
              <span className="font-mono text-[10px] uppercase tracking-wider tabular-nums">
                <strong className="text-fg">{filtered.length}</strong> /{" "}
                {tabItems.length}
              </span>

              {hasSecondaryFilters && (
                <button
                  type="button"
                  onClick={resetSecondaryFilters}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg"
                >
                  <IconRotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {filter === "archived" && (
            <div
              className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                isLight
                  ? "border-amber-600/30 bg-amber-500/8 text-amber-900"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-200"
              }`}
            >
              <IconArchive className="h-4 w-4 shrink-0" />
              <span>Archive Vault · Restore or permanently delete below.</span>
            </div>
          )}

          {/* Reservations List */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface px-6 py-10 text-center space-y-2">
              {filter === "archived" ? (
                <IconArchive className="mx-auto h-6 w-6 text-muted/60" />
              ) : (
                <IconInbox className="mx-auto h-6 w-6 text-muted/60" />
              )}
              <p className="text-sm font-medium text-fg">
                {filter === "archived"
                  ? "Archive empty"
                  : hasSecondaryFilters
                    ? "No matches"
                    : "No inquiries"}
              </p>
              {hasSecondaryFilters && (
                <button
                  type="button"
                  onClick={resetSecondaryFilters}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-surface-2 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg hover:border-fg"
                >
                  <IconRotateCcw className="h-3 w-3" />
                  <span>Reset</span>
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
                    className={`rounded-2xl border bg-surface p-4 sm:p-5 space-y-3.5 ${
                      res.status === "in_progress"
                        ? "border-emerald-500/45"
                        : "border-line"
                    }`}
                  >
                    {/* Header: Client Face, Name, Slot & Icon Workflow Controls */}
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex items-start gap-3 min-w-0">
                        <AdminClientAvatar
                          name={res.clientName}
                          avatarUrl={res.avatarUrl}
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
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
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                                  isLight
                                    ? "border-amber-600/35 bg-amber-500/12 text-amber-800"
                                    : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                                }`}
                              >
                                <IconArchive className="h-3 w-3" />
                                <span>Archived</span>
                              </span>
                            )}
                            {res.attachmentName && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/12 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                                <IconPaperclip className="h-3 w-3" />
                                <span>
                                  {getAttachmentBadgeLabel(res.attachmentName)}
                                </span>
                              </span>
                            )}
                          </div>
                          <p className="inline-flex items-center gap-1.5 font-mono text-xs text-fg/85">
                            <IconCalendar className="h-3.5 w-3.5 text-muted" />
                            <span>
                              {formatFriendlyDate(res.slotDate)} ·{" "}
                              {formatTimeRange12h(res.slotTime, res.slotEndTime)}{" "}
                              PHT
                            </span>
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                            {res.clientEmail && (
                              <a
                                href={gmailUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 underline decoration-line-strong underline-offset-2 hover:text-fg"
                              >
                                <IconMail className="h-3 w-3" />
                                <span>{res.clientEmail}</span>
                              </a>
                            )}
                            {res.preferredChannel && (
                              <span className="inline-flex items-center gap-1">
                                <IconVideo className="h-3 w-3" />
                                <span>{res.preferredChannel}</span>
                              </span>
                            )}
                            {res.contactHandle && (
                              <strong className="inline-flex items-center gap-1 font-medium text-fg/85">
                                <IconPhone className="h-3 w-3 text-muted" />
                                <span>{res.contactHandle}</span>
                              </strong>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Compact Icon Workflow Action Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!res.isArchived ? (
                          <>
                            {res.status === "pending" && (
                              <button
                                type="button"
                                disabled={isBusy}
                                title="Confirm slot"
                                onClick={() =>
                                  handleStatusChange(res, "confirmed")
                                }
                                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                  isLight
                                    ? "border-sky-600/40 text-sky-800 hover:bg-sky-500/10"
                                    : "border-sky-500/40 text-sky-300 hover:bg-sky-500/10"
                                }`}
                              >
                                <IconCheck className="h-3 w-3" />
                                <span>Confirm</span>
                              </button>
                            )}
                            {(res.status === "pending" ||
                              res.status === "confirmed") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                title="Start assisting"
                                onClick={() =>
                                  handleStatusChange(res, "in_progress")
                                }
                                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                  isLight
                                    ? "border-emerald-600/40 text-emerald-800 hover:bg-emerald-500/10"
                                    : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                                }`}
                              >
                                <IconPlay className="h-3 w-3" />
                                <span>Assist</span>
                              </button>
                            )}
                            {(res.status === "in_progress" ||
                              res.status === "confirmed") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                title="Mark completed"
                                onClick={() =>
                                  handleStatusChange(res, "completed")
                                }
                                className="inline-flex items-center gap-1 rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-bg hover:opacity-90 disabled:opacity-50"
                              >
                                <IconCheck className="h-3 w-3" />
                                <span>Done</span>
                              </button>
                            )}
                            {res.status !== "cancelled" &&
                              res.status !== "completed" &&
                              res.status !== "rejected" && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    title="Cancel slot"
                                    onClick={() =>
                                      handleStatusChange(res, "cancelled")
                                    }
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                      isLight
                                        ? "border-amber-600/40 text-amber-800 hover:bg-amber-500/10"
                                        : "border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                                    }`}
                                  >
                                    <IconX className="h-3 w-3" />
                                    <span>Cancel</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    title="Reject inquiry"
                                    onClick={() =>
                                      handleStatusChange(res, "rejected")
                                    }
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                      isLight
                                        ? "border-rose-600/40 text-rose-800 hover:bg-rose-500/10"
                                        : "border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
                                    }`}
                                  >
                                    <IconBan className="h-3 w-3" />
                                    <span>Reject</span>
                                  </button>
                                </>
                              )}

                            <button
                              type="button"
                              disabled={isBusy}
                              title="Move to archive"
                              aria-label="Archive inquiry"
                              onClick={() => handleArchiveToggle(res, true)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line-strong bg-surface-2 text-fg hover:border-fg disabled:opacity-50"
                            >
                              <IconArchive className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              title="Restore to queue"
                              onClick={() => handleArchiveToggle(res, false)}
                              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider disabled:opacity-50 ${
                                isLight
                                  ? "border-emerald-600/40 text-emerald-800 hover:bg-emerald-500/10"
                                  : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                              }`}
                            >
                              <IconRotateCcw className="h-3 w-3" />
                              <span>{isBusy ? "..." : "Restore"}</span>
                            </button>

                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Cancel"
                                  aria-label="Cancel permanent delete"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:text-fg"
                                >
                                  <IconX className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDelete(res.id)}
                                  className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 font-mono text-[10px] uppercase text-white hover:bg-red-500 disabled:opacity-50"
                                >
                                  <IconTrash className="h-3 w-3" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                title="Delete permanently"
                                aria-label="Delete permanently"
                                onClick={() => setConfirmDeleteId(res.id)}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-red-500/40 hover:bg-red-500/10 disabled:opacity-50 ${
                                  isLight ? "text-red-700" : "text-red-400"
                                }`}
                              >
                                <IconTrash className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Private Project Brief (Admin Only) */}
                    <div className="rounded-xl border border-line bg-input p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-fg">
                          {res.projectTitle}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                          <span className="inline-flex items-center gap-1">
                            <IconWallet className="h-3 w-3" />
                            <span>{res.budgetRange}</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <IconClock className="h-3 w-3" />
                            <span>{res.targetTimeline}</span>
                          </span>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed text-fg/85 whitespace-pre-line break-words">
                        {res.projectDetails}
                      </p>
                      {res.attachmentName && (
                        <div className="mt-2 flex items-center justify-between gap-2.5 rounded-xl border border-line-strong bg-surface px-3 py-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 font-mono text-[10px] font-bold uppercase text-accent">
                              {getAttachmentBadgeLabel(res.attachmentName)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-fg">
                                {res.attachmentName}
                              </p>
                              {res.attachmentSize > 0 && (
                                <p className="font-mono text-[10px] text-muted">
                                  {formatFileSize(res.attachmentSize)}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isPdfFilename(res.attachmentName) && (
                              <a
                                href={`/api/admin/reservations/${res.id}/attachment`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open PDF"
                                className="inline-flex items-center gap-1 rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-bg hover:opacity-90"
                              >
                                <IconExternal className="h-3 w-3" />
                                <span>View</span>
                              </a>
                            )}
                            <a
                              href={`/api/admin/reservations/${res.id}/attachment?download=1`}
                              title="Download file"
                              aria-label="Download attachment"
                              className={
                                isPdfFilename(res.attachmentName)
                                  ? "inline-flex h-8 w-8 items-center justify-center rounded-full border border-line-strong bg-surface-2 text-fg hover:border-fg"
                                  : "inline-flex items-center gap-1 rounded-full bg-fg px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-bg hover:opacity-90"
                              }
                            >
                              <IconDownload className="h-3.5 w-3.5" />
                              {!isPdfFilename(res.attachmentName) && (
                                <span>Download</span>
                              )}
                            </a>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Private Client Reply & Meeting Link */}
                    <div className="grid gap-2.5 md:grid-cols-[1fr_1fr_auto] items-end">
                      <div>
                        <label className="mb-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted">
                          <IconLink className="h-3 w-3" />
                          <span>Meeting URL</span>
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
                        <label className="mb-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted">
                          <IconMessage className="h-3 w-3" />
                          <span>
                            Reply ({noteVal.length}/
                            {INPUT_LIMITS.reservationAdminNoteMax})
                          </span>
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
                          placeholder="Message to client..."
                          className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg placeholder:text-muted/55 focus:border-fg/60 focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={isBusy || !noteDirty}
                        onClick={() => handleSaveNoteOnly(res)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-40"
                      >
                        <IconSend className="h-3.5 w-3.5" />
                        <span>{isBusy ? "..." : "Save"}</span>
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
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg">
                  <IconCalendar className="h-4 w-4" />
                </span>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-fg">
                  Weekly Slots · PHT
                </p>
              </div>
              <button
                type="button"
                disabled={savingSchedule}
                onClick={handleSaveScheduleClick}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 font-mono text-[10px] uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-50"
              >
                <IconSave className="h-3.5 w-3.5" />
                <span>{savingSchedule ? "Saving..." : "Save"}</span>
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
                        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[10px] text-muted tabular-nums">
                          {activeCount > 0 ? (
                            <>
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              <span>{activeCount}</span>
                            </>
                          ) : (
                            <>
                              <IconMoon className="h-3 w-3" />
                              <span>Off</span>
                            </>
                          )}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleWholeDay(dow)}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:border-fg hover:text-fg"
                      >
                        {activeCount > 0 ? (
                          <>
                            <IconMoon className="h-3 w-3" />
                            <span>Off</span>
                          </>
                        ) : (
                          <>
                            <IconCheck className="h-3 w-3" />
                            <span>Open</span>
                          </>
                        )}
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
            <div className="flex items-center gap-2.5 border-b border-line pb-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg">
                <IconBan className="h-4 w-4 text-rose-500" />
              </span>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-fg">
                Blocked Dates
              </p>
            </div>

            <form onSubmit={addBlockedDate} className="space-y-3">
              <div>
                <label className="mb-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted">
                  <IconCalendar className="h-3 w-3" />
                  <span>Date</span>
                </label>
                <input
                  type="date"
                  value={newBlockDate}
                  onChange={(e) => setNewBlockDate(e.target.value)}
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 font-mono text-xs text-fg focus:border-fg/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-muted">
                  <IconMessage className="h-3 w-3" />
                  <span>Reason</span>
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
                  placeholder="Holiday, exams (optional)"
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 text-xs text-fg placeholder:text-muted/55 focus:border-fg/60 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-line-strong bg-surface-2 px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-fg hover:border-fg"
              >
                <IconPlus className="h-3.5 w-3.5" />
                <span>Block Date</span>
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t border-line">
              {draftOverrides.length === 0 ? (
                <p className="text-xs text-muted py-3 text-center">
                  No blocked dates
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
                      title="Unblock date"
                      aria-label={`Unblock ${ov.overrideDate}`}
                      onClick={() =>
                        setDraftOverrides((prev) =>
                          prev.filter((o) => o.overrideDate !== ov.overrideDate)
                        )
                      }
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-red-500/35 text-red-500 hover:bg-red-500/10"
                    >
                      <IconX className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              disabled={savingSchedule}
              onClick={handleSaveScheduleClick}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-50"
            >
              <IconSave className="h-3.5 w-3.5" />
              <span>{savingSchedule ? "Saving..." : "Save Schedule"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
