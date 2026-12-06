"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTheme } from "@/components/providers/ThemeProvider";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import {
  addDaysToDateString,
  addMinutesToTime,
  DAY_NAMES_SHORT,
  DEFAULT_SLOT_DURATION_MINUTES,
  doTimeRangesOverlap,
  formatFriendlyDate,
  formatTimeRange12h,
  getDayOfWeekFromDateString,
  getManilaTimeString,
  getManilaTodayDateString,
  MAX_SLOT_DURATION_MINUTES,
  MIN_SLOT_DURATION_MINUTES,
  resolveSlotEndTime,
  timeToMinutes,
} from "@/lib/schedule-utils";
import {
  formatFileSize,
  getAllowedAttachmentExt,
  getAttachmentBadgeLabel,
  INPUT_LIMITS,
  isPdfFilename,
  RESERVATION_BUDGETS,
  RESERVATION_CATEGORIES,
  RESERVATION_CHANNELS,
  RESERVATION_TIMELINES,
} from "@/lib/validation";
import {
  clearSessionDraft,
  scheduleSessionRestore,
  SESSION_DRAFT_KEYS,
  writeSessionDraft,
} from "@/lib/session-draft";
import type {
  ClientReservation,
  PublicScheduleQueueData,
  ReservationStatus,
} from "@/lib/types";

type ClientUser = {
  name: string;
  avatarUrl: string;
  email: string;
};

type ReservationPortalProps = {
  brand: string;
  ownerName: string;
  initialSchedule: PublicScheduleQueueData;
  initialMyReservations: ClientReservation[];
  initialClient: ClientUser | null;
  initialAuthError?: boolean;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
};

const STATUS_META: Record<
  ReservationStatus,
  { label: string; darkClass: string; lightClass: string; dotClass: string }
> = {
  in_progress: {
    label: "Assisting Now",
    darkClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    lightClass: "border-emerald-600/35 bg-emerald-500/12 text-emerald-800",
    dotClass: "bg-emerald-500",
  },
  confirmed: {
    label: "Confirmed",
    darkClass: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    lightClass: "border-sky-600/35 bg-sky-500/12 text-sky-800",
    dotClass: "bg-sky-500",
  },
  pending: {
    label: "In Queue",
    darkClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    lightClass: "border-amber-600/35 bg-amber-500/12 text-amber-800",
    dotClass: "bg-amber-500",
  },
  completed: {
    label: "Completed",
    darkClass: "border-line bg-surface-2 text-muted",
    lightClass: "border-line bg-surface-2 text-muted",
    dotClass: "bg-muted",
  },
  cancelled: {
    label: "Cancelled",
    darkClass: "border-red-500/35 bg-red-500/10 text-red-300",
    lightClass: "border-red-500/35 bg-red-500/10 text-red-700",
    dotClass: "bg-red-500",
  },
  rejected: {
    label: "Rejected",
    darkClass: "border-rose-500/40 bg-rose-500/12 text-rose-300",
    lightClass: "border-rose-600/35 bg-rose-500/12 text-rose-800",
    dotClass: "bg-rose-500",
  },
};

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09C6.23 6.86 8.88 4.75 12 4.75Z"
      />
    </svg>
  );
}

function ClientAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl: string;
  size?: "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState(false);
  const dim =
    size === "lg"
      ? "h-12 w-12"
      : size === "sm"
        ? "h-8 w-8"
        : "h-10 w-10";

  if (avatarUrl && !failed) {
    return (
      <div
        className={`relative ${dim} shrink-0 overflow-hidden rounded-full ring-2 ring-line bg-bg`}
      >
        <Image
          src={avatarUrl}
          alt={name}
          fill
          unoptimized
          referrerPolicy="no-referrer"
          sizes="48px"
          onError={() => setFailed(true)}
          className="object-cover"
        />
      </div>
    );
  }

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div
      aria-hidden="true"
      className={`flex ${dim} shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-2 font-mono text-xs font-semibold text-fg`}
    >
      {initials || "C"}
    </div>
  );
}

export function ReservationPortal({
  brand,
  ownerName,
  initialSchedule,
  initialMyReservations,
  initialClient,
  initialAuthError = false,
  supabaseUrl,
  supabasePublishableKey,
}: ReservationPortalProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";

  const todayPht = useMemo(() => getManilaTodayDateString(), []);
  const maxDatePht = useMemo(
    () => addDaysToDateString(todayPht, INPUT_LIMITS.maxAdvanceBookingDays),
    [todayPht]
  );

  const [schedule, setSchedule] =
    useState<PublicScheduleQueueData>(initialSchedule);
  const [myReservations, setMyReservations] = useState<ClientReservation[]>(
    initialMyReservations
  );
  const [client, setClient] = useState<ClientUser | null>(initialClient);

  // Calendar month state (YYYY, 0-indexed month)
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(
    () => {
      const [y, m] = todayPht.split("-").map(Number);
      return { year: y, month: (m || 1) - 1 };
    }
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayPht);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [selectedEndTime, setSelectedEndTime] = useState<string>("");

  // Private Project Intake Form state
  const [projectCategory, setProjectCategory] = useState<string>(
    RESERVATION_CATEGORIES[0]
  );
  const [projectTitle, setProjectTitle] = useState("");
  const [projectDetails, setProjectDetails] = useState("");
  const [targetTimeline, setTargetTimeline] = useState<string>(
    RESERVATION_TIMELINES[4]
  );
  const [budgetRange, setBudgetRange] = useState<string>(
    RESERVATION_BUDGETS[4]
  );
  const [preferredChannel, setPreferredChannel] = useState<string>(
    RESERVATION_CHANNELS[0]
  );
  const [contactHandle, setContactHandle] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [isDraggingPdf, setIsDraggingPdf] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const draftRestoredRef = useRef(false);

  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(
    initialAuthError
      ? "Google sign-in could not be completed. Please try signing in again."
      : null
  );
  const [success, setSuccess] = useState<string | null>(null);

  const resolvedSupabaseUrl =
    supabaseUrl?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const resolvedPublishableKey =
    supabasePublishableKey?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";
  const oauthAvailable = Boolean(resolvedSupabaseUrl && resolvedPublishableKey);

  // Restore & persist inquiry form inputs across page refresh and Google OAuth redirects
  useEffect(() => {
    type InquirySessionDraft = {
      selectedDate?: string;
      selectedTime?: string;
      selectedEndTime?: string;
      projectCategory?: string;
      projectTitle?: string;
      projectDetails?: string;
      targetTimeline?: string;
      budgetRange?: string;
      preferredChannel?: string;
      contactHandle?: string;
    };

    return scheduleSessionRestore<InquirySessionDraft>(
      SESSION_DRAFT_KEYS.inquiryForm,
      (draft) => {
        if (draft) {
          if (
            typeof draft.selectedDate === "string" &&
            draft.selectedDate >= todayPht &&
            draft.selectedDate <= maxDatePht
          ) {
            setSelectedDate(draft.selectedDate);
            const [y, m] = draft.selectedDate.split("-").map(Number);
            if (y && m) setViewMonth({ year: y, month: m - 1 });
          }
          if (typeof draft.selectedTime === "string") {
            setSelectedTime(draft.selectedTime);
          }
          if (typeof draft.selectedEndTime === "string") {
            setSelectedEndTime(draft.selectedEndTime);
          }
          if (typeof draft.projectCategory === "string" && draft.projectCategory) {
            setProjectCategory(draft.projectCategory);
          }
          if (typeof draft.projectTitle === "string") {
            setProjectTitle(
              draft.projectTitle.slice(0, INPUT_LIMITS.reservationProjectTitleMax)
            );
          }
          if (typeof draft.projectDetails === "string") {
            setProjectDetails(
              draft.projectDetails.slice(
                0,
                INPUT_LIMITS.reservationProjectDetailsMax
              )
            );
          }
          if (typeof draft.targetTimeline === "string" && draft.targetTimeline) {
            setTargetTimeline(draft.targetTimeline);
          }
          if (typeof draft.budgetRange === "string" && draft.budgetRange) {
            setBudgetRange(draft.budgetRange);
          }
          if (
            typeof draft.preferredChannel === "string" &&
            draft.preferredChannel
          ) {
            setPreferredChannel(draft.preferredChannel);
          }
          if (typeof draft.contactHandle === "string") {
            setContactHandle(
              draft.contactHandle.slice(
                0,
                INPUT_LIMITS.reservationContactHandleMax
              )
            );
          }
        }
        draftRestoredRef.current = true;
      }
    );
  }, [todayPht, maxDatePht]);

  useEffect(() => {
    if (!draftRestoredRef.current) return;
    writeSessionDraft(SESSION_DRAFT_KEYS.inquiryForm, {
      selectedDate,
      selectedTime,
      selectedEndTime,
      projectCategory,
      projectTitle,
      projectDetails,
      targetTimeline,
      budgetRange,
      preferredChannel,
      contactHandle,
    });
  }, [
    selectedDate,
    selectedTime,
    selectedEndTime,
    projectCategory,
    projectTitle,
    projectDetails,
    targetTimeline,
    budgetRange,
    preferredChannel,
    contactHandle,
  ]);

  // Sync browser auth state on return from Google OAuth
  useEffect(() => {
    const supabase = createSupabaseBrowserClient(
      resolvedSupabaseUrl,
      resolvedPublishableKey
    );
    if (!supabase) return;

    const extract = (
      user: { email?: string; user_metadata?: Record<string, unknown> } | null
    ): ClientUser | null => {
      if (!user) return null;
      const meta = user.user_metadata ?? {};
      const name =
        (typeof meta.full_name === "string" && meta.full_name.trim()) ||
        (typeof meta.name === "string" && meta.name.trim()) ||
        (typeof user.email === "string" ? user.email.split("@")[0] : "") ||
        "Client";
      const avatarUrl =
        (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
        (typeof meta.picture === "string" && meta.picture.trim()) ||
        "";
      return { name, avatarUrl, email: user.email ?? "" };
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setClient(extract(session?.user ?? null));
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [resolvedSupabaseUrl, resolvedPublishableKey]);

  const blockedMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of schedule.overrides) {
      if (o.isBlocked) m.set(o.overrideDate, o.reason || "Unavailable");
    }
    return m;
  }, [schedule.overrides]);

  const bookedRangesByDate = useMemo(() => {
    const m = new Map<string, { start: string; end: string }[]>();
    for (const b of schedule.bookedSlots) {
      const list = m.get(b.slotDate) ?? [];
      list.push({
        start: b.slotTime,
        end: resolveSlotEndTime(b.slotTime, b.slotEndTime),
      });
      m.set(b.slotDate, list);
    }
    for (const [k, list] of m) {
      m.set(
        k,
        list.sort((a, b) => a.start.localeCompare(b.start))
      );
    }
    return m;
  }, [schedule.bookedSlots]);

  const activeSlotsByDow = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const r of schedule.rules) {
      if (!r.isActive) continue;
      const list = m.get(r.dayOfWeek) ?? [];
      list.push(r.slotTime);
      m.set(r.dayOfWeek, list);
    }
    for (const [k, list] of m) {
      m.set(k, list.sort());
    }
    return m;
  }, [schedule.rules]);

  const getDateAvailability = (dateStr: string) => {
    if (dateStr < todayPht || dateStr > maxDatePht) {
      return {
        status: "outside" as const,
        openCount: 0,
        slots: [] as {
          time: string;
          endTime: string;
          booked: boolean;
          passed: boolean;
        }[],
        blockedReason: "",
      };
    }

    const blockedReason = blockedMap.get(dateStr);
    if (blockedReason !== undefined) {
      return {
        status: "blocked" as const,
        openCount: 0,
        slots: [],
        blockedReason,
      };
    }

    const dow = getDayOfWeekFromDateString(dateStr);
    const daySlots = activeSlotsByDow.get(dow) ?? [];
    if (daySlots.length === 0) {
      return {
        status: "off" as const,
        openCount: 0,
        slots: [],
        blockedReason: "",
      };
    }

    const currentPhtTime =
      dateStr === todayPht ? getManilaTimeString() : "00:00";
    const bookedOnDate = bookedRangesByDate.get(dateStr) ?? [];

    const slots = daySlots.map((time) => {
      const endTime = addMinutesToTime(time, DEFAULT_SLOT_DURATION_MINUTES);
      const booked = bookedOnDate.some((b) =>
        doTimeRangesOverlap(time, endTime, b.start, b.end)
      );
      return {
        time,
        endTime,
        booked,
        passed: dateStr === todayPht && time <= currentPhtTime,
      };
    });

    const openCount = slots.filter((s) => !s.booked && !s.passed).length;
    const isLateToday = dateStr === todayPht && currentPhtTime >= "23:30";
    return {
      status: isLateToday ? ("full" as const) : ("open" as const),
      openCount,
      slots,
      blockedReason: "",
    };
  };

  const selectedDayInfo = getDateAvailability(selectedDate);

  const takenRangesOnSelectedDate = useMemo(
    () => bookedRangesByDate.get(selectedDate) ?? [],
    [bookedRangesByDate, selectedDate]
  );

  const selectedDurationMinutes = useMemo(() => {
    if (!selectedTime || !selectedEndTime) return 0;
    return timeToMinutes(selectedEndTime) - timeToMinutes(selectedTime);
  }, [selectedTime, selectedEndTime]);

  const isRangeOrderValid = Boolean(
    selectedTime && selectedEndTime && selectedDurationMinutes > 0
  );
  const isRangeDurationValid = Boolean(
    selectedDurationMinutes >= MIN_SLOT_DURATION_MINUTES &&
      selectedDurationMinutes <= MAX_SLOT_DURATION_MINUTES
  );

  const overlappingTakenRange = useMemo(() => {
    if (!selectedTime || !selectedEndTime || !isRangeOrderValid) return null;
    return (
      takenRangesOnSelectedDate.find((b) =>
        doTimeRangesOverlap(selectedTime, selectedEndTime, b.start, b.end)
      ) ?? null
    );
  }, [
    selectedTime,
    selectedEndTime,
    isRangeOrderValid,
    takenRangesOnSelectedDate,
  ]);

  const isSelectedTimeTaken = Boolean(overlappingTakenRange);
  const isSelectedTimePassed = Boolean(
    selectedTime &&
      selectedDate === todayPht &&
      selectedTime <= getManilaTimeString()
  );

  const isTitleValid =
    projectTitle.trim().length >= INPUT_LIMITS.reservationProjectTitleMin;
  const isDetailsValid =
    projectDetails.trim().length >= INPUT_LIMITS.reservationProjectDetailsMin;
  const isSlotValid = Boolean(
    selectedDate &&
      selectedTime &&
      selectedEndTime &&
      selectedDayInfo.status === "open" &&
      isRangeOrderValid &&
      isRangeDurationValid &&
      !isSelectedTimeTaken &&
      !isSelectedTimePassed
  );

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(
      Date.UTC(viewMonth.year, viewMonth.month, 1)
    );
    const startDow = firstOfMonth.getUTCDay();
    const daysInMonth = new Date(
      Date.UTC(viewMonth.year, viewMonth.month + 1, 0)
    ).getUTCDate();

    const cells: (string | null)[] = [];
    for (let i = 0; i < startDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(viewMonth.month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push(`${viewMonth.year}-${mm}-${dd}`);
    }
    return cells;
  }, [viewMonth]);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }).format(new Date(Date.UTC(viewMonth.year, viewMonth.month, 1)));
  }, [viewMonth]);

  const assistingNow = useMemo(
    () => schedule.queue.filter((q) => q.status === "in_progress"),
    [schedule.queue]
  );
  const waitingQueue = useMemo(
    () => schedule.queue.filter((q) => q.status !== "in_progress"),
    [schedule.queue]
  );

  const activeMyCount = useMemo(
    () =>
      myReservations.filter(
        (r) =>
          r.status === "pending" ||
          r.status === "confirmed" ||
          r.status === "in_progress"
      ).length,
    [myReservations]
  );

  const isFormReady = Boolean(
    client && isSlotValid && isTitleValid && isDetailsValid && activeMyCount < 1
  );

  const refreshLive = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const res = await fetch("/api/reservations", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as PublicScheduleQueueData & {
          myReservations?: ClientReservation[];
          client?: ClientUser | null;
        };
        setSchedule({
          rules: data.rules ?? [],
          overrides: data.overrides ?? [],
          bookedSlots: data.bookedSlots ?? [],
          queue: data.queue ?? [],
        });
        if (Array.isArray(data.myReservations)) {
          setMyReservations(data.myReservations);
        }
        if (data.client !== undefined) {
          setClient(data.client);
        }
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const supabase = createSupabaseBrowserClient(
      resolvedSupabaseUrl,
      resolvedPublishableKey
    );
    if (!supabase || !resolvedSupabaseUrl || !resolvedPublishableKey) {
      setError("Google sign-in is not configured yet.");
      return;
    }

    setSigningIn(true);
    setError(null);
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=/reserve`;
      const { error: authErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: { prompt: "select_account" },
        },
      });
      if (authErr) {
        setError(authErr.message || "Could not start Google sign-in.");
        setSigningIn(false);
      }
    } catch {
      setError("Could not start Google sign-in. Please try again.");
      setSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    const supabase = createSupabaseBrowserClient(
      resolvedSupabaseUrl,
      resolvedPublishableKey
    );
    if (!supabase || signingOut) return;
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      setClient(null);
      setMyReservations([]);
    } finally {
      setSigningOut(false);
    }
  };

  const handleSelectPdf = (file: File | null) => {
    setError(null);
    if (!file) {
      setPdfFile(null);
      if (pdfInputRef.current) pdfInputRef.current.value = "";
      return;
    }
    const ext = getAllowedAttachmentExt(file.name || "", file.type);
    if (!ext) {
      setError("Please attach a PDF (.pdf) or Word (.doc, .docx) file only.");
      if (pdfInputRef.current) pdfInputRef.current.value = "";
      return;
    }
    if (file.size <= 0) {
      setError("The selected file is empty.");
      if (pdfInputRef.current) pdfInputRef.current.value = "";
      return;
    }
    if (file.size > INPUT_LIMITS.reservationPdfMaxBytes) {
      setError("Attached file must be 5 MB or smaller.");
      if (pdfInputRef.current) pdfInputRef.current.value = "";
      return;
    }
    setPdfFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccess(null);

    if (!client) {
      setError("Please sign in with Google first to submit a project inquiry.");
      return;
    }
    if (activeMyCount >= 1) {
      setError(
        "You already have an active project inquiry in the queue. You can submit another project once your current inquiry is completed, cancelled, or rejected."
      );
      return;
    }
    if (!selectedDate || !selectedTime || !selectedEndTime) {
      setError(
        "Please pick a date and your preferred From & To time range on the left (e.g. 7:00 PM – 8:00 PM)."
      );
      return;
    }
    if (selectedDayInfo.status !== "open") {
      setError(
        "The selected date is unavailable. Please choose a date marked with a green dot."
      );
      return;
    }
    if (!isRangeOrderValid) {
      setError(
        "End time must be after start time (e.g. 7:00 PM to 8:00 PM)."
      );
      return;
    }
    if (!isRangeDurationValid) {
      setError(
        `Please pick a time window between ${MIN_SLOT_DURATION_MINUTES} minutes and ${MAX_SLOT_DURATION_MINUTES / 60} hours.`
      );
      return;
    }
    if (overlappingTakenRange) {
      setError(
        `Your chosen time overlaps with an already taken window (${formatTimeRange12h(
          overlappingTakenRange.start,
          overlappingTakenRange.end
        )}). Please choose another free time range.`
      );
      return;
    }
    if (isSelectedTimePassed) {
      setError(
        "That start time for today has already passed. Please pick a later time or another date."
      );
      return;
    }
    if (projectTitle.trim().length < INPUT_LIMITS.reservationProjectTitleMin) {
      setError(
        `Project Title is required (at least ${INPUT_LIMITS.reservationProjectTitleMin} characters).`
      );
      return;
    }
    if (
      projectDetails.trim().length < INPUT_LIMITS.reservationProjectDetailsMin
    ) {
      setError(
        `Project Requirements is required (at least ${INPUT_LIMITS.reservationProjectDetailsMin} characters).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("slotDate", selectedDate);
      formData.append("slotTime", selectedTime);
      formData.append("slotEndTime", selectedEndTime);
      formData.append("projectCategory", projectCategory);
      formData.append("projectTitle", projectTitle.trim());
      formData.append("projectDetails", projectDetails.trim());
      formData.append("targetTimeline", targetTimeline);
      formData.append("budgetRange", budgetRange);
      formData.append("preferredChannel", preferredChannel);
      formData.append("contactHandle", contactHandle.trim());
      if (pdfFile) {
        formData.append("attachment", pdfFile, pdfFile.name);
      }

      const res = await fetch("/api/reservations", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        rules?: PublicScheduleQueueData["rules"];
        overrides?: PublicScheduleQueueData["overrides"];
        bookedSlots?: PublicScheduleQueueData["bookedSlots"];
        queue?: PublicScheduleQueueData["queue"];
        myReservations?: ClientReservation[];
      };

      if (!res.ok || !payload.ok) {
        setError(payload.error || "Could not submit your inquiry.");
        if (res.status === 409) {
          setSelectedTime("");
          setSelectedEndTime("");
          await refreshLive();
        }
        return;
      }

      setSchedule({
        rules: payload.rules ?? schedule.rules,
        overrides: payload.overrides ?? schedule.overrides,
        bookedSlots: payload.bookedSlots ?? schedule.bookedSlots,
        queue: payload.queue ?? schedule.queue,
      });
      if (Array.isArray(payload.myReservations)) {
        setMyReservations(payload.myReservations);
      }
      setSelectedTime("");
      setSelectedEndTime("");
      setProjectTitle("");
      setProjectDetails("");
      setContactHandle("");
      setPdfFile(null);
      if (pdfInputRef.current) pdfInputRef.current.value = "";
      clearSessionDraft(SESSION_DRAFT_KEYS.inquiryForm);
      setSuccess(
        `Project inquiry submitted for ${formatFriendlyDate(selectedDate)}! You are now in the live client queue.`
      );
    } catch {
      setError("Network error while submitting your inquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (id: number) => {
    if (cancellingId !== null) return;
    setCancellingId(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/reservations/${id}`, { method: "DELETE" });
      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        rules?: PublicScheduleQueueData["rules"];
        overrides?: PublicScheduleQueueData["overrides"];
        bookedSlots?: PublicScheduleQueueData["bookedSlots"];
        queue?: PublicScheduleQueueData["queue"];
        myReservations?: ClientReservation[];
      };
      if (!res.ok || !payload.ok) {
        setError(payload.error || "Could not cancel reservation.");
        return;
      }
      setSchedule({
        rules: payload.rules ?? schedule.rules,
        overrides: payload.overrides ?? schedule.overrides,
        bookedSlots: payload.bookedSlots ?? schedule.bookedSlots,
        queue: payload.queue ?? schedule.queue,
      });
      if (Array.isArray(payload.myReservations)) {
        setMyReservations(payload.myReservations);
      }
      setConfirmCancelId(null);
      setSuccess("Your inquiry has been cancelled and the schedule slot is now open.");
    } catch {
      setError("Network error while cancelling reservation.");
    } finally {
      setCancellingId(null);
    }
  };

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  };

  const getStatusClass = (status: ReservationStatus) =>
    isLight ? STATUS_META[status].lightClass : STATUS_META[status].darkClass;

  return (
    <div className="relative min-h-screen bg-bg text-fg">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-grid opacity-40"
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/92 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 sm:h-[60px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-mono uppercase tracking-wider text-muted transition-colors hover:border-line-strong hover:text-fg"
            >
              <span aria-hidden="true">←</span>
              <span>Portfolio</span>
            </Link>
            <Link
              href="/"
              className="hidden sm:inline-block font-display text-xl tracking-[0.06em] uppercase text-fg"
            >
              {brand}
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={refreshLive}
              disabled={refreshing}
              className="rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted transition-colors hover:border-line-strong hover:text-fg disabled:opacity-50"
            >
              {refreshing ? "Syncing..." : "Refresh Queue"}
            </button>
            <ThemeToggle showLabel />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
        {/* Hero Intro */}
        <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-line pb-5">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-2">
              <span className="h-[2px] w-4 rounded-full bg-accent" />
              Project Inquiry &amp; Client Assisting Queue · PHT (UTC+8)
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase leading-[0.92] tracking-tight text-metallic">
              Inquire a Project
            </h1>
            <p className="mt-2 max-w-xl text-sm font-light text-muted leading-relaxed">
              Want {ownerName} to build your website or system? Check my free
              dates to talk, sign in with Google to join the live client queue
              with your profile picture, and share your private project details.
            </p>
          </div>

          <div className="inline-flex items-center gap-3 self-start rounded-full border border-line bg-surface px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span>
              <strong className="text-fg">{schedule.queue.length}</strong> In
              Queue
            </span>
          </div>
        </section>

        {/* Live Client Queue Dashboard (Faces + Statuses Only — Private Briefs Hidden) */}
        <section className="studio-card rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="font-mono text-xs uppercase tracking-[0.22em] text-fg">
                Live Client Queue
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Only client avatars, first names, and time slots appear here.
                Project details &amp; contact info are strictly Admin-only.
              </p>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
              Real-Time · Conflict Protected
            </span>
          </div>

          {schedule.queue.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-input/60 px-4 py-7 text-center">
              <p className="text-sm font-medium text-fg">
                Queue is currently clear
              </p>
              <p className="mt-1 text-xs text-muted">
                Pick any open date and time below to claim the #01 spot in the
                queue.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Currently Assisting Spotlight */}
              {assistingNow.length > 0 && (
                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-500">
                    Currently Assisting
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {assistingNow.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/8 p-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative">
                            <ClientAvatar
                              name={item.displayName}
                              avatarUrl={item.avatarUrl}
                              size="lg"
                            />
                            <span className="absolute -top-1 -left-1 rounded-full bg-emerald-500 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white tabular-nums">
                              #{String(item.queueNumber).padStart(2, "0")}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-fg">
                              {item.displayName}
                            </p>
                            <p className="truncate text-xs text-muted">
                              {item.projectCategory}
                            </p>
                            <p className="font-mono text-[10px] text-muted mt-0.5">
                              {formatFriendlyDate(item.slotDate)} ·{" "}
                              {formatTimeRange12h(
                                item.slotTime,
                                item.slotEndTime
                              )}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider ${getStatusClass(
                            item.status
                          )}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Assisting
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Upcoming Queue Lineup */}
              {waitingQueue.length > 0 && (
                <div className="space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
                    Upcoming Queue ({waitingQueue.length})
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {waitingQueue.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-line bg-input px-3.5 py-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            <ClientAvatar
                              name={item.displayName}
                              avatarUrl={item.avatarUrl}
                            />
                            <span className="absolute -top-1 -left-1 rounded-full bg-fg px-1.5 py-0.5 font-mono text-[9px] font-semibold text-bg tabular-nums">
                              #{String(item.queueNumber).padStart(2, "0")}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-fg">
                              {item.displayName}
                            </p>
                            <p className="truncate text-[11px] text-muted">
                              {item.projectCategory}
                            </p>
                            <p className="font-mono text-[10px] text-muted mt-0.5">
                              {formatFriendlyDate(item.slotDate)} ·{" "}
                              {formatTimeRange12h(
                                item.slotTime,
                                item.slotEndTime
                              )}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${getStatusClass(
                            item.status
                          )}`}
                        >
                          {STATUS_META[item.status].label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Client's Own Reservations (Private status & meeting links from owner) */}
        {client && myReservations.length > 0 && (
          <section className="studio-card rounded-2xl p-4 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <h2 className="font-mono text-xs uppercase tracking-[0.22em] text-fg">
                Your Inquiries ({myReservations.length})
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Private to your account
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {myReservations.map((res) => {
                const queueEntry = schedule.queue.find((q) => q.id === res.id);
                const canCancel =
                  res.status === "pending" || res.status === "confirmed";
                const isConfirming = confirmCancelId === res.id;

                return (
                  <div
                    key={res.id}
                    className="rounded-xl border border-line bg-input p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {queueEntry && (
                            <span className="rounded-full bg-fg px-2 py-0.5 font-mono text-[10px] font-semibold text-bg tabular-nums">
                              Queue #
                              {String(queueEntry.queueNumber).padStart(2, "0")}
                            </span>
                          )}
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${getStatusClass(
                              res.status
                            )}`}
                          >
                            {STATUS_META[res.status].label}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-fg truncate">
                          {res.projectTitle}
                        </h3>
                        <p className="font-mono text-[11px] text-muted mt-0.5">
                          {formatFriendlyDate(res.slotDate)} ·{" "}
                          {formatTimeRange12h(res.slotTime, res.slotEndTime)}{" "}
                          PHT
                        </p>
                      </div>

                      {canCancel &&
                        (isConfirming ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="rounded-full border border-line px-2.5 py-1 font-mono text-[10px] uppercase text-muted hover:text-fg"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              disabled={cancellingId === res.id}
                              onClick={() => handleCancelBooking(res.id)}
                              className="rounded-full bg-red-600 px-2.5 py-1 font-mono text-[10px] uppercase text-white hover:bg-red-500 disabled:opacity-50"
                            >
                              {cancellingId === res.id ? "..." : "Cancel Slot"}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(res.id)}
                            className="shrink-0 rounded-full border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-muted hover:border-red-500/50 hover:text-red-500"
                          >
                            Cancel
                          </button>
                        ))}
                    </div>

                    {res.attachmentName && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="shrink-0 rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-accent">
                            {getAttachmentBadgeLabel(res.attachmentName)}
                          </span>
                          <span className="truncate text-xs font-medium text-fg">
                            {res.attachmentName}
                          </span>
                          {res.attachmentSize > 0 && (
                            <span className="shrink-0 font-mono text-[10px] text-muted">
                              {formatFileSize(res.attachmentSize)}
                            </span>
                          )}
                        </div>
                        <a
                          href={
                            isPdfFilename(res.attachmentName)
                              ? `/api/reservations/${res.id}/attachment`
                              : `/api/reservations/${res.id}/attachment?download=1`
                          }
                          target={
                            isPdfFilename(res.attachmentName)
                              ? "_blank"
                              : undefined
                          }
                          rel={
                            isPdfFilename(res.attachmentName)
                              ? "noopener noreferrer"
                              : undefined
                          }
                          className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-fg underline decoration-line-strong underline-offset-2 hover:text-accent"
                        >
                          {isPdfFilename(res.attachmentName)
                            ? "View ↗"
                            : "Download ↓"}
                        </a>
                      </div>
                    )}

                    {(res.adminNote || res.meetingUrl) && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/8 p-3 space-y-2">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          Message from {ownerName}
                        </p>
                        {res.adminNote && (
                          <p className="text-xs text-fg/90 leading-relaxed whitespace-pre-line">
                            {res.adminNote}
                          </p>
                        )}
                        {res.meetingUrl && (
                          <a
                            href={res.meetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-fg px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-bg hover:opacity-90"
                          >
                            <span>Join Meeting</span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Main 2-Column Booking Studio: Calendar + Slots | Account + Private Project Form */}
        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] items-start">
          {/* Left: Schedule Calendar & Open Time Slots */}
          <section className="studio-card rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                  Step 01
                </p>
                <h2 className="text-base font-semibold text-fg">
                  Select a Free Date &amp; Time
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-xs text-fg hover:border-line-strong"
                >
                  ←
                </button>
                <span className="min-w-[116px] text-center font-mono text-xs font-medium text-fg">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-xs text-fg hover:border-line-strong"
                >
                  →
                </button>
              </div>
            </div>

            {/* Calendar Grid */}
            <div>
              <div className="grid grid-cols-7 gap-1 mb-2 text-center font-mono text-[10px] uppercase tracking-wider text-muted">
                {DAY_NAMES_SHORT.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((dateStr, idx) => {
                  if (!dateStr) {
                    return <div key={`empty-${idx}`} className="h-10" />;
                  }
                  const info = getDateAvailability(dateStr);
                  const isSelected = dateStr === selectedDate;
                  const dayNum = Number(dateStr.slice(8, 10));
                  const isSelectable = info.status === "open";

                  return (
                    <button
                      key={dateStr}
                      type="button"
                      disabled={info.status === "outside"}
                      onClick={() => {
                        setSelectedDate(dateStr);
                        setSelectedTime("");
                        setSelectedEndTime("");
                        setError(null);
                      }}
                      title={
                        info.status === "open"
                          ? `${info.openCount} open slot${info.openCount === 1 ? "" : "s"}`
                          : info.status === "blocked"
                            ? info.blockedReason || "Unavailable"
                            : info.status === "full"
                              ? "Fully booked"
                              : info.status === "off"
                                ? "Day off"
                                : "Outside booking window"
                      }
                      className={`relative flex h-10 flex-col items-center justify-center rounded-xl border text-xs font-medium transition-all tabular-nums ${
                        isSelected
                          ? "border-fg bg-fg text-bg font-semibold shadow-sm"
                          : isSelectable
                            ? "border-line bg-surface text-fg hover:border-line-strong hover:bg-surface-2"
                            : info.status === "outside"
                              ? "border-transparent bg-transparent text-muted/30 cursor-not-allowed"
                              : "border-line/50 bg-input/60 text-muted/60"
                      }`}
                    >
                      <span>{dayNum}</span>
                      {info.status === "open" && (
                        <span
                          className={`mt-0.5 h-1 w-1 rounded-full ${
                            isSelected ? "bg-bg" : "bg-emerald-500"
                          }`}
                        />
                      )}
                      {info.status === "full" && (
                        <span className="mt-0.5 h-1 w-1 rounded-full bg-amber-500/70" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Free slots
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500/80" />
                  Full
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-line-strong" />
                  Unavailable / Off
                </span>
              </div>
            </div>

            {/* Flexible Time Selection for Selected Date */}
            <div className="border-t border-line pt-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-fg">
                  {formatFriendlyDate(selectedDate)}
                </p>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                  Flexible · PHT (UTC+8)
                </span>
              </div>

              {selectedDayInfo.status === "blocked" ? (
                <p className="rounded-xl border border-line bg-input px-3.5 py-3 text-xs text-muted">
                  Unavailable on this date
                  {selectedDayInfo.blockedReason
                    ? ` — ${selectedDayInfo.blockedReason}`
                    : ""}
                  . Please choose another date with a green dot.
                </p>
              ) : selectedDayInfo.slots.length === 0 ? (
                <p className="rounded-xl border border-line bg-input px-3.5 py-3 text-xs text-muted">
                  Day off — no inquiries accepted on this date. Pick a date
                  marked with a green dot.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {/* Flexible Time Range Picker (Between Start & End) */}
                  <div className="rounded-xl border border-line bg-input p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="custom-time-start"
                        className="font-mono text-[10px] uppercase tracking-[0.18em] text-fg"
                      >
                        Preferred Time Window (Between)
                      </label>
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-accent">
                        Required
                      </span>
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                      <div className="space-y-1">
                        <span className="block font-mono text-[9px] uppercase tracking-widest text-muted">
                          From
                        </span>
                        <input
                          id="custom-time-start"
                          type="time"
                          value={selectedTime}
                          onChange={(e) => {
                            const nextStart = e.target.value;
                            setSelectedTime(nextStart);
                            setError(null);
                            if (!nextStart) {
                              setSelectedEndTime("");
                              return;
                            }
                            const currentEndMin = selectedEndTime
                              ? timeToMinutes(selectedEndTime)
                              : -1;
                            const nextStartMin = timeToMinutes(nextStart);
                            const diff = currentEndMin - nextStartMin;
                            if (
                              !selectedEndTime ||
                              diff < MIN_SLOT_DURATION_MINUTES ||
                              diff > MAX_SLOT_DURATION_MINUTES
                            ) {
                              setSelectedEndTime(
                                addMinutesToTime(
                                  nextStart,
                                  DEFAULT_SLOT_DURATION_MINUTES
                                )
                              );
                            }
                          }}
                          className="w-full rounded-xl border border-line-strong bg-surface px-2.5 py-2 font-mono text-xs sm:text-sm text-fg focus:border-accent focus:outline-none"
                        />
                      </div>

                      <span className="pt-4 font-mono text-[11px] uppercase text-muted">
                        to
                      </span>

                      <div className="space-y-1">
                        <span className="block font-mono text-[9px] uppercase tracking-widest text-muted">
                          To
                        </span>
                        <input
                          id="custom-time-end"
                          type="time"
                          value={selectedEndTime}
                          onChange={(e) => {
                            setSelectedEndTime(e.target.value);
                            setError(null);
                          }}
                          className="w-full rounded-xl border border-line-strong bg-surface px-2.5 py-2 font-mono text-xs sm:text-sm text-fg focus:border-accent focus:outline-none"
                        />
                      </div>
                    </div>

                    <p className="text-xs text-muted">
                      {selectedTime && selectedEndTime ? (
                        !isRangeOrderValid ? (
                          <span className="text-red-500 font-medium">
                            End time must be after start time (e.g. 7:00 PM –
                            8:00 PM).
                          </span>
                        ) : !isRangeDurationValid ? (
                          <span className="text-amber-500 font-medium">
                            Pick a window between {MIN_SLOT_DURATION_MINUTES}{" "}
                            minutes and {MAX_SLOT_DURATION_MINUTES / 60} hours.
                          </span>
                        ) : overlappingTakenRange ? (
                          <span className="text-red-500 font-medium">
                            Overlaps with a taken window (
                            {formatTimeRange12h(
                              overlappingTakenRange.start,
                              overlappingTakenRange.end
                            )}
                            ) — pick another time range.
                          </span>
                        ) : isSelectedTimePassed ? (
                          <span className="text-amber-500 font-medium">
                            That start time today has passed — pick a later
                            time.
                          </span>
                        ) : (
                          <span className="text-emerald-500 font-medium">
                            ✓ Between{" "}
                            {formatTimeRange12h(selectedTime, selectedEndTime)}{" "}
                            PHT is open
                          </span>
                        )
                      ) : (
                        "Pick a From & To window (e.g. 7:00 PM to 8:00 PM) or tap a quick range below"
                      )}
                    </p>
                  </div>

                  {/* Quick Suggested 1-Hour Time Ranges */}
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted mb-2">
                      Or Tap a Quick Suggested Window
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selectedDayInfo.slots.map((slot) => {
                        const unavailable = slot.booked || slot.passed;
                        const active =
                          selectedTime === slot.time &&
                          selectedEndTime === slot.endTime &&
                          !unavailable;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={unavailable}
                            onClick={() => {
                              setSelectedTime(slot.time);
                              setSelectedEndTime(slot.endTime);
                              setError(null);
                            }}
                            className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2 font-mono text-xs transition-all ${
                              active
                                ? "border-accent bg-accent text-white font-semibold shadow-sm"
                                : unavailable
                                  ? "border-line/50 bg-input/60 text-muted/45 line-through cursor-not-allowed"
                                  : "border-line bg-surface text-fg hover:border-fg active:scale-95"
                            }`}
                          >
                            <span>
                              {formatTimeRange12h(slot.time, slot.endTime)}
                            </span>
                            <span
                              className={`text-[9px] uppercase tracking-wider mt-0.5 ${
                                active ? "text-white/85" : "text-muted"
                              }`}
                            >
                              {slot.booked
                                ? "Taken"
                                : slot.passed
                                  ? "Passed"
                                  : "Open"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {takenRangesOnSelectedDate.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-muted">
                      <span className="font-mono text-[10px] uppercase tracking-wider">
                        Taken on this date:
                      </span>
                      {takenRangesOnSelectedDate.map((r) => (
                        <span
                          key={`${r.start}-${r.end}`}
                          className="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] text-muted line-through"
                        >
                          {formatTimeRange12h(r.start, r.end)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Right: Google Account Gate + Private Project Intake Form */}
          <form
            onSubmit={handleSubmit}
            className="studio-card rounded-2xl p-4 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                  Step 02
                </p>
                <h2 className="text-base font-semibold text-fg">
                  Account &amp; Private Project Brief
                </h2>
              </div>
              <span className="rounded-full border border-line bg-surface-2 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                Admin-Only Info
              </span>
            </div>

            {/* Client Google Login Identity Box */}
            {client ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-input px-3.5 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ClientAvatar
                    name={client.name}
                    avatarUrl={client.avatarUrl}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-fg">
                      {client.name}
                    </p>
                    <p className="flex items-center gap-1.5 truncate text-[11px] text-muted">
                      <GoogleGlyph />
                      <span className="truncate">
                        {client.email || "Verified Google Account"}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  disabled={signingOut}
                  className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg"
                >
                  {signingOut ? "..." : "Sign out"}
                </button>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-line bg-input p-4">
                <p className="text-xs leading-relaxed text-muted">
                  Sign in with your Google account to submit a project inquiry,
                  pick a free time to talk, and show your verified profile face
                  in the live client queue.
                </p>
                <button
                  type="button"
                  disabled={signingIn || !oauthAvailable}
                  onClick={handleGoogleSignIn}
                  className="flex w-full items-center justify-center gap-2.5 rounded-full border border-line-strong bg-surface px-4 py-2.5 text-xs font-medium tracking-wide text-fg transition-colors hover:border-fg hover:bg-surface-2 disabled:opacity-50 active:scale-[0.99]"
                >
                  <GoogleGlyph />
                  <span>
                    {signingIn
                      ? "Redirecting to Google..."
                      : "Continue with Google"}
                  </span>
                </button>
              </div>
            )}

            {/* 1 Active Project Per Account Notice */}
            {client && activeMyCount >= 1 && (
              <div
                role="status"
                className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                  isLight
                    ? "border-amber-600/35 bg-amber-500/10 text-amber-900"
                    : "border-amber-500/35 bg-amber-500/12 text-amber-200"
                }`}
              >
                <strong className="font-semibold">
                  1 active project per account:
                </strong>{" "}
                You currently have an active inquiry in the queue above. You can
                submit a new project once your current one is{" "}
                <strong>completed</strong>, <strong>cancelled</strong>, or{" "}
                <strong>rejected</strong>.
              </div>
            )}

            {/* Selected Slot Confirmation Pill */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Selected Slot
              </span>
              <span className="font-mono text-xs font-semibold text-fg">
                {selectedTime && selectedEndTime
                  ? `${formatFriendlyDate(selectedDate)} · ${formatTimeRange12h(
                      selectedTime,
                      selectedEndTime
                    )} PHT`
                  : "Pick an open time range on the left"}
              </span>
            </div>

            {/* Project Intake Fields (Strictly Private — Admin Only) */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="res-category"
                  className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted mb-1.5"
                >
                  Project Type
                </label>
                <select
                  id="res-category"
                  value={projectCategory}
                  onChange={(e) => setProjectCategory(e.target.value)}
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 text-sm text-fg focus:border-line-strong focus:outline-none"
                >
                  {RESERVATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="res-timeline"
                  className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted mb-1.5"
                >
                  Target Timeline
                </label>
                <select
                  id="res-timeline"
                  value={targetTimeline}
                  onChange={(e) => setTargetTimeline(e.target.value)}
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 text-sm text-fg focus:border-line-strong focus:outline-none"
                >
                  {RESERVATION_TIMELINES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="res-title"
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted"
                >
                  <span>Project Title / Name</span>
                  <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-semibold text-accent">
                    Required
                  </span>
                </label>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    isTitleValid ? "text-emerald-500" : "text-muted"
                  }`}
                >
                  {isTitleValid ? "✓ " : `Min ${INPUT_LIMITS.reservationProjectTitleMin} · `}
                  {projectTitle.length} /{" "}
                  {INPUT_LIMITS.reservationProjectTitleMax}
                </span>
              </div>
              <input
                id="res-title"
                type="text"
                maxLength={INPUT_LIMITS.reservationProjectTitleMax}
                value={projectTitle}
                onChange={(e) =>
                  setProjectTitle(
                    e.target.value.slice(
                      0,
                      INPUT_LIMITS.reservationProjectTitleMax
                    )
                  )
                }
                placeholder="e.g. Clinic Appointment System, Portfolio Redesign"
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2 text-base sm:text-sm text-fg placeholder:text-muted/60 focus:border-line-strong focus:outline-none"
              />
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="res-budget"
                  className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted mb-1.5"
                >
                  Estimated Budget
                </label>
                <select
                  id="res-budget"
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 text-sm text-fg focus:border-line-strong focus:outline-none"
                >
                  {RESERVATION_BUDGETS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="res-channel"
                  className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted mb-1.5"
                >
                  Preferred Meeting Mode
                </label>
                <select
                  id="res-channel"
                  value={preferredChannel}
                  onChange={(e) => setPreferredChannel(e.target.value)}
                  className="w-full rounded-xl border border-line bg-input px-3 py-2 text-sm text-fg focus:border-line-strong focus:outline-none"
                >
                  {RESERVATION_CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="res-contact"
                  className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted"
                >
                  Contact Info (Messenger / Phone / Optional)
                </label>
                <span className="font-mono text-[10px] text-muted tabular-nums">
                  {contactHandle.length} /{" "}
                  {INPUT_LIMITS.reservationContactHandleMax}
                </span>
              </div>
              <input
                id="res-contact"
                type="text"
                maxLength={INPUT_LIMITS.reservationContactHandleMax}
                value={contactHandle}
                onChange={(e) =>
                  setContactHandle(
                    e.target.value.slice(
                      0,
                      INPUT_LIMITS.reservationContactHandleMax
                    )
                  )
                }
                placeholder="e.g. fb.com/yourname or 09XX-XXX-XXXX"
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2 text-base sm:text-sm text-fg placeholder:text-muted/60 focus:border-line-strong focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="res-details"
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted"
                >
                  <span>Project Requirements / Notes</span>
                  <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-semibold text-accent">
                    Required
                  </span>
                </label>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    projectDetails.length >=
                    INPUT_LIMITS.reservationProjectDetailsMax
                      ? "text-amber-500 font-semibold"
                      : isDetailsValid
                        ? "text-emerald-500"
                        : "text-muted"
                  }`}
                >
                  {isDetailsValid
                    ? "✓ "
                    : `Min ${INPUT_LIMITS.reservationProjectDetailsMin} · `}
                  {projectDetails.length} /{" "}
                  {INPUT_LIMITS.reservationProjectDetailsMax}
                </span>
              </div>
              <textarea
                id="res-details"
                rows={4}
                maxLength={INPUT_LIMITS.reservationProjectDetailsMax}
                value={projectDetails}
                onChange={(e) =>
                  setProjectDetails(
                    e.target.value.slice(
                      0,
                      INPUT_LIMITS.reservationProjectDetailsMax
                    )
                  )
                }
                placeholder="Tell me what you want to build, key features needed, or any questions for our call..."
                className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-base sm:text-sm font-light leading-relaxed text-fg placeholder:text-muted/60 focus:border-line-strong focus:outline-none resize-y"
              />
            </div>

            {/* Optional PDF / Word Attachment (Project Instructions / Structure / Wireframes) */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="res-pdf"
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted"
                >
                  <span>Instructions / Structure File</span>
                  <span className="rounded-full border border-line bg-surface-2 px-1.5 py-0.5 text-[9px] font-medium text-muted">
                    Optional
                  </span>
                </label>
                <span className="font-mono text-[10px] text-muted">
                  PDF, DOC, DOCX · Max 5 MB
                </span>
              </div>

              <input
                ref={pdfInputRef}
                id="res-pdf"
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={(e) =>
                  handleSelectPdf(e.target.files?.[0] ?? null)
                }
                className="sr-only"
              />

              {pdfFile ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/8 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 font-mono text-[10px] font-bold uppercase text-accent">
                      {getAttachmentBadgeLabel(pdfFile.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-fg">
                        {pdfFile.name}
                      </p>
                      <p className="font-mono text-[10px] text-muted">
                        {formatFileSize(pdfFile.size)} · Ready to attach
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => pdfInputRef.current?.click()}
                      className="rounded-full border border-line bg-surface px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-muted hover:border-fg hover:text-fg"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectPdf(null)}
                      className="rounded-full border border-red-500/35 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-red-500 hover:bg-red-500/10"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => pdfInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      pdfInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingPdf(true);
                  }}
                  onDragLeave={() => setIsDraggingPdf(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingPdf(false);
                    handleSelectPdf(e.dataTransfer.files?.[0] ?? null);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed px-3.5 py-3 transition-colors ${
                    isDraggingPdf
                      ? "border-accent bg-accent/8"
                      : "border-line-strong bg-input/70 hover:border-fg hover:bg-surface"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
                        />
                        <polyline
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points="14 2 14 8 20 8"
                        />
                        <line x1="12" y1="18" x2="12" y2="12" />
                        <polyline points="9 15 12 12 15 15" />
                      </svg>
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-fg">
                        Attach your project PDF or Word doc (instructions,
                        structure, or wireframes)
                      </p>
                      <p className="text-[11px] text-muted">
                        Click to browse or drag &amp; drop a .pdf, .doc, or
                        .docx file so {ownerName} can follow your specs
                      </p>
                    </div>
                  </div>
                  <span className="hidden sm:inline-block shrink-0 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-fg">
                    Browse File
                  </span>
                </div>
              )}
            </div>

            {/* Live Required Fields Checklist */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-input/70 px-3 py-2.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted mr-1">
                Checklist:
              </span>
              {[
                { label: "Google Sign-In", ok: Boolean(client) },
                { label: "Date & Time", ok: isSlotValid },
                { label: "Project Title", ok: isTitleValid },
                { label: "Requirements", ok: isDetailsValid },
              ].map((step) => (
                <span
                  key={step.label}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                    step.ok
                      ? isLight
                        ? "border-emerald-600/30 bg-emerald-500/12 text-emerald-800"
                        : "border-emerald-500/35 bg-emerald-500/12 text-emerald-300"
                      : "border-line bg-surface text-muted"
                  }`}
                >
                  <span>{step.ok ? "✓" : "○"}</span>
                  <span>{step.label}</span>
                </span>
              ))}
            </div>

            <p className="text-[11px] text-muted leading-relaxed">
              Private by design: your project title, brief, attached file,
              budget, email, and contact details are stored privately and
              visible{" "}
              <strong className="font-medium text-fg">
                only in {ownerName}&apos;s Owner Admin Console
              </strong>
              .
            </p>

            {error && (
              <p
                role="alert"
                className={`rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs leading-relaxed ${
                  isLight ? "text-red-700" : "text-red-300"
                }`}
              >
                {error}
              </p>
            )}

            {success && (
              <p
                role="status"
                className={`rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed ${
                  isLight ? "text-emerald-700" : "text-emerald-300"
                }`}
              >
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || activeMyCount >= 1}
              className={`w-full rounded-full px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] transition-all active:scale-[0.99] disabled:opacity-45 ${
                isFormReady
                  ? "bg-fg text-bg hover:opacity-90"
                  : "border border-line-strong bg-surface-2 text-fg hover:border-fg"
              }`}
            >
              {submitting
                ? "Submitting Inquiry..."
                : activeMyCount >= 1
                  ? "1 Active Project Already In Queue"
                  : "Submit Project Inquiry →"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
