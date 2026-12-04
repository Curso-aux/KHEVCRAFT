import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { getSupabaseEnv } from "@/lib/env";

export const SUPABASE_MEDIA_BUCKET = "portfolio-media";

const SERVER_CLIENT_OPTIONS = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
} as const;

export function isSupabaseConfigured(): boolean {
  const { supabaseUrl, supabasePublishableKey, supabaseSecretKey } =
    getSupabaseEnv();
  return Boolean(supabaseUrl && (supabaseSecretKey || supabasePublishableKey));
}

export function getSupabaseReadClient(): SupabaseClient<Database> | null {
  const { supabaseUrl, supabasePublishableKey, supabaseSecretKey } =
    getSupabaseEnv();
  const key = supabaseSecretKey || supabasePublishableKey;
  if (!supabaseUrl || !key) return null;

  return createClient<Database>(supabaseUrl, key, SERVER_CLIENT_OPTIONS);
}

export function getSupabaseAdminClient(): SupabaseClient<Database> | null {
  const { supabaseUrl, supabaseSecretKey } = getSupabaseEnv();
  if (!supabaseUrl || !supabaseSecretKey) return null;

  return createClient<Database>(
    supabaseUrl,
    supabaseSecretKey,
    SERVER_CLIENT_OPTIONS
  );
}

/**
 * Token-protected write access via SECURITY DEFINER RPCs
 * (`admin_save_portfolio`, `admin_save_photo`). Used when no Supabase
 * secret key is configured. The token is server-only.
 */
export function getSupabaseTokenWriter(): {
  client: SupabaseClient<Database>;
  token: string;
} | null {
  const { supabaseAdminWriteToken } = getSupabaseEnv();
  const client = getSupabaseReadClient();
  if (!client || !supabaseAdminWriteToken) return null;
  return { client, token: supabaseAdminWriteToken };
}
