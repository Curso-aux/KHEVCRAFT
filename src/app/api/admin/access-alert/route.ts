import { NextResponse } from "next/server";
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
import {
  extractRequestMeta,
  notifyOwnerAdminAccessAttempt,
} from "@/lib/owner-notifications";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  // Already-signed-in owner doesn't need an unauthorized portal-open alert
  if (await isAdminAuthenticated()) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let trigger = "Owner button (K)";
  try {
    const body = (await request.json()) as { trigger?: unknown };
    if (body?.trigger === "shortcut") {
      trigger = "Keyboard shortcut (Ctrl+Shift+K)";
    }
  } catch {
    // Optional body
  }

  const meta = extractRequestMeta(request.headers);
  await notifyOwnerAdminAccessAttempt({
    kind: "portal_opened",
    ip: meta.ip,
    userAgent: meta.userAgent,
    country: meta.country,
    detail: `Triggered via ${trigger}`,
  });

  return NextResponse.json({ ok: true });
}
