import { NextResponse } from "next/server";
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import { resetAllReviewCooldownsAdmin } from "@/lib/reviews-store";

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const resetAt = await resetAllReviewCooldownsAdmin();
    return NextResponse.json({ ok: true, resetAt });
  } catch (err) {
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error(
      JSON.stringify({
        message: "Failed to reset review cooldowns",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Could not reset commenting cooldowns." },
      { status: 500 }
    );
  }
}
