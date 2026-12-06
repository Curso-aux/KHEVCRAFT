import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";

export const DEVICE_COOKIE_NAME = "khevcraft_device_id";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function getSigningSecret(): string {
  try {
    return getServerEnv().adminSessionSecret;
  } catch {
    return (
      process.env.SUPABASE_ADMIN_WRITE_TOKEN?.trim() ||
      "khevcraft-fallback-device-secret"
    );
  }
}

function signId(rawId: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(`device:${rawId}`)
    .digest("hex")
    .slice(0, 32);
}

function verifySignedCookie(value: string): string | null {
  const parts = value.split(".");
  if (parts.length !== 2) return null;
  const [rawId, sig] = parts;
  if (!/^[a-f0-9]{32}$/i.test(rawId) || !/^[a-f0-9]{32}$/i.test(sig)) {
    return null;
  }
  const expected = signId(rawId);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  return rawId;
}

export async function readVerifiedDeviceToken(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
    if (!raw) return null;
    return verifySignedCookie(raw);
  } catch {
    return null;
  }
}

export async function getOrCreateDeviceToken(): Promise<{
  token: string;
  cookieValue: string;
  isNew: boolean;
}> {
  const existing = await readVerifiedDeviceToken();
  if (existing) {
    return {
      token: existing,
      cookieValue: `${existing}.${signId(existing)}`,
      isNew: false,
    };
  }
  const fresh = crypto.randomBytes(16).toString("hex");
  return {
    token: fresh,
    cookieValue: `${fresh}.${signId(fresh)}`,
    isNew: true,
  };
}

export function attachDeviceCookie(
  response: NextResponse,
  cookieValue: string
): void {
  response.cookies.set(DEVICE_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });
}

export function hashDeviceToken(token: string | null): string {
  if (!token) return "";
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(`dev-hash:${token}`)
    .digest("hex");
}

export function getClientIpFromRequest(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return request.headers.get("x-real-ip")?.trim() || "local";
}

export function hashClientIp(ip: string): string {
  const clean = ip.trim();
  if (!clean || clean === "local" || clean === "::1" || clean === "127.0.0.1") {
    return "";
  }
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(`ip-hash:${clean}`)
    .digest("hex");
}
