import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  assertSameOrigin,
  checkRateLimit,
  clearFailedAttempts,
  createSessionToken,
  getSessionCookieOptions,
  isAdminPasswordConfigured,
  recordFailedAttempt,
  verifyAdminPassword,
} from "@/lib/auth";
import { INPUT_LIMITS } from "@/lib/validation";

const MAX_LOGIN_BODY_BYTES = 1024;

function getClientKey(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return request.headers.get("x-real-ip") ?? "local";
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403 }
    );
  }

  if (!isAdminPasswordConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Admin portal is not configured yet. Set ADMIN_PASSWORD_HASH (or ADMIN_PASSWORD) in your Cloudflare Worker Variables & Secrets.",
      },
      { status: 503 }
    );
  }

  const clientKey = getClientKey(request);
  const limit = checkRateLimit(clientKey);

  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many failed attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} min.`,
      },
      { status: 429 }
    );
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_LOGIN_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Request payload is too large." },
      { status: 413 }
    );
  }

  let body: { password?: unknown };
  try {
    body = (await request.json()) as { password?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (
    password.length < INPUT_LIMITS.adminPasswordMin ||
    password.length > INPUT_LIMITS.adminPasswordMax
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: `Password must be ${INPUT_LIMITS.adminPasswordMax} characters or fewer.`,
      },
      { status: 400 }
    );
  }
  if (!verifyAdminPassword(password)) {
    const remaining = recordFailedAttempt(clientKey);
    return NextResponse.json(
      {
        ok: false,
        error:
          remaining > 0
            ? `Incorrect password. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
            : "Too many failed attempts. Locked for 10 minutes.",
      },
      { status: 401 }
    );
  }

  clearFailedAttempts(clientKey);

  const token = createSessionToken();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE_NAME, token, getSessionCookieOptions());
  return response;
}
