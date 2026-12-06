import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth";
import {
  getClientIpFromRequest,
  hashClientIp,
  hashDeviceToken,
  readVerifiedDeviceToken,
} from "@/lib/device-token";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  editClientReview,
  readPublicReviews,
  readReviewerCooldownState,
  ReviewForbiddenError,
} from "@/lib/reviews-store";
import { getVerifiedReviewer } from "@/lib/supabase-auth";
import { INPUT_LIMITS, sanitizeText } from "@/lib/validation";

const MAX_EDIT_BODY_BYTES = 4096;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_EDIT_BODY_BYTES) {
    return NextResponse.json(
      { error: "Request payload is too large." },
      { status: 413 }
    );
  }

  const { id: rawId } = await context.params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid review ID." }, { status: 400 });
  }

  let body: {
    comment?: unknown;
    rating?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const rawComment = typeof body.comment === "string" ? body.comment.trim() : "";
  if (
    rawComment.length < INPUT_LIMITS.reviewCommentMin ||
    rawComment.length > INPUT_LIMITS.reviewCommentMax
  ) {
    return NextResponse.json(
      {
        error: `Comment must be between ${INPUT_LIMITS.reviewCommentMin} and ${INPUT_LIMITS.reviewCommentMax} characters.`,
      },
      { status: 400 }
    );
  }
  const comment = sanitizeText(rawComment, INPUT_LIMITS.reviewCommentMax, {
    multiline: true,
  });

  let rating: number | undefined;
  if (body.rating !== undefined) {
    const parsed = Number(body.rating);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
      return NextResponse.json(
        { error: "Rating must be between 1 and 5 stars." },
        { status: 400 }
      );
    }
    rating = parsed;
  }

  const [verifiedReviewer, deviceToken] = await Promise.all([
    getVerifiedReviewer(),
    readVerifiedDeviceToken(),
  ]);

  const userId = verifiedReviewer?.userId ?? null;
  const deviceHash = hashDeviceToken(deviceToken);
  const ipHash = hashClientIp(getClientIpFromRequest(request));

  if (!userId && !deviceHash) {
    return NextResponse.json(
      { error: "You can only edit a review you posted from your account or device." },
      { status: 401 }
    );
  }

  try {
    const updated = await editClientReview({
      id,
      userId,
      deviceHash,
      comment,
      rating,
    });

    if (!updated) {
      return NextResponse.json({ error: "Review not found." }, { status: 404 });
    }

    const cooldownState = await readReviewerCooldownState({
      userId,
      deviceHash,
      ipHash,
    });
    const latest = await readPublicReviews({
      editableReviewIds: cooldownState.editableReviewIds,
    });

    return NextResponse.json({
      ok: true,
      review: updated,
      reviews: latest.reviews,
      summary: latest.summary,
      cooldown: cooldownState,
    });
  } catch (err) {
    if (err instanceof ReviewForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error(
      JSON.stringify({
        message: "Failed to edit client review",
        id,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Could not save your edited comment. Please try again." },
      { status: 500 }
    );
  }
}
