import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  createClientReservation,
  readPublicScheduleAndQueue,
  readUserReservations,
  ReservationConflictError,
} from "@/lib/reservations-store";
import { getVerifiedReviewer } from "@/lib/supabase-auth";
import { notifyOwnerNewInquiry } from "@/lib/owner-notifications";
import {
  addDaysToDateString,
  getManilaTimeString,
  getManilaTodayDateString,
  isValidIsoDate,
  isValidSlotTime,
  MAX_SLOT_DURATION_MINUTES,
  MIN_SLOT_DURATION_MINUTES,
  resolveSlotEndTime,
  timeToMinutes,
} from "@/lib/schedule-utils";
import {
  ATTACHMENT_MIME_BY_EXT,
  getAllowedAttachmentExt,
  INPUT_LIMITS,
  sanitizeAttachmentFilename,
  sanitizeText,
  type AllowedAttachmentExt,
} from "@/lib/validation";

const RATE_WINDOW_MS = 1000 * 60 * 15; // 15 minutes
const MAX_BOOKINGS_PER_WINDOW = 6;
const MAX_JSON_BODY_BYTES = 8192;
const MAX_MULTIPART_BODY_BYTES = INPUT_LIMITS.reservationPdfMaxBytes + 65536; // 5 MB attachment + form overhead

function hasValidAttachmentMagicBytes(
  ext: AllowedAttachmentExt,
  buf: Buffer
): boolean {
  if (ext === ".pdf") {
    if (buf.length < 5) return false;
    const header = buf.subarray(0, Math.min(buf.length, 1024));
    return header.includes(Buffer.from("%PDF-"));
  }
  if (ext === ".docx") {
    // OOXML Word files are ZIP archives starting with PK\x03\x04 containing [Content_Types].xml or word/
    const isZip =
      buf.length >= 30 &&
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      buf[2] === 0x03 &&
      buf[3] === 0x04;
    if (!isZip) return false;
    return (
      buf.includes(Buffer.from("[Content_Types].xml")) ||
      buf.includes(Buffer.from("word/"))
    );
  }
  if (ext === ".doc") {
    // Legacy Microsoft Word OLE2 Compound Document header (D0 CF 11 E0 A1 B1 1A E1)
    return (
      buf.length >= 8 &&
      buf[0] === 0xd0 &&
      buf[1] === 0xcf &&
      buf[2] === 0x11 &&
      buf[3] === 0xe0 &&
      buf[4] === 0xa1 &&
      buf[5] === 0xb1 &&
      buf[6] === 0x1a &&
      buf[7] === 0xe1
    );
  }
  return false;
}

const rateMap = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return request.headers.get("x-real-ip") ?? "local";
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || now >= entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_BOOKINGS_PER_WINDOW) return false;
  entry.count += 1;
  rateMap.set(key, entry);
  return true;
}

export async function GET() {
  const [scheduleAndQueue, verifiedUser] = await Promise.all([
    readPublicScheduleAndQueue(),
    getVerifiedReviewer(),
  ]);

  const myReservations = verifiedUser
    ? await readUserReservations(verifiedUser.userId)
    : [];

  return NextResponse.json(
    {
      ...scheduleAndQueue,
      myReservations,
      client: verifiedUser
        ? {
            name: verifiedUser.name,
            avatarUrl: verifiedUser.avatarUrl,
            email: verifiedUser.email,
          }
        : null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  const isMultipart = contentType.includes("multipart/form-data");
  const maxBodyBytes = isMultipart
    ? MAX_MULTIPART_BODY_BYTES
    : MAX_JSON_BODY_BYTES;

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
    return NextResponse.json(
      {
        error: isMultipart
          ? "Attached PDF is too large. Maximum file size is 5 MB."
          : "Request payload is too large.",
      },
      { status: 413 }
    );
  }

  const clientIp = getClientIp(request);
  if (!checkRateLimit(clientIp)) {
    return NextResponse.json(
      { error: "Too many inquiry attempts. Please wait a few minutes." },
      { status: 429 }
    );
  }

  // Must be authenticated with Google OAuth so the queue shows their verified face
  const verifiedUser = await getVerifiedReviewer();
  if (!verifiedUser) {
    return NextResponse.json(
      {
        error:
          "Please sign in with your Google account first to submit a project inquiry.",
      },
      { status: 401 }
    );
  }

  let body: {
    slotDate?: unknown;
    slotTime?: unknown;
    slotEndTime?: unknown;
    projectCategory?: unknown;
    projectTitle?: unknown;
    projectDetails?: unknown;
    targetTimeline?: unknown;
    budgetRange?: unknown;
    preferredChannel?: unknown;
    contactHandle?: unknown;
  };
  let attachmentFile: File | null = null;

  if (isMultipart) {
    try {
      const formData = await request.formData();
      body = {
        slotDate: formData.get("slotDate"),
        slotTime: formData.get("slotTime"),
        slotEndTime: formData.get("slotEndTime"),
        projectCategory: formData.get("projectCategory"),
        projectTitle: formData.get("projectTitle"),
        projectDetails: formData.get("projectDetails"),
        targetTimeline: formData.get("targetTimeline"),
        budgetRange: formData.get("budgetRange"),
        preferredChannel: formData.get("preferredChannel"),
        contactHandle: formData.get("contactHandle"),
      };
      const rawFile = formData.get("attachment");
      if (rawFile instanceof File && rawFile.size > 0) {
        attachmentFile = rawFile;
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid form data payload." },
        { status: 400 }
      );
    }
  } else {
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }
  }

  const slotDate =
    typeof body.slotDate === "string" ? body.slotDate.trim() : "";
  const slotTime =
    typeof body.slotTime === "string" ? body.slotTime.trim() : "";
  const rawEndTime =
    typeof body.slotEndTime === "string" ? body.slotEndTime.trim() : "";

  if (!isValidIsoDate(slotDate) || !isValidSlotTime(slotTime)) {
    return NextResponse.json(
      { error: "Please select a valid date and start time." },
      { status: 400 }
    );
  }

  const slotEndTime = rawEndTime
    ? rawEndTime
    : resolveSlotEndTime(slotTime);
  if (!isValidSlotTime(slotEndTime)) {
    return NextResponse.json(
      { error: "Please select a valid end time." },
      { status: 400 }
    );
  }

  const durationMinutes = timeToMinutes(slotEndTime) - timeToMinutes(slotTime);
  if (
    durationMinutes < MIN_SLOT_DURATION_MINUTES ||
    durationMinutes > MAX_SLOT_DURATION_MINUTES
  ) {
    return NextResponse.json(
      {
        error: `Please choose a time range between ${MIN_SLOT_DURATION_MINUTES} minutes and ${MAX_SLOT_DURATION_MINUTES / 60} hours (e.g., 7:00 PM – 8:00 PM).`,
      },
      { status: 400 }
    );
  }

  // Validate date window in Asia/Manila time (today through +60 days, and not in the past today)
  const todayPht = getManilaTodayDateString();
  const maxDatePht = addDaysToDateString(
    todayPht,
    INPUT_LIMITS.maxAdvanceBookingDays
  );

  if (slotDate < todayPht || slotDate > maxDatePht) {
    return NextResponse.json(
      {
        error: `Please choose a date between today and ${INPUT_LIMITS.maxAdvanceBookingDays} days ahead.`,
      },
      { status: 400 }
    );
  }

  if (slotDate === todayPht) {
    const currentPhtTime = getManilaTimeString();
    if (slotTime <= currentPhtTime) {
      return NextResponse.json(
        { error: "That time slot for today has already passed. Pick a later time." },
        { status: 400 }
      );
    }
  }

  const rawTitle =
    typeof body.projectTitle === "string" ? body.projectTitle.trim() : "";
  if (
    rawTitle.length < INPUT_LIMITS.reservationProjectTitleMin ||
    rawTitle.length > INPUT_LIMITS.reservationProjectTitleMax
  ) {
    return NextResponse.json(
      {
        error: `Project title must be between ${INPUT_LIMITS.reservationProjectTitleMin} and ${INPUT_LIMITS.reservationProjectTitleMax} characters.`,
      },
      { status: 400 }
    );
  }

  const rawDetails =
    typeof body.projectDetails === "string" ? body.projectDetails.trim() : "";
  if (
    rawDetails.length < INPUT_LIMITS.reservationProjectDetailsMin ||
    rawDetails.length > INPUT_LIMITS.reservationProjectDetailsMax
  ) {
    return NextResponse.json(
      {
        error: `Project details must be between ${INPUT_LIMITS.reservationProjectDetailsMin} and ${INPUT_LIMITS.reservationProjectDetailsMax} characters.`,
      },
      { status: 400 }
    );
  }

  const projectCategory =
    sanitizeText(body.projectCategory, INPUT_LIMITS.reservationCategoryMax) ||
    "Web Application";
  const projectTitle = sanitizeText(
    rawTitle,
    INPUT_LIMITS.reservationProjectTitleMax
  );
  const projectDetails = sanitizeText(
    rawDetails,
    INPUT_LIMITS.reservationProjectDetailsMax,
    { multiline: true }
  );
  const targetTimeline =
    sanitizeText(body.targetTimeline, INPUT_LIMITS.reservationTimelineMax) ||
    "Flexible";
  const budgetRange =
    sanitizeText(body.budgetRange, INPUT_LIMITS.reservationBudgetMax) ||
    "Let's Discuss";
  const preferredChannel =
    sanitizeText(body.preferredChannel, INPUT_LIMITS.reservationChannelMax) ||
    "Google Meet";
  const contactHandle = sanitizeText(
    body.contactHandle,
    INPUT_LIMITS.reservationContactHandleMax
  );

  // Validate optional PDF / Word (.pdf, .doc, .docx) project brief attachment
  let attachmentName = "";
  let attachmentSize = 0;
  let attachmentBase64 = "";
  let attachmentMime = "application/pdf";

  if (attachmentFile) {
    if (attachmentFile.size > INPUT_LIMITS.reservationPdfMaxBytes) {
      return NextResponse.json(
        { error: "Attached file must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const ext = getAllowedAttachmentExt(
      attachmentFile.name || "",
      attachmentFile.type
    );
    if (!ext) {
      return NextResponse.json(
        {
          error:
            "Only PDF (.pdf) and Word (.doc, .docx) files are allowed for project attachments.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await attachmentFile.arrayBuffer());
    if (
      buffer.length < 5 ||
      buffer.length > INPUT_LIMITS.reservationPdfMaxBytes ||
      !hasValidAttachmentMagicBytes(ext, buffer)
    ) {
      return NextResponse.json(
        {
          error:
            "The uploaded file does not appear to be a valid PDF or Word document.",
        },
        { status: 400 }
      );
    }

    attachmentName = sanitizeAttachmentFilename(
      attachmentFile.name || `project-brief${ext}`,
      ext
    );
    attachmentSize = buffer.length;
    attachmentBase64 = buffer.toString("base64");
    attachmentMime = ATTACHMENT_MIME_BY_EXT[ext];
  }

  try {
    const reservation = await createClientReservation({
      userId: verifiedUser.userId,
      clientName: verifiedUser.name,
      clientEmail: verifiedUser.email,
      avatarUrl: verifiedUser.avatarUrl,
      slotDate,
      slotTime,
      slotEndTime,
      projectCategory,
      projectTitle,
      projectDetails,
      targetTimeline,
      budgetRange,
      preferredChannel,
      contactHandle,
      attachmentName,
      attachmentSize,
      attachmentBase64,
      attachmentMime,
    });

    const [latestSchedule, myReservations] = await Promise.all([
      readPublicScheduleAndQueue(),
      readUserReservations(verifiedUser.userId),
      notifyOwnerNewInquiry({
        clientName: verifiedUser.name,
        clientEmail: verifiedUser.email,
        slotDate,
        slotTime,
        slotEndTime,
        projectCategory,
        projectTitle,
        projectDetails,
        targetTimeline,
        budgetRange,
        preferredChannel,
        contactHandle,
        attachmentName,
        attachmentSize,
      }),
    ]);

    return NextResponse.json(
      {
        ok: true,
        reservation,
        ...latestSchedule,
        myReservations,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof ReservationConflictError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.statusCode }
      );
    }
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error(
      JSON.stringify({
        message: "Failed to create client reservation",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Could not save your reservation. Please try again." },
      { status: 500 }
    );
  }
}
