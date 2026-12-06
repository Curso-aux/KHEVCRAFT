import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  cancelUserReservation,
  readPublicScheduleAndQueue,
  readUserReservations,
} from "@/lib/reservations-store";
import { getVerifiedReviewer } from "@/lib/supabase-auth";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const verifiedUser = await getVerifiedReviewer();
  if (!verifiedUser) {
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
    const cancelled = await cancelUserReservation(id, verifiedUser.userId);
    if (!cancelled) {
      return NextResponse.json(
        { error: "Reservation not found or cannot be cancelled." },
        { status: 404 }
      );
    }

    const [latestSchedule, myReservations] = await Promise.all([
      readPublicScheduleAndQueue(),
      readUserReservations(verifiedUser.userId),
    ]);

    return NextResponse.json({
      ok: true,
      ...latestSchedule,
      myReservations,
    });
  } catch (err) {
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: "Could not cancel reservation." },
      { status: 500 }
    );
  }
}
