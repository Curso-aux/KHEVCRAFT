import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  assertSameOrigin,
  createSessionToken,
  getSessionCookieOptions,
} from "@/lib/auth";
import {
  ADMIN_OTP_COOKIE_NAME,
  getOtpCookieOptions,
  readOtpChallengeCookie,
  verifyAdminOtpChallenge,
} from "@/lib/admin-otp";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  extractRequestMeta,
  notifyOwnerAdminAccessAttempt,
} from "@/lib/owner-notifications";

const MAX_BODY_BYTES = 512;

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403 }
    );
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Request payload is too large." },
      { status: 413 }
    );
  }

  const challenge = await readOtpChallengeCookie();
  if (!challenge) {
    return NextResponse.json(
      {
        ok: false,
        expired: true,
        error:
          "Your OTP session expired. Please re-enter your admin password for a new code.",
      },
      { status: 401 }
    );
  }

  let body: { otp?: unknown };
  try {
    body = (await request.json()) as { otp?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const otp =
    typeof body.otp === "string" ? body.otp.replace(/\s+/g, "").trim() : "";
  if (!/^\d{6}$/.test(otp)) {
    return NextResponse.json(
      { ok: false, error: "Please enter the 6-digit numeric OTP code." },
      { status: 400 }
    );
  }

  try {
    const reqMeta = extractRequestMeta(request.headers);
    const result = await verifyAdminOtpChallenge(challenge.challengeId, otp);

    if (result.ok) {
      await notifyOwnerAdminAccessAttempt({
        kind: "login_success",
        ip: reqMeta.ip,
        userAgent: reqMeta.userAgent,
        country: reqMeta.country,
        detail: "2-step Password + Email OTP verified",
      });
      const token = createSessionToken();
      const response = NextResponse.json({ ok: true });
      response.cookies.set(ADMIN_COOKIE_NAME, token, getSessionCookieOptions());
      response.cookies.set(ADMIN_OTP_COOKIE_NAME, "", getOtpCookieOptions(0));
      return response;
    }

    if (result.reason === "MISMATCH") {
      const rem = result.remaining ?? 0;
      await notifyOwnerAdminAccessAttempt({
        kind: "failed_otp",
        ip: reqMeta.ip,
        userAgent: reqMeta.userAgent,
        country: reqMeta.country,
        detail: `Incorrect 6-digit OTP (${rem} attempt${rem === 1 ? "" : "s"} remaining)`,
      });
      return NextResponse.json(
        {
          ok: false,
          error: `Incorrect OTP code. ${rem} attempt${rem === 1 ? "" : "s"} remaining.`,
        },
        { status: 401 }
      );
    }

    if (result.reason === "LOCKED") {
      await notifyOwnerAdminAccessAttempt({
        kind: "failed_otp",
        ip: reqMeta.ip,
        userAgent: reqMeta.userAgent,
        country: reqMeta.country,
        detail: "OTP challenge locked after too many incorrect codes",
      });
    }

    const message =
      result.reason === "EXPIRED"
        ? "That OTP code has expired. Please request a new code."
        : result.reason === "LOCKED"
          ? "Too many incorrect OTP attempts. Please re-enter your admin password for a fresh code."
          : "This OTP challenge is no longer valid. Please re-enter your admin password.";

    const response = NextResponse.json(
      {
        ok: false,
        expired: true,
        error: message,
      },
      { status: result.reason === "LOCKED" ? 429 : 401 }
    );
    response.cookies.set(ADMIN_OTP_COOKIE_NAME, "", getOtpCookieOptions(0));
    return response;
  } catch (err) {
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: 503 }
      );
    }
    console.error(
      JSON.stringify({
        message: "Failed to verify admin OTP",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { ok: false, error: "Could not verify OTP. Please try again." },
      { status: 500 }
    );
  }
}
