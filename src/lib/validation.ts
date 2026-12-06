export const INPUT_LIMITS = {
  // Public authentication & reviews
  adminPasswordMin: 1,
  adminPasswordMax: 16,

  reviewCommentMin: 3,
  reviewCommentMax: 200,
  reviewAuthorRoleMax: 60,
  reviewAuthorNameMax: 80,
  reviewHoneypotMax: 100,

  // Profile & Resume
  brandMax: 32,
  fullNameMax: 80,
  shortNameMax: 40,
  ageMin: 10,
  ageMax: 100,
  addressMax: 100,
  currentYearMax: 40,
  schoolMax: 100,
  programMax: 120,
  objectiveMax: 500,
  skillNameMax: 40,
  maxSkillsCount: 40,

  // Contact & Socials
  emailMax: 120,
  phoneMax: 24,
  facebookNameMax: 60,
  urlMax: 300,
  mediaPathMax: 500,

  // Projects
  maxProjectsCount: 24,
  projectTitleMax: 40,
  projectSlugMax: 60,
  projectRoleMax: 60,
  projectYearMin: 2000,
  projectYearMax: 2035,
  accentColorMax: 7,
  projectTaglineMax: 140,
  projectDescriptionMax: 800,
  projectTechMax: 32,
  maxProjectTechCount: 15,
  maxProjectGalleryCount: 12,

  // Client Reservations & Schedule
  reservationProjectTitleMin: 3,
  reservationProjectTitleMax: 80,
  reservationProjectDetailsMin: 10,
  reservationProjectDetailsMax: 500,
  reservationCategoryMax: 60,
  reservationTimelineMax: 60,
  reservationBudgetMax: 60,
  reservationChannelMax: 40,
  reservationContactHandleMax: 80,
  reservationAdminNoteMax: 300,
  reservationMeetingUrlMax: 300,
  availabilityOverrideReasonMax: 100,
  maxAdvanceBookingDays: 60,
} as const;

export const RESERVATION_CATEGORIES = [
  "Web Application",
  "Portfolio / Landing Page",
  "E-Commerce Store",
  "Business Analytics / Dashboard",
  "Mobile / Custom System",
] as const;

export const RESERVATION_TIMELINES = [
  "ASAP (Within 1 Week)",
  "1–2 Weeks",
  "3–4 Weeks",
  "1–2 Months",
  "Flexible",
] as const;

export const RESERVATION_BUDGETS = [
  "Student / Starter",
  "₱5,000 – ₱15,000",
  "₱15,000 – ₱30,000",
  "₱30,000+",
  "Let's Discuss",
] as const;

export const RESERVATION_CHANNELS = [
  "Google Meet",
  "Facebook Messenger",
  "Email",
  "Phone Call",
] as const;

/**
 * Removes ASCII control characters (except newline/tab when multiline is allowed)
 * and enforces a strict maximum character length.
 */
export function sanitizeText(
  raw: unknown,
  maxLength: number,
  options?: { multiline?: boolean }
): string {
  const str = typeof raw === "string" ? raw : String(raw ?? "");
  const cleaned = options?.multiline
    ? str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    : str.replace(/[\u0000-\u001F\u007F]/g, " ");
  return cleaned.trim().slice(0, maxLength);
}

/**
 * Allows only safe http(s) URLs (and optional '#' placeholder) to block javascript:/data: XSS.
 */
export function sanitizeExternalUrl(
  raw: unknown,
  maxLength: number = INPUT_LIMITS.urlMax,
  options?: { allowHash?: boolean }
): string {
  const trimmed = sanitizeText(raw, maxLength);
  if (!trimmed) return "";
  if (options?.allowHash && trimmed === "#") return "#";
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  return "";
}

/**
 * Allows relative local/API media paths ("/...") or safe http(s) image URLs.
 */
export function sanitizeMediaUrl(
  raw: unknown,
  fallback = "",
  maxLength: number = INPUT_LIMITS.mediaPathMax
): string {
  const trimmed = sanitizeText(raw, maxLength);
  if (!trimmed) return fallback;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return trimmed;
  return fallback;
}

export function clampInt(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}
