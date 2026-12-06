import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { readAllReviewsAdmin } from "@/lib/reviews-store";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await readAllReviewsAdmin();
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
