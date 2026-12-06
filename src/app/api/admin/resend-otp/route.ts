import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/auth";
import {
  ADMIN_OTP_COOKIE_NAME,
  getOtpCookieOptions,
  issueAndSendAdminOtp,
  OTP_RESEND_COOLDOWN_SECONDS,
  readOtpChallengeCookie,
} from "@/lib/admin-otp";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import { SmtpNotConfiguredError } from "@/lib/smtp-mailer";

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

  const existing = await readOtpChallengeCookie();
  if (!existing) {
    return NextResponse.json(
      {
        ok: false,
        expired: true,
        error:
          "Your OTP session expired. Please re-enter your admin password first.",
      },
      { status: 401 }
    );
  }

  const elapsedSec = (Date.now() - existing.issuedAtMs) / 1000;
  if (elapsedSec < OTP_RESEND_COOLDOWN_SECONDS) {
    const waitSec = Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - elapsedSec);
    return NextResponse.json(
      {
        ok: false,
        error: `Please wait ${waitSec}s before requesting another OTP code.`,
      },
      { status: 429 }
    );
  }

  try {
    const issued = await issueAndSendAdminOtp(getClientKey(request));
    const response = NextResponse.json({
      ok: true,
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
        message: "Failed to resend admin OTP email",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { ok: false, error: "Could not resend OTP email. Please try again." },
      { status: 502 }
    );
  }
}
