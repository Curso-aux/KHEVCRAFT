import { NextResponse } from "next/server";
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
import { readPortfolioData, writePortfolioData } from "@/lib/portfolio-store";
import type { PortfolioData } from "@/lib/types";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await readPortfolioData();
  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PUT(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Partial<PortfolioData>;
  try {
    body = (await request.json()) as Partial<PortfolioData>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.profile || !Array.isArray(body.projects) || body.projects.length === 0) {
    return NextResponse.json(
      { error: "Portfolio must include profile data and at least one project." },
      { status: 400 }
    );
  }

  try {
    const saved = await writePortfolioData(body);
    return NextResponse.json({ ok: true, data: saved });
  } catch (err) {
    console.error("Failed to save portfolio data:", err);
    return NextResponse.json(
      { error: "Could not save portfolio data to storage." },
      { status: 500 }
    );
  }
}
