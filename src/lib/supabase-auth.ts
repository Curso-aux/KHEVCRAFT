import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { getSupabaseEnv } from "@/lib/env";

export async function createSupabaseServerAuthClient() {
  const { supabaseUrl, supabasePublishableKey } = getSupabaseEnv();
  if (!supabaseUrl || !supabasePublishableKey) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where setting cookies is not allowed
        }
      },
    },
  });
}

export type VerifiedGoogleReviewer = {
  userId: string;
  name: string;
  avatarUrl: string;
  email: string;
};

function sanitizeAvatarUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

/**
 * Verifies the visitor's Supabase Auth session against the Auth server (`getUser`)
 * and extracts their Google display name and profile picture strictly for review display.
 */
export async function getVerifiedReviewer(): Promise<VerifiedGoogleReviewer | null> {
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  if (!hasAuthCookie) {
    return null;
  }

  const supabase = await createSupabaseServerAuthClient();
  if (!supabase) return null;

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;

    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const rawName =
      (typeof meta.full_name === "string" && meta.full_name.trim()) ||
      (typeof meta.name === "string" && meta.name.trim()) ||
      (typeof user.email === "string" ? user.email.split("@")[0] : "") ||
      "Client";

    const avatarUrl =
      sanitizeAvatarUrl(meta.avatar_url) || sanitizeAvatarUrl(meta.picture);

    return {
      userId: user.id,
      name: rawName.slice(0, 80),
      avatarUrl,
      email: user.email ?? "",
    };
  } catch {
    return null;
  }
}
