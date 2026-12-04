import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";

export const ADMIN_COOKIE_NAME = "khevcraft_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 1000 * 60 * 10; // 10 minutes

type AttemptRecord = {
  count: number;
  resetAt: number;
};

const failedAttempts = new Map<string, AttemptRecord>();

<<<<<<< HEAD
function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD ?? "";
}

export function isAdminPasswordConfigured(): boolean {
  return getAdminPassword().length > 0;
}

function getSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;
  // Deterministic fallback derived from password if secret isn't set
  const pwd = getAdminPassword();
  return crypto
    .createHash("sha256")
    .update(`khevcraft-fallback-secret:${pwd}`)
    .digest("hex");
}

=======
>>>>>>> 7bdfe2c36c9f982c76743ed7c620f791d61be4b7
function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function verifyScryptHash(candidate: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (expectedBuf.length === 0) return false;
    const derived = crypto.scryptSync(candidate, salt, expectedBuf.length);
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

export function verifyAdminPassword(candidate: string): boolean {
  if (!candidate) return false;
  const { adminPasswordHash, adminPassword } = getServerEnv();

  // Prefer salted scrypt hash (no plaintext password stored on disk)
  if (adminPasswordHash) {
    return verifyScryptHash(candidate, adminPasswordHash);
  }

  // Fallback for plain ADMIN_PASSWORD if hash isn't configured yet
  if (!adminPassword) return false;
  return crypto.timingSafeEqual(sha256(candidate), sha256(adminPassword));
}

function signPayload(payload: string): string {
  const { adminSessionSecret } = getServerEnv();
  return crypto
    .createHmac("sha256", adminSessionSecret)
    .update(payload)
    .digest("base64url");
}

export function createSessionToken(): string {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(16).toString("base64url");
  const payload = `owner.${expiresAt}.${nonce}`;
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 4) return false;

  const [role, expStr, nonce, providedSig] = parts;
  if (role !== "owner" || !nonce || !providedSig) return false;

  const expiresAt = Number(expStr);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false;

  const payload = `${role}.${expStr}.${nonce}`;
  const expectedSig = signPayload(payload);

  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionCookieOptions(
  maxAge = Math.floor(SESSION_TTL_MS / 1000)
) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge,
  };
}

/**
 * Basic CSRF defense: ensure mutating admin requests originate from the same host.
 */
export function assertSameOrigin(request: Request): boolean {
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  return false;
}

export function checkRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const record = failedAttempts.get(clientKey);
  if (!record) return { allowed: true, retryAfterSeconds: 0 };

  if (now >= record.resetAt) {
    failedAttempts.delete(clientKey);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (record.count >= MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((record.resetAt - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedAttempt(clientKey: string): number {
  const now = Date.now();
  const existing = failedAttempts.get(clientKey);

  if (!existing || now >= existing.resetAt) {
    failedAttempts.set(clientKey, {
      count: 1,
      resetAt: now + LOCKOUT_WINDOW_MS,
    });
    return MAX_ATTEMPTS - 1;
  }

  existing.count += 1;
  failedAttempts.set(clientKey, existing);
  return Math.max(0, MAX_ATTEMPTS - existing.count);
}

export function clearFailedAttempts(clientKey: string): void {
  failedAttempts.delete(clientKey);
}
