import { NextResponse } from "next/server";
import {
  assertSameOrigin,
  checkRateLimit,
  clearFailedAttempts,
  isAdminPasswordConfigured,
  recordFailedAttempt,
  verifyAdminPassword,
} from "@/lib/auth";
import {
  ADMIN_OTP_COOKIE_NAME,
  getOtpCookieOptions,
  issueAndSendAdminOtp,
} from "@/lib/admin-otp";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  extractRequestMeta,
  notifyOwnerAdminAccessAttempt,
} from "@/lib/owner-notifications";
import { SmtpNotConfiguredError } from "@/lib/smtp-mailer";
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
  const reqMeta = extractRequestMeta(request.headers);
  const limit = checkRateLimit(clientKey);

  if (!limit.allowed) {
    await notifyOwnerAdminAccessAttempt({
      kind: "rate_limited",
      ip: reqMeta.ip,
      userAgent: reqMeta.userAgent,
      country: reqMeta.country,
      detail: `Blocked after repeated failed attempts (${Math.ceil(limit.retryAfterSeconds / 60)} min remaining)`,
    });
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
    await notifyOwnerAdminAccessAttempt({
      kind: remaining > 0 ? "failed_password" : "rate_limited",
      ip: reqMeta.ip,
      userAgent: reqMeta.userAgent,
      country: reqMeta.country,
      detail:
        remaining > 0
          ? `Incorrect admin password (${remaining} attempt${remaining === 1 ? "" : "s"} left before lockout)`
          : "Incorrect admin password — triggered 10-minute lockout",
    });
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

  try {
    const issued = await issueAndSendAdminOtp(clientKey);
    const response = NextResponse.json({
      ok: true,
      otpRequired: true,
      maskedEmail: issued.maskedEmail,
      expiresInSeconds: issued.expiresInSeconds,
    });
    response.cookies.set(
      ADMIN_OTP_COOKIE_NAME,
      issued.cookieValue,
      getOtpCookieOptions()
    );
    return response;
  } catch (err) {
    if (err instanceof SmtpNotConfiguredError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: 503 }
      );
    }
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: 503 }
      );
    }
    console.error(
      JSON.stringify({
        message: "Failed to send admin login OTP email",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      {
        ok: false,
        error:
          "Password verified, but failed to send OTP email. Verify your Gmail App Password in SMTP_PASS and try again.",
      },
      { status: 502 }
    );
  }
}
