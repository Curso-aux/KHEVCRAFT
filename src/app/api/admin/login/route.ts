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

function getClientKey(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return request.headers.get("x-real-ip") ?? "local";
}

export async function POST(request: Request) {
<<<<<<< HEAD
  if (!isAdminPasswordConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Admin portal is not configured yet. Set ADMIN_PASSWORD in your Cloudflare Worker Variables & Secrets.",
      },
      { status: 503 }
=======
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403 }
>>>>>>> 7bdfe2c36c9f982c76743ed7c620f791d61be4b7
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
