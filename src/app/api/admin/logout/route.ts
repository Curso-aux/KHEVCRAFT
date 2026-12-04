import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  assertSameOrigin,
  getSessionCookieOptions,
} from "@/lib/auth";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden origin." },
      { status: 403 }
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE_NAME, "", getSessionCookieOptions(0));
  return response;
}
