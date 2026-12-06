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
  reservationProjectDetailsMin: 3,
  reservationProjectDetailsMax: 500,
  reservationCategoryMax: 60,
  reservationTimelineMax: 60,
  reservationBudgetMax: 60,
  reservationChannelMax: 40,
  reservationContactHandleMax: 80,
  reservationAdminNoteMax: 300,
  reservationMeetingUrlMax: 300,
  reservationPdfNameMax: 120,
  reservationPdfMaxBytes: 5 * 1024 * 1024, // 5 MB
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

export type AllowedAttachmentExt = ".pdf" | ".doc" | ".docx";

export const ATTACHMENT_MIME_BY_EXT: Record<AllowedAttachmentExt, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export function getAllowedAttachmentExt(
  filename: string,
  mimeType?: string
): AllowedAttachmentExt | null {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".pdf")) return ".pdf";
  if (lower.endsWith(".docx")) return ".docx";
  if (lower.endsWith(".doc")) return ".doc";

  const mime = (mimeType || "").trim().toLowerCase();
  if (mime === "application/pdf") return ".pdf";
  if (
    mime ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return ".docx";
  }
  if (mime === "application/msword") return ".doc";
  return null;
}

export function getAttachmentBadgeLabel(filename: string): "PDF" | "DOC" | "DOCX" {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith(".docx")) return "DOCX";
  if (lower.endsWith(".doc")) return "DOC";
  return "PDF";
}

export function isPdfFilename(filename: string): boolean {
  return filename.trim().toLowerCase().endsWith(".pdf");
}

/**
 * Produces a safe, clean attachment display/download filename (no path traversal,
 * quotes, or control chars, preserving the validated .pdf / .doc / .docx extension).
 */
export function sanitizeAttachmentFilename(
  raw: string,
  ext: AllowedAttachmentExt = ".pdf"
): string {
  const base = raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/^.*[\\/]/, "")
    .replace(/["'<>:|?*\\\/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const withoutExt =
    base.replace(/\.(pdf|docx?|PDF|DOCX?)$/i, "").trim() || "project-brief";
  const trimmed = withoutExt
    .slice(0, INPUT_LIMITS.reservationPdfNameMax - ext.length)
    .trim();
  return `${trimmed || "project-brief"}${ext}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
