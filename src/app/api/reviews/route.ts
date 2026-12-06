import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import { createClientReview, readPublicReviews } from "@/lib/reviews-store";
import { getVerifiedReviewer } from "@/lib/supabase-auth";
import { INPUT_LIMITS, sanitizeText } from "@/lib/validation";

const RATE_WINDOW_MS = 1000 * 60 * 15; // 15 minutes
const MAX_REVIEWS_PER_WINDOW = 5;
const MAX_REVIEW_BODY_BYTES = 4096;

const reviewRateMap = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return request.headers.get("x-real-ip") ?? "local";
}

function checkReviewRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = reviewRateMap.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    reviewRateMap.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_REVIEWS_PER_WINDOW) {
    return false;
  }
  entry.count += 1;
  reviewRateMap.set(clientKey, entry);
  return true;
}

export async function GET() {
  const data = await readPublicReviews();
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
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

  const clientKey = getClientIp(request);
  if (!checkReviewRateLimit(clientKey)) {
    return NextResponse.json(
      { error: "Too many submissions. Please try again in a few minutes." },
      { status: 429 }
    );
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

  try {
    let userId: string | null = null;
    let authorName = "Anonymous";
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
    });

    const latest = await readPublicReviews();

    return NextResponse.json(
      {
        ok: true,
        review: created,
        summary: latest.summary,
        reviews: latest.reviews,
      },
      { status: 201 }
    );
  } catch (err) {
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
