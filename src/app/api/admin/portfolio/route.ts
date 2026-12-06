import { NextResponse } from "next/server";
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
import {
  readPortfolioData,
  StorageUnavailableError,
  writePortfolioData,
} from "@/lib/portfolio-store";
import type { PortfolioData } from "@/lib/types";
import { INPUT_LIMITS } from "@/lib/validation";

const MAX_PORTFOLIO_BODY_BYTES = 128 * 1024;

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await readPortfolioData({ includeDrafts: true });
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

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_PORTFOLIO_BODY_BYTES) {
    return NextResponse.json(
      { error: "Portfolio payload is too large." },
      { status: 413 }
    );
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

  if (body.projects.length > INPUT_LIMITS.maxProjectsCount) {
    return NextResponse.json(
      {
        error: `Portfolio can contain at most ${INPUT_LIMITS.maxProjectsCount} projects.`,
      },
      { status: 400 }
    );
  }

  try {
    const saved = await writePortfolioData(body);
    return NextResponse.json({ ok: true, data: saved });
  } catch (err) {
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error(
      JSON.stringify({
        message: "Failed to save portfolio data",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Could not save portfolio data to storage." },
      { status: 500 }
    );
  }
}
