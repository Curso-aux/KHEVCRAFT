import "server-only";
import crypto from "node:crypto";

/**
 * Server-only Supabase environment accessor.
 * Kept separate from `getServerEnv()` so public SSR reads and asset routes
 * do not require `ADMIN_SESSION_SECRET` to be configured.
 */
export function getSupabaseEnv() {
  const supabaseUrl =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    "";

  const supabasePublishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    "";

  const supabaseSecretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";

  // Server-only token for token-protected admin write RPCs
  // (admin_save_portfolio / admin_save_photo). Never expose to the browser.
  const supabaseAdminWriteToken =
    process.env.SUPABASE_ADMIN_WRITE_TOKEN?.trim() || "";

  return {
    supabaseUrl,
    supabasePublishableKey,
    supabaseSecretKey,
    supabaseAdminWriteToken,
  };
}

/**
 * Centralized server-only environment accessor.
 *
 * Importing this file from a Client Component fails the Next.js build
 * immediately via `server-only`, guaranteeing secrets never enter browser JS.
 *
 * Add future private API keys (Supabase secret key, Resend, OpenAI, etc.) here
 * and NEVER prefix them with `NEXT_PUBLIC_`.
 */
export function getServerEnv() {
  const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH?.trim() ?? "";
  const adminPassword = process.env.ADMIN_PASSWORD?.trim() ?? "";
  const rawSessionSecret = process.env.ADMIN_SESSION_SECRET?.trim() ?? "";

  const isProd = process.env.NODE_ENV === "production";

  let adminSessionSecret = rawSessionSecret;
  if (adminSessionSecret.length < 32) {
    if (isProd) {
      throw new Error(
        "ADMIN_SESSION_SECRET must be set to at least 32 characters in production."
      );
    }
    const seed = adminPasswordHash || adminPassword || "dev-only-khevcraft";
    adminSessionSecret = crypto
      .createHash("sha256")
      .update(`khevcraft-dev-secret:${seed}`)
      .digest("hex");
  }

  const supabase = getSupabaseEnv();

  return {
    adminPasswordHash,
    adminPassword,
    adminSessionSecret,
    supabaseUrl: supabase.supabaseUrl,
    supabasePublishableKey: supabase.supabasePublishableKey,
    supabaseSecretKey: supabase.supabaseSecretKey,
    supabaseServiceRoleKey: supabase.supabaseSecretKey,
    resendApiKey: process.env.RESEND_API_KEY?.trim() ?? "",
    smtpHost: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    smtpPort: Number(process.env.SMTP_PORT?.trim() || "465") || 465,
    smtpUser: process.env.SMTP_USER?.trim() || "luyahan007@gmail.com",
    smtpPass: (process.env.SMTP_PASS?.trim() ?? "").replace(/\s+/g, ""),
    smtpFrom: process.env.SMTP_FROM?.trim() ?? "",
    adminOtpEmail: process.env.ADMIN_OTP_EMAIL?.trim() || "luyahan007@gmail.com",
  };
}
