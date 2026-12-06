import { NextResponse } from "next/server";
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  deleteReservationAdmin,
  ReservationConflictError,
  updateReservationAdmin,
} from "@/lib/reservations-store";
import type { ReservationStatus } from "@/lib/types";
import {
  INPUT_LIMITS,
  sanitizeExternalUrl,
  sanitizeText,
} from "@/lib/validation";

const ALLOWED_STATUSES = new Set<ReservationStatus>([
  "pending",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "rejected",
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "Invalid reservation ID." },
      { status: 400 }
    );
  }

  let body: {
    status?: unknown;
    adminNote?: unknown;
    meetingUrl?: unknown;
    isArchived?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  let status: ReservationStatus | undefined;
  if (typeof body.status === "string" && body.status.trim() !== "") {
    const candidate = body.status.trim() as ReservationStatus;
    if (!ALLOWED_STATUSES.has(candidate)) {
      return NextResponse.json(
        { error: "Invalid reservation status." },
        { status: 400 }
      );
    }
    status = candidate;
  }

  const adminNote =
    body.adminNote !== undefined
      ? sanitizeText(body.adminNote, INPUT_LIMITS.reservationAdminNoteMax, {
          multiline: true,
        })
      : undefined;

  const meetingUrl =
    body.meetingUrl !== undefined
      ? sanitizeExternalUrl(
          body.meetingUrl,
          INPUT_LIMITS.reservationMeetingUrlMax
        )
      : undefined;

  const isArchived =
    typeof body.isArchived === "boolean" ? body.isArchived : undefined;

  try {
    const updated = await updateReservationAdmin(id, {
      status,
      adminNote,
      meetingUrl,
      isArchived,
    });
    if (!updated) {
      return NextResponse.json(
        { error: "Reservation not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, reservation: updated });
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
    return NextResponse.json(
      { error: "Could not update reservation." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "Invalid reservation ID." },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteReservationAdmin(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Inquiry not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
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
    return NextResponse.json(
      { error: "Could not delete inquiry." },
      { status: 500 }
    );
  }
}
