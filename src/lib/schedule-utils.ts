export const DAY_NAMES_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const DAY_NAMES_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const DEFAULT_TIME_SLOTS = [
  "09:00",
  "10:00",
  "11:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "19:00",
  "20:00",
] as const;

/**
 * Returns today's date in Asia/Manila (UTC+8) as "YYYY-MM-DD".
 */
export function getManilaTodayDateString(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

/**
 * Returns current time in Asia/Manila (UTC+8) as "HH:MM" (24h).
 */
export function getManilaTimeString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Manila",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh}:${mm}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getDayOfWeekFromDateString(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
}

export function formatSlotTime12h(slotTime: string): string {
  const [hhRaw, mmRaw] = slotTime.split(":");
  const hh = Number(hhRaw);
  const mm = mmRaw ?? "00";
  if (!Number.isFinite(hh)) return slotTime;
  const suffix = hh >= 12 ? "PM" : "AM";
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${mm} ${suffix}`;
}

export function formatFriendlyDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(dt);
  } catch {
    return dateStr;
  }
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const MIN_SLOT_DURATION_MINUTES = 15;
export const MAX_SLOT_DURATION_MINUTES = 240; // 4 hours
export const DEFAULT_SLOT_DURATION_MINUTES = 60; // 1 hour

export function isValidSlotTime(value: string): boolean {
  return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
}

export function timeToMinutes(slotTime: string): number {
  const [hhRaw, mmRaw] = slotTime.split(":");
  const hh = Number(hhRaw);
  const mm = Number(mmRaw);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return -1;
  return hh * 60 + mm;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function addMinutesToTime(
  slotTime: string,
  deltaMinutes: number = DEFAULT_SLOT_DURATION_MINUTES
): string {
  const start = timeToMinutes(slotTime);
  if (start < 0) return "";
  return minutesToTime(start + deltaMinutes);
}

export function resolveSlotEndTime(
  slotTime: string,
  slotEndTime?: string
): string {
  if (slotEndTime && isValidSlotTime(slotEndTime) && slotEndTime > slotTime) {
    return slotEndTime;
  }
  return addMinutesToTime(slotTime, DEFAULT_SLOT_DURATION_MINUTES);
}

export function formatTimeRange12h(
  slotTime: string,
  slotEndTime?: string
): string {
  const end = resolveSlotEndTime(slotTime, slotEndTime);
  if (!end) return formatSlotTime12h(slotTime);
  return `${formatSlotTime12h(slotTime)} – ${formatSlotTime12h(end)}`;
}

/**
 * Half-open interval overlap check: [startA, endA) overlaps [startB, endB)
 * iff startA < endB && startB < endA.
 * Back-to-back windows (e.g. 7:00 PM–8:00 PM and 8:00 PM–9:00 PM) do NOT overlap.
 */
export function doTimeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  if (a1 < 0 || a2 <= a1 || b1 < 0 || b2 <= b1) return false;
  return a1 < b2 && b1 < a2;
}
