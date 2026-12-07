import "server-only";
import { runInBackground } from "@/lib/cloudflare-bindings";
import { formatFriendlyDate, formatTimeRange12h } from "@/lib/schedule-utils";
import {
  isAdminEmailDeliveryConfigured,
  sendOwnerEmail,
} from "@/lib/smtp-mailer";
import { formatFileSize } from "@/lib/validation";

const ADMIN_CONSOLE_URL = "https://khevcraft.luyahan007.workers.dev/admin";

// Per-IP cooldown for passive admin-access probes (/admin visits & K button opens) to prevent bot spam
const ACCESS_ALERT_COOLDOWN_MS = 3 * 60 * 1000;
const accessAlertCooldownMap = new Map<string, number>();

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatManilaTimestamp(date = new Date()): string {
  try {
    return (
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Manila",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(date) + " PHT"
    );
  } catch {
    return date.toISOString();
  }
}

export function extractRequestMeta(headers: Headers): {
  ip: string;
  userAgent: string;
  country: string;
} {
  const cfIp = headers.get("cf-connecting-ip");
  const forwarded = headers.get("x-forwarded-for");
  const ip =
    cfIp?.trim() ||
    forwarded?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "Unknown";
  const userAgent = (headers.get("user-agent") || "Unknown browser").slice(
    0,
    220
  );
  const country = (headers.get("cf-ipcountry") || "").trim().toUpperCase();
  return { ip, userAgent, country };
}

function shouldThrottleAccessAlert(key: string): boolean {
  const now = Date.now();
  const expiresAt = accessAlertCooldownMap.get(key) ?? 0;
  if (now < expiresAt) return true;
  accessAlertCooldownMap.set(key, now + ACCESS_ALERT_COOLDOWN_MS);
  if (accessAlertCooldownMap.size > 200) {
    for (const [k, exp] of accessAlertCooldownMap) {
      if (now >= exp) accessAlertCooldownMap.delete(k);
    }
  }
  return false;
}

function renderCardShell(params: {
  eyebrow: string;
  accentColor: string;
  heading: string;
  subtitle: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
}): string {
  const ctaHtml =
    params.ctaLabel && params.ctaHref
      ? `<div style="margin:22px 0 0;">
          <a href="${escapeHtml(params.ctaHref)}" style="display:inline-block;background:${params.accentColor};color:#ffffff;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;padding:11px 20px;border-radius:999px;">
            ${escapeHtml(params.ctaLabel)} ↗
          </a>
        </div>`
      : "";

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0b0c10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f4f4f6;">
    <div style="max-width:540px;margin:0 auto;background:#14151b;border:1px solid #262833;border-radius:18px;overflow:hidden;">
      <div style="height:3px;background:${params.accentColor};"></div>
      <div style="padding:26px 28px;">
        <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#9ea3b0;">${escapeHtml(params.eyebrow)}</p>
        <h1 style="margin:0 0 8px;font-size:21px;font-weight:700;color:#ffffff;line-height:1.25;">${escapeHtml(params.heading)}</h1>
        <p style="margin:0 0 18px;font-size:13px;line-height:1.55;color:#a8adb9;">${escapeHtml(params.subtitle)}</p>
        ${params.bodyHtml}
        ${ctaHtml}
        <p style="margin:20px 0 0;padding-top:14px;border-top:1px solid #232530;font-size:11px;color:#737887;">
          Sent automatically by KHEVCRAFT · ${escapeHtml(formatManilaTimestamp())}
        </p>
      </div>
    </div>
  </body>
</html>`;
}

function renderMetaRow(label: string, value: string): string {
  if (!value) return "";
  return `<tr>
    <td style="padding:7px 10px 7px 0;font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#8e94a4;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td>
    <td style="padding:7px 0;font-size:13px;color:#f4f4f6;vertical-align:top;word-break:break-word;">${escapeHtml(value)}</td>
  </tr>`;
}

export type NewInquiryNotificationInput = {
  clientName: string;
  clientEmail: string;
  slotDate: string;
  slotTime: string;
  slotEndTime: string;
  projectCategory: string;
  projectTitle: string;
  projectDetails: string;
  targetTimeline: string;
  budgetRange: string;
  preferredChannel: string;
  contactHandle: string;
  attachmentName: string;
  attachmentSize: number;
};

export async function notifyOwnerNewInquiry(
  input: NewInquiryNotificationInput
): Promise<void> {
  if (!isAdminEmailDeliveryConfigured()) return;

  const scheduleText = `${formatFriendlyDate(input.slotDate)} · ${formatTimeRange12h(
    input.slotTime,
    input.slotEndTime
  )} PHT`;
  const attachmentText = input.attachmentName
    ? `${input.attachmentName}${
        input.attachmentSize > 0 ? ` (${formatFileSize(input.attachmentSize)})` : ""
      }`
    : "";

  const subject = `New Project Inquiry: ${input.projectTitle} — ${input.clientName}`;
  const text = [
    `New KHEVCRAFT Project Inquiry`,
    ``,
    `Client: ${input.clientName}${input.clientEmail ? ` (${input.clientEmail})` : ""}`,
    `Schedule: ${scheduleText}`,
    `Project: ${input.projectTitle}`,
    `Category: ${input.projectCategory}`,
    `Budget: ${input.budgetRange}`,
    `Timeline: ${input.targetTimeline}`,
    `Meeting: ${input.preferredChannel}${input.contactHandle ? ` · ${input.contactHandle}` : ""}`,
    attachmentText ? `Attachment: ${attachmentText}` : "",
    ``,
    `Notes:`,
    input.projectDetails,
    ``,
    `Manage in Admin Console: ${ADMIN_CONSOLE_URL}`,
  ]
    .filter(Boolean)
    .join("\n");

  const rows = [
    renderMetaRow("Client", input.clientName),
    renderMetaRow("Email", input.clientEmail),
    renderMetaRow("Schedule", scheduleText),
    renderMetaRow("Category", input.projectCategory),
    renderMetaRow("Budget", input.budgetRange),
    renderMetaRow("Timeline", input.targetTimeline),
    renderMetaRow("Meeting", input.preferredChannel),
    renderMetaRow("Contact", input.contactHandle),
    renderMetaRow("Attachment", attachmentText),
  ].join("");

  const bodyHtml = `
    <div style="background:#0d0e13;border:1px solid #242632;border-radius:12px;padding:14px 16px;margin-bottom:14px;">
      <table role="presentation" style="width:100%;border-collapse:collapse;">${rows}</table>
    </div>
    <div style="background:#0d0e13;border:1px solid #242632;border-radius:12px;padding:14px 16px;">
      <p style="margin:0 0 6px;font-size:10px;letter-spacing:0.18em;text-transform:uppercase;color:#8e94a4;">Project Brief / Notes</p>
      <p style="margin:0;font-size:13px;line-height:1.65;color:#e6e8ef;white-space:pre-line;word-break:break-word;">${escapeHtml(input.projectDetails)}</p>
    </div>`;

  const html = renderCardShell({
    eyebrow: "KHEVCRAFT · NEW INQUIRY",
    accentColor: "#E8173A",
    heading: input.projectTitle,
    subtitle: `${input.clientName} booked a consultation slot and sent a private project brief.`,
    bodyHtml,
    ctaLabel: "Open Inquiries in Admin",
    ctaHref: ADMIN_CONSOLE_URL,
  });

  await runInBackground(
    sendOwnerEmail({
      subject,
      text,
      html,
      fromLabel: "KHEVCRAFT Inquiries",
    })
  );
}

export type NewReviewNotificationInput = {
  authorName: string;
  authorRole: string;
  rating: number;
  comment: string;
  isAnonymous: boolean;
  authorEmail?: string;
};

export async function notifyOwnerNewReview(
  input: NewReviewNotificationInput
): Promise<void> {
  if (!isAdminEmailDeliveryConfigured()) return;

  const clamped = Math.max(1, Math.min(5, Math.round(input.rating)));
  const stars = `${"★".repeat(clamped)}${"☆".repeat(5 - clamped)}`;
  const who = input.isAnonymous ? "Anonymous" : input.authorName;
  const providerLabel = input.isAnonymous ? "Anonymous Device" : "Google Account";

  const subject = `New ${clamped}★ Review from ${who} — KHEVCRAFT`;
  const text = [
    `New KHEVCRAFT Portfolio Rating & Comment`,
    ``,
    `Rating: ${stars} (${clamped}/5)`,
    `From: ${who} (${providerLabel})`,
    input.authorEmail ? `Email: ${input.authorEmail}` : "",
    input.authorRole ? `Role: ${input.authorRole}` : "",
    ``,
    `Comment:`,
    input.comment,
    ``,
    `Moderate in Admin Console: ${ADMIN_CONSOLE_URL}`,
  ]
    .filter(Boolean)
    .join("\n");

  const rows = [
    renderMetaRow("Reviewer", who),
    renderMetaRow("Account", providerLabel),
    renderMetaRow("Email", input.authorEmail || ""),
    renderMetaRow("Role", input.authorRole),
  ].join("");

  const bodyHtml = `
    <div style="background:#0d0e13;border:1px solid #242632;border-radius:12px;padding:14px 16px;margin-bottom:14px;">
      <div style="font-size:22px;letter-spacing:0.14em;color:#f59e0b;margin-bottom:8px;">${stars} <span style="font-size:13px;letter-spacing:normal;color:#9ea3b0;">(${clamped}/5)</span></div>
      <table role="presentation" style="width:100%;border-collapse:collapse;">${rows}</table>
    </div>
    <div style="background:#0d0e13;border:1px solid #242632;border-radius:12px;padding:14px 16px;">
      <p style="margin:0 0 6px;font-size:10px;letter-spacing:0.18em;text-transform:uppercase;color:#8e94a4;">Comment</p>
      <p style="margin:0;font-size:13px;line-height:1.65;color:#e6e8ef;white-space:pre-line;word-break:break-word;">${escapeHtml(input.comment)}</p>
    </div>`;

  const html = renderCardShell({
    eyebrow: "KHEVCRAFT · NEW RATING & COMMENT",
    accentColor: "#f59e0b",
    heading: `${clamped}-Star Review from ${who}`,
    subtitle: "Someone just rated and commented on your portfolio.",
    bodyHtml,
    ctaLabel: "Moderate Reviews",
    ctaHref: ADMIN_CONSOLE_URL,
  });

  await runInBackground(
    sendOwnerEmail({
      subject,
      text,
      html,
      fromLabel: "KHEVCRAFT Reviews",
    })
  );
}

export type AdminAccessAlertKind =
  | "direct_url"
  | "portal_opened"
  | "failed_password"
  | "rate_limited"
  | "failed_otp"
  | "login_success";

export type AdminAccessAlertInput = {
  kind: AdminAccessAlertKind;
  ip: string;
  userAgent: string;
  country?: string;
  detail?: string;
};

const ADMIN_ALERT_COPY: Record<
  AdminAccessAlertKind,
  {
    subjectPrefix: string;
    heading: string;
    subtitle: string;
    accentColor: string;
    throttle: boolean;
  }
> = {
  direct_url: {
    subjectPrefix: "Alert: Someone tried to open /admin",
    heading: "Unauthorized /admin Page Visit",
    subtitle:
      "Someone tried to visit your /admin URL directly without an active admin session and was redirected away.",
    accentColor: "#f59e0b",
    throttle: true,
  },
  portal_opened: {
    subjectPrefix: "Alert: Someone opened the Admin Login Portal",
    heading: "Admin Login Modal Opened",
    subtitle:
      "Someone clicked the Owner Admin button (or pressed Ctrl+Shift+K) on your site to open the admin password prompt.",
    accentColor: "#f59e0b",
    throttle: true,
  },
  failed_password: {
    subjectPrefix: "Security Alert: Failed Admin Password Attempt",
    heading: "Incorrect Admin Password Entered",
    subtitle:
      "Someone submitted an incorrect password at the KHEVCRAFT Owner Admin login screen.",
    accentColor: "#ef4444",
    throttle: false,
  },
  rate_limited: {
    subjectPrefix: "Security Alert: Admin Login Locked (Too Many Attempts)",
    heading: "Admin Login Rate-Limited",
    subtitle:
      "Multiple failed password attempts triggered a temporary 10-minute login lockout.",
    accentColor: "#dc2626",
    throttle: true,
  },
  failed_otp: {
    subjectPrefix: "Security Alert: Incorrect Admin OTP Entered",
    heading: "Failed Admin OTP Verification",
    subtitle:
      "Someone entered an incorrect 6-digit OTP code after passing the admin password step.",
    accentColor: "#ef4444",
    throttle: false,
  },
  login_success: {
    subjectPrefix: "Admin Console Unlocked — KHEVCRAFT",
    heading: "Owner Admin Session Started",
    subtitle:
      "Your 6-digit OTP was verified and the Owner Admin Console was opened.",
    accentColor: "#10b981",
    throttle: false,
  },
};

export async function notifyOwnerAdminAccessAttempt(
  input: AdminAccessAlertInput
): Promise<void> {
  if (!isAdminEmailDeliveryConfigured()) return;

  const meta = ADMIN_ALERT_COPY[input.kind];
  if (meta.throttle) {
    const throttleKey = `${input.kind}:${input.ip}`;
    if (shouldThrottleAccessAlert(throttleKey)) {
      return;
    }
  }

  const locationText = input.country ? `${input.ip} (${input.country})` : input.ip;
  const subject = `${meta.subjectPrefix} — KHEVCRAFT`;
  const text = [
    meta.heading,
    meta.subtitle,
    ``,
    `IP Address: ${locationText}`,
    `Browser / Device: ${input.userAgent}`,
    input.detail ? `Details: ${input.detail}` : "",
    `Time: ${formatManilaTimestamp()}`,
  ]
    .filter(Boolean)
    .join("\n");

  const rows = [
    renderMetaRow("Event", meta.heading),
    renderMetaRow("IP Address", locationText),
    renderMetaRow("Device / Browser", input.userAgent),
    renderMetaRow("Details", input.detail || ""),
  ].join("");

  const bodyHtml = `
    <div style="background:#0d0e13;border:1px solid #242632;border-radius:12px;padding:14px 16px;">
      <table role="presentation" style="width:100%;border-collapse:collapse;">${rows}</table>
    </div>`;

  const html = renderCardShell({
    eyebrow: "KHEVCRAFT · ADMIN ACCESS MONITOR",
    accentColor: meta.accentColor,
    heading: meta.heading,
    subtitle: meta.subtitle,
    bodyHtml,
    ctaLabel: "Open Admin Console",
    ctaHref: ADMIN_CONSOLE_URL,
  });

  await runInBackground(
    sendOwnerEmail({
      subject,
      text,
      html,
      fromLabel: "KHEVCRAFT Security",
    })
  );
}
