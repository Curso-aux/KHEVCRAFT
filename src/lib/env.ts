import "server-only";
import crypto from "node:crypto";

/**
 * Centralized server-only environment accessor.
 *
 * Importing this file from a Client Component fails the Next.js build
 * immediately via `server-only`, guaranteeing secrets never enter browser JS.
 *
 * Add future private API keys (Supabase service key, Resend, OpenAI, etc.) here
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

  return {
    adminPasswordHash,
    adminPassword,
    adminSessionSecret,
    // Future optional server-only integrations (leave empty until needed):
    supabaseUrl: process.env.SUPABASE_URL?.trim() ?? "",
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "",
    resendApiKey: process.env.RESEND_API_KEY?.trim() ?? "",
  };
}
