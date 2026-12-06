import "server-only";
import { revalidatePath } from "next/cache";
import {
  getSupabaseAdminClient,
  getSupabaseReadClient,
  getSupabaseTokenWriter,
  isSupabaseConfigured,
} from "@/lib/supabase";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  addDaysToDateString,
  getManilaTodayDateString,
  resolveSlotEndTime,
} from "@/lib/schedule-utils";
import { INPUT_LIMITS } from "@/lib/validation";
import type { Json } from "@/lib/database.types";
import type {
  AdminReservationsPayload,
  AvailabilityOverride,
  AvailabilityRule,
  BookedSlot,
  ClientReservation,
  PublicQueueItem,
  PublicScheduleQueueData,
  ReservationAttachment,
  ReservationStatus,
} from "@/lib/types";

export class ReservationConflictError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 409) {
    super(message);
    this.name = "ReservationConflictError";
    this.statusCode = statusCode;
  }
}

const VALID_STATUSES = new Set<ReservationStatus>([
  "pending",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "rejected",
]);

function normalizeStatus(raw: unknown): ReservationStatus {
  const s = String(raw ?? "pending") as ReservationStatus;
  return VALID_STATUSES.has(s) ? s : "pending";
}

function normalizeReservation(raw: Record<string, unknown>): ClientReservation {
  const slotTime = String(raw.slotTime ?? raw.slot_time ?? "").slice(0, 5);
  const rawEnd = String(raw.slotEndTime ?? raw.slot_end_time ?? "").slice(0, 5);
  return {
    id: Number(raw.id),
    clientName: String(raw.clientName ?? raw.client_name ?? "Client").trim(),
    clientEmail: String(raw.clientEmail ?? raw.client_email ?? "").trim(),
    avatarUrl: String(raw.avatarUrl ?? raw.avatar_url ?? "").trim(),
    slotDate: String(raw.slotDate ?? raw.slot_date ?? "").slice(0, 10),
    slotTime,
    slotEndTime: resolveSlotEndTime(slotTime, rawEnd),
    projectCategory: String(
      raw.projectCategory ?? raw.project_category ?? "Web Application"
    ).trim(),
    projectTitle: String(raw.projectTitle ?? raw.project_title ?? "").trim(),
    projectDetails: String(
      raw.projectDetails ?? raw.project_details ?? ""
    ).trim(),
    targetTimeline: String(
      raw.targetTimeline ?? raw.target_timeline ?? "Flexible"
    ).trim(),
    budgetRange: String(
      raw.budgetRange ?? raw.budget_range ?? "Let's Discuss"
    ).trim(),
    preferredChannel: String(
      raw.preferredChannel ?? raw.preferred_channel ?? "Google Meet"
    ).trim(),
    contactHandle: String(
      raw.contactHandle ?? raw.contact_handle ?? ""
    ).trim(),
    attachmentName: String(
      raw.attachmentName ?? raw.attachment_name ?? ""
    ).trim(),
    attachmentSize: Math.max(
      0,
      Number(raw.attachmentSize ?? raw.attachment_size ?? 0) || 0
    ),
    status: normalizeStatus(raw.status),
    isArchived: Boolean(raw.isArchived ?? raw.is_archived ?? false),
    archivedAt:
      raw.archivedAt || raw.archived_at
        ? String(raw.archivedAt ?? raw.archived_at)
        : null,
    adminNote: String(raw.adminNote ?? raw.admin_note ?? "").trim(),
    meetingUrl: String(raw.meetingUrl ?? raw.meeting_url ?? "").trim(),
    createdAt: String(
      raw.createdAt ?? raw.created_at ?? new Date().toISOString()
    ),
  };
}

function normalizeRule(raw: Record<string, unknown>): AvailabilityRule {
  return {
    dayOfWeek: Number(raw.dayOfWeek ?? raw.day_of_week ?? 0),
    slotTime: String(raw.slotTime ?? raw.slot_time ?? "10:00").slice(0, 5),
    isActive:
      raw.isActive !== undefined
        ? Boolean(raw.isActive)
        : raw.is_active !== false,
  };
}

function normalizeOverride(raw: Record<string, unknown>): AvailabilityOverride {
  return {
    overrideDate: String(
      raw.overrideDate ?? raw.override_date ?? ""
    ).slice(0, 10),
    isBlocked:
      raw.isBlocked !== undefined
        ? Boolean(raw.isBlocked)
        : raw.is_blocked !== false,
    reason: String(raw.reason ?? "").trim(),
  };
}

function normalizeBookedSlot(raw: Record<string, unknown>): BookedSlot {
  const slotTime = String(raw.slotTime ?? raw.slot_time ?? "").slice(0, 5);
  const rawEnd = String(raw.slotEndTime ?? raw.slot_end_time ?? "").slice(0, 5);
  return {
    slotDate: String(raw.slotDate ?? raw.slot_date ?? "").slice(0, 10),
    slotTime,
    slotEndTime: resolveSlotEndTime(slotTime, rawEnd),
    status: normalizeStatus(raw.status),
  };
}

function normalizePublicQueueItem(raw: Record<string, unknown>): PublicQueueItem {
  const slotTime = String(raw.slotTime ?? "").slice(0, 5);
  const rawEnd = String(raw.slotEndTime ?? "").slice(0, 5);
  return {
    id: Number(raw.id),
    queueNumber: Number(raw.queueNumber ?? raw.queue_num ?? 1),
    displayName: String(raw.displayName ?? "Client").trim(),
    avatarUrl: String(raw.avatarUrl ?? "").trim(),
    slotDate: String(raw.slotDate ?? "").slice(0, 10),
    slotTime,
    slotEndTime: resolveSlotEndTime(slotTime, rawEnd),
    projectCategory: String(raw.projectCategory ?? "Web Application").trim(),
    status: normalizeStatus(raw.status),
  };
}

const PUBLIC_SCHEDULE_CACHE_TTL_MS = 10_000;
let cachedPublicSchedule: {
  key: string;
  value: PublicScheduleQueueData;
  expiresAt: number;
} | null = null;

function revalidateReservationRoutes() {
  cachedPublicSchedule = null;
  try {
    revalidatePath("/reserve");
    revalidatePath("/admin");
  } catch {
    // Ignore outside request context
  }
}

function mapBookingError(err: { code?: string; message?: string }): never {
  const msg = err.message ?? "";
  if (
    msg.includes("MAX_ACTIVE_BOOKINGS") ||
    msg.includes("client_reservations_one_active_per_user_uidx")
  ) {
    throw new ReservationConflictError(
      "You already have an active project inquiry in the queue. You can submit another project once your current inquiry is completed, cancelled, or rejected.",
      409
    );
  }
  if (
    err.code === "23505" ||
    msg.includes("SLOT_OVERLAP") ||
    msg.includes("client_reservations_active_slot_uidx") ||
    msg.includes("duplicate key")
  ) {
    throw new ReservationConflictError(
      "That time window overlaps with another client's reserved schedule. Please choose another free time range.",
      409
    );
  }
  if (msg.includes("INVALID_TIME_RANGE")) {
    throw new ReservationConflictError(
      "Please select a valid time range between 15 minutes and 4 hours.",
      400
    );
  }
  if (msg.includes("DATE_BLOCKED")) {
    throw new ReservationConflictError(
      "That date is currently unavailable on Khevin's schedule. Please pick another date.",
      409
    );
  }
  if (msg.includes("SLOT_UNAVAILABLE")) {
    throw new ReservationConflictError(
      "That time slot is not open for booking. Please select an available time.",
      400
    );
  }
  if (msg.includes("INVALID_ATTACHMENT_SIZE")) {
    throw new ReservationConflictError(
      "Attached file must be between 1 byte and 5 MB.",
      400
    );
  }
  if (msg.includes("INVALID_ATTACHMENT_TYPE")) {
    throw new ReservationConflictError(
      "Only PDF (.pdf) and Word (.doc, .docx) files are allowed.",
      400
    );
  }
  throw new Error(msg || "Could not complete reservation.");
}

export async function readPublicScheduleAndQueue(): Promise<PublicScheduleQueueData> {
  const empty: PublicScheduleQueueData = {
    rules: [],
    overrides: [],
    bookedSlots: [],
    queue: [],
  };
  const supabase = getSupabaseReadClient();
  if (!supabase) return empty;

  const fromDate = getManilaTodayDateString();
  const toDate = addDaysToDateString(
    fromDate,
    INPUT_LIMITS.maxAdvanceBookingDays
  );
  const cacheKey = `${fromDate}:${toDate}`;
  const now = Date.now();
  if (
    cachedPublicSchedule &&
    cachedPublicSchedule.key === cacheKey &&
    cachedPublicSchedule.expiresAt > now
  ) {
    return cachedPublicSchedule.value;
  }

  try {
    const { data, error } = await supabase.rpc(
      "get_public_schedule_and_queue",
      {
        p_from_date: fromDate,
        p_to_date: toDate,
      }
    );
    if (error || !data || typeof data !== "object") {
      throw error ?? new Error("Invalid schedule payload");
    }

    const obj = data as Record<string, unknown>;
    const result: PublicScheduleQueueData = {
      rules: Array.isArray(obj.rules)
        ? obj.rules.map((r) => normalizeRule(r as Record<string, unknown>))
        : [],
      overrides: Array.isArray(obj.overrides)
        ? obj.overrides.map((o) =>
            normalizeOverride(o as Record<string, unknown>)
          )
        : [],
      bookedSlots: Array.isArray(obj.bookedSlots)
        ? obj.bookedSlots.map((b) =>
            normalizeBookedSlot(b as Record<string, unknown>)
          )
        : [],
      queue: Array.isArray(obj.queue)
        ? obj.queue.map((q) =>
            normalizePublicQueueItem(q as Record<string, unknown>)
          )
        : [],
    };
    cachedPublicSchedule = {
      key: cacheKey,
      value: result,
      expiresAt: now + PUBLIC_SCHEDULE_CACHE_TTL_MS,
    };
    return result;
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "Failed to load public schedule & queue",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return empty;
  }
}

export async function readUserReservations(
  userId: string
): Promise<ClientReservation[]> {
  if (!isSupabaseConfigured() || !userId) return [];
  const supabaseAdmin = getSupabaseAdminClient();
  const tokenWriter = getSupabaseTokenWriter();

  try {
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("client_reservations")
        .select("*")
        .eq("user_id", userId)
        .eq("is_archived", false)
        .order("slot_date", { ascending: true })
        .order("slot_time", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((row) =>
        normalizeReservation(row as unknown as Record<string, unknown>)
      );
    }

    if (tokenWriter) {
      const { data, error } = await tokenWriter.client.rpc(
        "admin_list_user_reservations",
        { p_token: tokenWriter.token, p_user_id: userId }
      );
      if (error) throw error;
      const list = Array.isArray(data) ? data : [];
      return list.map((row) =>
        normalizeReservation(row as unknown as Record<string, unknown>)
      );
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "Failed to read user reservations",
        error: err instanceof Error ? err.message : String(err),
      })
    );
  }
  return [];
}

export type CreateReservationInput = {
  userId: string;
  clientName: string;
  clientEmail: string;
  avatarUrl: string;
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
  attachmentName?: string;
  attachmentSize?: number;
  attachmentBase64?: string;
  attachmentMime?: string;
};

export async function createClientReservation(
  input: CreateReservationInput
): Promise<ClientReservation> {
  if (!isSupabaseConfigured()) {
    throw new StorageUnavailableError(
      "Supabase database is not configured yet."
    );
  }

  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  // Prefer the atomic SQL RPC (enforces availability rules, blocked dates, max-2 cap, time-range overlap lock & attachment insert in one DB call)
  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_create_reservation",
      {
        p_token: tokenWriter.token,
        p_user_id: input.userId,
        p_client_name: input.clientName,
        p_client_email: input.clientEmail,
        p_avatar_url: input.avatarUrl,
        p_slot_date: input.slotDate,
        p_slot_time: input.slotTime,
        p_slot_end_time: input.slotEndTime,
        p_project_category: input.projectCategory,
        p_project_title: input.projectTitle,
        p_project_details: input.projectDetails,
        p_target_timeline: input.targetTimeline,
        p_budget_range: input.budgetRange,
        p_preferred_channel: input.preferredChannel,
        p_contact_handle: input.contactHandle,
        p_attachment_name: input.attachmentName ?? "",
        p_attachment_size: input.attachmentSize ?? 0,
        p_attachment_base64: input.attachmentBase64 ?? "",
        p_attachment_mime: input.attachmentMime || "application/pdf",
      }
    );

    if (error || !data) {
      mapBookingError(error ?? { message: "Failed to create reservation." });
    }

    revalidateReservationRoutes();
    return normalizeReservation(data as unknown as Record<string, unknown>);
  }

  if (supabaseAdmin) {
    const hasAttachment = Boolean(
      input.attachmentBase64 &&
        input.attachmentName &&
        (input.attachmentSize ?? 0) > 0
    );

    const { data, error } = await supabaseAdmin
      .from("client_reservations")
      .insert({
        user_id: input.userId,
        client_name: input.clientName,
        client_email: input.clientEmail,
        avatar_url: input.avatarUrl,
        slot_date: input.slotDate,
        slot_time: input.slotTime,
        slot_end_time: input.slotEndTime,
        project_category: input.projectCategory,
        project_title: input.projectTitle,
        project_details: input.projectDetails,
        target_timeline: input.targetTimeline,
        budget_range: input.budgetRange,
        preferred_channel: input.preferredChannel,
        contact_handle: input.contactHandle,
        attachment_name: hasAttachment ? input.attachmentName! : "",
        attachment_size: hasAttachment ? input.attachmentSize! : 0,
        status: "pending",
      })
      .select("*")
      .single();

    if (error || !data) {
      mapBookingError(error ?? { message: "Failed to create reservation." });
    }

    if (hasAttachment && input.attachmentBase64) {
      const hexBytes =
        "\\x" + Buffer.from(input.attachmentBase64, "base64").toString("hex");
      const { error: attError } = await supabaseAdmin
        .from("reservation_attachments")
        .insert({
          reservation_id: data.id,
          file_name: input.attachmentName!,
          mime_type: input.attachmentMime || "application/pdf",
          size_bytes: input.attachmentSize!,
          content_bytes: hexBytes,
        });
      if (attError) {
        await supabaseAdmin
          .from("client_reservations")
          .delete()
          .eq("id", data.id);
        throw new Error(attError.message);
      }
    }

    revalidateReservationRoutes();
    return normalizeReservation(data as unknown as Record<string, unknown>);
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}

function normalizeAttachment(
  raw: Record<string, unknown> | null
): ReservationAttachment | null {
  if (!raw) return null;
  const contentBase64 = String(
    raw.contentBase64 ?? raw.content_base64 ?? ""
  ).trim();
  if (!contentBase64) return null;
  return {
    fileName: String(raw.fileName ?? raw.file_name ?? "project-brief.pdf").trim(),
    mimeType: String(raw.mimeType ?? raw.mime_type ?? "application/pdf").trim(),
    sizeBytes: Math.max(0, Number(raw.sizeBytes ?? raw.size_bytes ?? 0) || 0),
    contentBase64,
  };
}

function decodeByteaToBase64(raw: unknown): string {
  if (typeof raw !== "string") return "";
  if (raw.startsWith("\\x") || raw.startsWith("\\X")) {
    return Buffer.from(raw.slice(2), "hex").toString("base64");
  }
  return raw;
}

export async function readReservationAttachmentAdmin(
  reservationId: number
): Promise<ReservationAttachment | null> {
  if (!isSupabaseConfigured()) return null;
  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_get_reservation_attachment",
      {
        p_token: tokenWriter.token,
        p_reservation_id: reservationId,
      }
    );
    if (error) throw new Error(error.message);
    return normalizeAttachment(
      (data as unknown as Record<string, unknown>) ?? null
    );
  }

  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from("reservation_attachments")
      .select("file_name, mime_type, size_bytes, content_bytes")
      .eq("reservation_id", reservationId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return {
      fileName: data.file_name,
      mimeType: data.mime_type,
      sizeBytes: data.size_bytes,
      contentBase64: decodeByteaToBase64(data.content_bytes),
    };
  }

  return null;
}

export async function readUserReservationAttachment(
  reservationId: number,
  userId: string
): Promise<ReservationAttachment | null> {
  if (!isSupabaseConfigured() || !userId) return null;
  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_get_user_reservation_attachment",
      {
        p_token: tokenWriter.token,
        p_reservation_id: reservationId,
        p_user_id: userId,
      }
    );
    if (error) throw new Error(error.message);
    return normalizeAttachment(
      (data as unknown as Record<string, unknown>) ?? null
    );
  }

  if (supabaseAdmin) {
    const { data: ownerRow, error: ownerErr } = await supabaseAdmin
      .from("client_reservations")
      .select("id")
      .eq("id", reservationId)
      .eq("user_id", userId)
      .maybeSingle();
    if (ownerErr) throw new Error(ownerErr.message);
    if (!ownerRow) return null;

    const { data, error } = await supabaseAdmin
      .from("reservation_attachments")
      .select("file_name, mime_type, size_bytes, content_bytes")
      .eq("reservation_id", reservationId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    return {
      fileName: data.file_name,
      mimeType: data.mime_type,
      sizeBytes: data.size_bytes,
      contentBase64: decodeByteaToBase64(data.content_bytes),
    };
  }

  return null;
}

export async function cancelUserReservation(
  id: number,
  userId: string
): Promise<boolean> {
  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_cancel_user_reservation",
      {
        p_token: tokenWriter.token,
        p_id: id,
        p_user_id: userId,
      }
    );
    if (error) throw new Error(error.message);
    revalidateReservationRoutes();
    return Boolean(data);
  }

  if (supabaseAdmin) {
    const { error, count } = await supabaseAdmin
      .from("client_reservations")
      .update({ status: "cancelled" }, { count: "exact" })
      .eq("id", id)
      .eq("user_id", userId)
      .in("status", ["pending", "confirmed"]);
    if (error) throw new Error(error.message);
    revalidateReservationRoutes();
    return (count ?? 0) > 0;
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}

export async function readAllReservationsAdmin(): Promise<AdminReservationsPayload> {
  const empty: AdminReservationsPayload = {
    reservations: [],
    rules: [],
    overrides: [],
  };
  if (!isSupabaseConfigured()) return empty;

  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  try {
    if (tokenWriter) {
      const { data, error } = await tokenWriter.client.rpc(
        "admin_list_reservations",
        { p_token: tokenWriter.token }
      );
      if (error || !data || typeof data !== "object") {
        throw error ?? new Error("Invalid admin reservations payload");
      }
      const obj = data as Record<string, unknown>;
      return {
        reservations: Array.isArray(obj.reservations)
          ? obj.reservations.map((r) =>
              normalizeReservation(r as Record<string, unknown>)
            )
          : [],
        rules: Array.isArray(obj.rules)
          ? obj.rules.map((r) => normalizeRule(r as Record<string, unknown>))
          : [],
        overrides: Array.isArray(obj.overrides)
          ? obj.overrides.map((o) =>
              normalizeOverride(o as Record<string, unknown>)
            )
          : [],
      };
    }

    if (supabaseAdmin) {
      const [resRes, rulesRes, overridesRes] = await Promise.all([
        supabaseAdmin
          .from("client_reservations")
          .select("*")
          .order("slot_date", { ascending: true })
          .order("slot_time", { ascending: true }),
        supabaseAdmin
          .from("availability_rules")
          .select("*")
          .order("day_of_week", { ascending: true })
          .order("slot_time", { ascending: true }),
        supabaseAdmin
          .from("availability_overrides")
          .select("*")
          .order("override_date", { ascending: true }),
      ]);
      if (resRes.error) throw resRes.error;
      return {
        reservations: (resRes.data ?? []).map((r) =>
          normalizeReservation(r as unknown as Record<string, unknown>)
        ),
        rules: (rulesRes.data ?? []).map((r) =>
          normalizeRule(r as unknown as Record<string, unknown>)
        ),
        overrides: (overridesRes.data ?? []).map((o) =>
          normalizeOverride(o as unknown as Record<string, unknown>)
        ),
      };
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "Failed to read admin reservations",
        error: err instanceof Error ? err.message : String(err),
      })
    );
  }
  return empty;
}

export async function updateReservationAdmin(
  id: number,
  patch: {
    status?: ReservationStatus;
    adminNote?: string;
    meetingUrl?: string;
    isArchived?: boolean;
  }
): Promise<ClientReservation | null> {
  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_update_reservation",
      {
        p_token: tokenWriter.token,
        p_id: id,
        p_status: patch.status ?? "",
        p_admin_note: (patch.adminNote !== undefined
          ? patch.adminNote
          : null) as unknown as string,
        p_meeting_url: (patch.meetingUrl !== undefined
          ? patch.meetingUrl
          : null) as unknown as string,
        p_is_archived:
          patch.isArchived !== undefined ? patch.isArchived : undefined,
      }
    );
    if (error) {
      if (error.message?.includes("client_reservations_one_active_per_user_uidx")) {
        throw new ReservationConflictError(
          "Cannot restore or re-activate this inquiry because this client already has another active project inquiry in the queue.",
          409
        );
      }
      if (error.code === "23505" || error.message?.includes("SLOT_OVERLAP")) {
        throw new ReservationConflictError(
          "Cannot restore or re-activate this inquiry because another active inquiry already occupies that date & time window.",
          409
        );
      }
      throw new Error(error.message);
    }
    revalidateReservationRoutes();
    return data
      ? normalizeReservation(data as unknown as Record<string, unknown>)
      : null;
  }

  if (supabaseAdmin) {
    const updateObj: {
      status?: ReservationStatus;
      admin_note?: string;
      meeting_url?: string;
      is_archived?: boolean;
      archived_at?: string | null;
    } = {};
    if (patch.status) updateObj.status = patch.status;
    if (patch.adminNote !== undefined) updateObj.admin_note = patch.adminNote;
    if (patch.meetingUrl !== undefined) updateObj.meeting_url = patch.meetingUrl;
    if (patch.isArchived !== undefined) {
      updateObj.is_archived = patch.isArchived;
      updateObj.archived_at = patch.isArchived
        ? new Date().toISOString()
        : null;
    }

    const { data, error } = await supabaseAdmin
      .from("client_reservations")
      .update(updateObj)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) {
      if (error.message?.includes("client_reservations_one_active_per_user_uidx")) {
        throw new ReservationConflictError(
          "Cannot restore or re-activate this inquiry because this client already has another active project inquiry in the queue.",
          409
        );
      }
      if (error.code === "23505" || error.message?.includes("SLOT_OVERLAP")) {
        throw new ReservationConflictError(
          "Cannot restore or re-activate this inquiry because another active inquiry already occupies that date & time window.",
          409
        );
      }
      throw new Error(error.message);
    }
    revalidateReservationRoutes();
    return data
      ? normalizeReservation(data as unknown as Record<string, unknown>)
      : null;
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}

export async function deleteReservationAdmin(id: number): Promise<boolean> {
  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_delete_reservation",
      {
        p_token: tokenWriter.token,
        p_id: id,
      }
    );
    if (error) {
      if (error.message?.includes("MUST_ARCHIVE_BEFORE_DELETE")) {
        throw new ReservationConflictError(
          "Archive this inquiry first before permanently deleting it.",
          409
        );
      }
      throw new Error(error.message);
    }
    revalidateReservationRoutes();
    return Boolean(data);
  }

  if (supabaseAdmin) {
    const { data: target, error: checkErr } = await supabaseAdmin
      .from("client_reservations")
      .select("id, is_archived")
      .eq("id", id)
      .maybeSingle();
    if (checkErr) throw new Error(checkErr.message);
    if (!target) return false;
    if (!target.is_archived) {
      throw new ReservationConflictError(
        "Archive this inquiry first before permanently deleting it.",
        409
      );
    }

    const { error, count } = await supabaseAdmin
      .from("client_reservations")
      .delete({ count: "exact" })
      .eq("id", id)
      .eq("is_archived", true);
    if (error) throw new Error(error.message);
    revalidateReservationRoutes();
    return (count ?? 0) === 1;
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}

export async function saveAvailabilityScheduleAdmin(
  rules: AvailabilityRule[],
  overrides: AvailabilityOverride[]
): Promise<void> {
  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { error } = await tokenWriter.client.rpc("admin_save_availability", {
      p_token: tokenWriter.token,
      p_rules: rules as unknown as Json,
      p_overrides: overrides as unknown as Json,
    });
    if (error) throw new Error(error.message);
    revalidateReservationRoutes();
    return;
  }

  if (supabaseAdmin) {
    const { error: delRulesErr } = await supabaseAdmin
      .from("availability_rules")
      .delete()
      .gt("id", 0);
    if (delRulesErr) throw new Error(delRulesErr.message);

    if (rules.length > 0) {
      const { error: insRulesErr } = await supabaseAdmin
        .from("availability_rules")
        .insert(
          rules.map((r) => ({
            day_of_week: r.dayOfWeek,
            slot_time: r.slotTime,
            is_active: r.isActive,
          }))
        );
      if (insRulesErr) throw new Error(insRulesErr.message);
    }

    const { error: delOvErr } = await supabaseAdmin
      .from("availability_overrides")
      .delete()
      .gt("id", 0);
    if (delOvErr) throw new Error(delOvErr.message);

    if (overrides.length > 0) {
      const { error: insOvErr } = await supabaseAdmin
        .from("availability_overrides")
        .insert(
          overrides.map((o) => ({
            override_date: o.overrideDate,
            is_blocked: o.isBlocked,
            reason: o.reason,
          }))
        );
      if (insOvErr) throw new Error(insOvErr.message);
    }
    revalidateReservationRoutes();
    return;
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}
