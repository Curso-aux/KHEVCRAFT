import { NextResponse } from "next/server";
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  deleteClientReview,
  setReviewVisibility,
} from "@/lib/reviews-store";

function parseId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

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
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid review ID." }, { status: 400 });
  }

  let body: { isVisible?: unknown };
  try {
    body = (await request.json()) as { isVisible?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (typeof body.isVisible !== "boolean") {
    return NextResponse.json(
      { error: "Field isVisible must be a boolean." },
      { status: 400 }
    );
  }

  try {
    const updated = await setReviewVisibility(id, body.isVisible);
    if (!updated) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, review: updated });
  } catch (err) {
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: "Could not update review visibility." },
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
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid review ID." }, { status: 400 });
  }

  try {
    const deleted = await deleteClientReview(id);
    if (!deleted) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: "Could not delete review." },
      { status: 500 }
    );
  }
}
