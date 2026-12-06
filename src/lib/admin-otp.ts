import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import {
  getSupabaseAdminClient,
  getSupabaseTokenWriter,
  isSupabaseConfigured,
} from "@/lib/supabase";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import {
  getAdminOtpRecipientEmail,
  isAdminEmailDeliveryConfigured,
  sendAdminOtpEmail,
  SmtpNotConfiguredError,
} from "@/lib/smtp-mailer";

export const ADMIN_OTP_COOKIE_NAME = "khevcraft_admin_otp_challenge";
export const OTP_TTL_SECONDS = 300; // 5 minutes
export const OTP_RESEND_COOLDOWN_SECONDS = 30;

function signChallengePayload(payload: string): string {
  const { adminSessionSecret } = getServerEnv();
  return crypto
    .createHmac("sha256", adminSessionSecret)
    .update(`admin-otp-cookie:${payload}`)
    .digest("base64url");
}

export function createOtpChallengeCookie(
  challengeId: string,
  issuedAtMs: number = Date.now()
): string {
  const expiresAtMs = issuedAtMs + OTP_TTL_SECONDS * 1000;
  const payload = `${challengeId}.${issuedAtMs}.${expiresAtMs}`;
  const sig = signChallengePayload(payload);
  return `${payload}.${sig}`;
}

export function parseOtpChallengeCookie(
  raw: string | undefined
): { challengeId: string; issuedAtMs: number; expiresAtMs: number } | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [challengeId, issuedStr, expStr, providedSig] = parts;
  if (!/^[a-f0-9]{32}$/i.test(challengeId)) return null;

  const issuedAtMs = Number(issuedStr);
  const expiresAtMs = Number(expStr);
  if (
    !Number.isFinite(issuedAtMs) ||
    !Number.isFinite(expiresAtMs) ||
    expiresAtMs <= Date.now()
  ) {
    return null;
  }

  const payload = `${challengeId}.${issuedStr}.${expStr}`;
  const expectedSig = signChallengePayload(payload);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  return { challengeId, issuedAtMs, expiresAtMs };
}

export async function readOtpChallengeCookie() {
  const cookieStore = await cookies();
  return parseOtpChallengeCookie(cookieStore.get(ADMIN_OTP_COOKIE_NAME)?.value);
}

export function getOtpCookieOptions(maxAge: number = OTP_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}

export function hashAdminOtp(challengeId: string, otpCode: string): string {
  const { adminSessionSecret } = getServerEnv();
  return crypto
    .createHmac("sha256", adminSessionSecret)
    .update(`admin-otp-code:${challengeId}:${otpCode}`)
    .digest("hex");
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  if (local.length <= 3) return `${local[0] ?? "*"}***@${domain}`;
  const head = local.slice(0, 2);
  const tail = local.slice(-2);
  return `${head}****${tail}@${domain}`;
}

export async function issueAndSendAdminOtp(clientIp?: string): Promise<{
  challengeId: string;
  cookieValue: string;
  maskedEmail: string;
  expiresInSeconds: number;
}> {
  if (!isAdminEmailDeliveryConfigured()) {
    throw new SmtpNotConfiguredError();
  }
  if (!isSupabaseConfigured()) {
    throw new StorageUnavailableError(
      "Supabase database is not configured for OTP verification."
    );
  }

  const recipientEmail = getAdminOtpRecipientEmail();
  const challengeId = crypto.randomBytes(16).toString("hex");
  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashAdminOtp(challengeId, otp);

  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { error } = await tokenWriter.client.rpc(
      "admin_create_otp_challenge",
      {
        p_token: tokenWriter.token,
        p_challenge_id: challengeId,
        p_otp_hash: otpHash,
        p_recipient_email: recipientEmail,
        p_ttl_seconds: OTP_TTL_SECONDS,
      }
    );
    if (error) {
      throw new Error(`Could not create OTP challenge: ${error.message}`);
    }
  } else if (supabaseAdmin) {
    const expiresAt = new Date(
      Date.now() + OTP_TTL_SECONDS * 1000
    ).toISOString();
    await supabaseAdmin
      .from("admin_otp_challenges")
      .update({ consumed_at: new Date().toISOString() })
      .is("consumed_at", null);

    const { error } = await supabaseAdmin.from("admin_otp_challenges").insert({
      id: challengeId,
      otp_hash: otpHash,
      recipient_email: recipientEmail,
      attempts: 0,
      max_attempts: 5,
      expires_at: expiresAt,
    });
    if (error) {
      throw new Error(`Could not create OTP challenge: ${error.message}`);
    }
  } else {
    throw new StorageUnavailableError(
      "Supabase write credentials are not configured on the server."
    );
  }

  // Send the 6-digit OTP via Gmail SMTPS (port 465 TLS) or Resend
  await sendAdminOtpEmail({
    otp,
    expiresMinutes: Math.round(OTP_TTL_SECONDS / 60),
    clientIp,
  });

  const cookieValue = createOtpChallengeCookie(challengeId, Date.now());
  return {
    challengeId,
    cookieValue,
    maskedEmail: maskEmailAddress(recipientEmail),
    expiresInSeconds: OTP_TTL_SECONDS,
  };
}

export type VerifyOtpResult = {
  ok: boolean;
  reason: "VERIFIED" | "MISMATCH" | "EXPIRED" | "LOCKED" | "INVALID";
  remaining?: number;
};

export async function verifyAdminOtpChallenge(
  challengeId: string,
  otpCode: string
): Promise<VerifyOtpResult> {
  if (!isSupabaseConfigured()) {
    throw new StorageUnavailableError(
      "Supabase database is not configured for OTP verification."
    );
  }

  const otpHash = hashAdminOtp(challengeId, otpCode);
  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_verify_otp_challenge",
      {
        p_token: tokenWriter.token,
        p_challenge_id: challengeId,
        p_otp_hash: otpHash,
      }
    );
    if (error) {
      throw new Error(`OTP verification failed: ${error.message}`);
    }
    const obj = (data ?? {}) as Record<string, unknown>;
    return {
      ok: Boolean(obj.ok),
      reason: String(obj.reason ?? "INVALID") as VerifyOtpResult["reason"],
      remaining:
        typeof obj.remaining === "number" ? obj.remaining : undefined,
    };
  }

  if (supabaseAdmin) {
    const { data: row, error } = await supabaseAdmin
      .from("admin_otp_challenges")
      .select("*")
      .eq("id", challengeId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!row || row.consumed_at) {
      return { ok: false, reason: "INVALID" };
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await supabaseAdmin
        .from("admin_otp_challenges")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", challengeId);
      return { ok: false, reason: "EXPIRED" };
    }
    if (row.attempts >= row.max_attempts) {
      return { ok: false, reason: "LOCKED", remaining: 0 };
    }

    const a = Buffer.from(row.otp_hash, "utf8");
    const b = Buffer.from(otpHash, "utf8");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      await supabaseAdmin
        .from("admin_otp_challenges")
        .update({ consumed_at: new Date().toISOString() })
        .eq("id", challengeId);
      return { ok: true, reason: "VERIFIED" };
    }

    const nextAttempts = row.attempts + 1;
    const remaining = Math.max(0, row.max_attempts - nextAttempts);
    await supabaseAdmin
      .from("admin_otp_challenges")
      .update({
        attempts: nextAttempts,
        consumed_at: remaining === 0 ? new Date().toISOString() : null,
      })
      .eq("id", challengeId);

    return {
      ok: false,
      reason: remaining === 0 ? "LOCKED" : "MISMATCH",
      remaining,
    };
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}
