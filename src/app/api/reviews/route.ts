import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth";
import {
  attachDeviceCookie,
  getClientIpFromRequest,
  getOrCreateDeviceToken,
  hashClientIp,
  hashDeviceToken,
  readVerifiedDeviceToken,
} from "@/lib/device-token";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  createClientReview,
  readPublicReviews,
  readReviewerCooldownState,
  ReviewCooldownError,
} from "@/lib/reviews-store";
import { getVerifiedReviewer } from "@/lib/supabase-auth";
import { notifyOwnerNewReview } from "@/lib/owner-notifications";
import { INPUT_LIMITS, sanitizeText } from "@/lib/validation";

const MAX_REVIEW_BODY_BYTES = 4096;

export async function GET(request: Request) {
  const [verifiedReviewer, deviceToken] = await Promise.all([
    getVerifiedReviewer(),
    readVerifiedDeviceToken(),
  ]);

  const deviceHash = hashDeviceToken(deviceToken);
  const ipHash = hashClientIp(getClientIpFromRequest(request));

  const cooldownState = await readReviewerCooldownState({
    userId: verifiedReviewer?.userId ?? null,
    deviceHash,
    ipHash,
  });

  const data = await readPublicReviews({
    editableReviewIds: cooldownState.editableReviewIds,
  });

  return NextResponse.json(
    {
      ...data,
      cooldown: cooldownState,
    },
    {
      headers: { "Cache-Control": "no-store" },
    }
  );
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REVIEW_BODY_BYTES) {
    return NextResponse.json(
      { error: "Request payload is too large." },
      { status: 413 }
    );
  }

  let body: {
    rating?: unknown;
    comment?: unknown;
    authorRole?: unknown;
    isAnonymous?: unknown;
    website?: unknown; // Honeypot field
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  // Silently ignore bot submissions filling the hidden honeypot field
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json(
      { error: "Please select a star rating from 1 to 5." },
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

  const isAnonymous = Boolean(body.isAnonymous);
  const rawRole =
    typeof body.authorRole === "string" ? body.authorRole.trim() : "";
  if (rawRole.length > INPUT_LIMITS.reviewAuthorRoleMax) {
    return NextResponse.json(
      {
        error: `Role / Company must be ${INPUT_LIMITS.reviewAuthorRoleMax} characters or fewer.`,
      },
      { status: 400 }
    );
  }
  const authorRole = sanitizeText(rawRole, INPUT_LIMITS.reviewAuthorRoleMax);

  const device = await getOrCreateDeviceToken();
  const deviceHash = hashDeviceToken(device.token);
  const ipHash = hashClientIp(getClientIpFromRequest(request));

  try {
    let userId: string | null = null;
    let authorName = "Anonymous";
    let authorEmail = "";
    let avatarUrl = "";

    if (!isAnonymous) {
      const reviewer = await getVerifiedReviewer();
      if (!reviewer) {
        return NextResponse.json(
          {
            error:
              "Sign in with Google to show your name & profile picture, or turn on 'Comment anonymously'.",
          },
          { status: 401 }
        );
      }
      userId = reviewer.userId;
      authorName = reviewer.name;
      authorEmail = reviewer.email;
      avatarUrl = reviewer.avatarUrl;
    }

    const created = await createClientReview({
      userId,
      authorName,
      authorRole: isAnonymous ? "" : authorRole,
      avatarUrl,
      authProvider: isAnonymous ? "anonymous" : "google",
      rating,
      comment,
      isAnonymous,
      deviceHash,
      ipHash,
    });

    const [cooldownState] = await Promise.all([
      readReviewerCooldownState({
        userId,
        deviceHash,
        ipHash,
      }),
      notifyOwnerNewReview({
        authorName,
        authorRole: isAnonymous ? "" : authorRole,
        rating,
        comment,
        isAnonymous,
        authorEmail,
      }),
    ]);
    const latest = await readPublicReviews({
      editableReviewIds: cooldownState.editableReviewIds,
    });

    const response = NextResponse.json(
      {
        ok: true,
        review: created,
        summary: latest.summary,
        reviews: latest.reviews,
        cooldown: cooldownState,
      },
      { status: 201 }
    );
    attachDeviceCookie(response, device.cookieValue);
    return response;
  } catch (err) {
    if (err instanceof ReviewCooldownError) {
      const response = NextResponse.json(
        {
          error: err.message,
          cooldownKind: err.kind,
          nextAllowedAt: err.nextAllowedAt,
        },
        { status: err.statusCode }
      );
      if (device.isNew) {
        attachDeviceCookie(response, device.cookieValue);
      }
      return response;
    }
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error(
      JSON.stringify({
        message: "Failed to create client review",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Could not save your review. Please try again." },
      { status: 500 }
    );
  }
}
