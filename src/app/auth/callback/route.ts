import { NextResponse } from "next/server";
import { createSupabaseServerAuthClient } from "@/lib/supabase-auth";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/#reviews";

  // Only allow safe relative paths to prevent open-redirect vulnerabilities
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/#reviews";

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  const baseOrigin =
    !isLocalEnv && forwardedHost ? `https://${forwardedHost}` : origin;

  if (code) {
    const supabase = await createSupabaseServerAuthClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${baseOrigin}${safeNext}`);
      }
    }
  }

  const errorRedirect = safeNext.startsWith("/reserve")
    ? `${baseOrigin}/reserve?auth_error=google`
    : `${baseOrigin}/?auth_error=google#reviews`;

  return NextResponse.redirect(errorRedirect);
}
