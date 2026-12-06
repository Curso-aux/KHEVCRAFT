"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

export function createSupabaseBrowserClient(
  overrideUrl?: string,
  overridePublishableKey?: string
) {
  const url =
    overrideUrl?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const publishableKey =
    overridePublishableKey?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  if (!url || !publishableKey) {
    return null;
  }

  return createBrowserClient<Database>(url, publishableKey);
}
