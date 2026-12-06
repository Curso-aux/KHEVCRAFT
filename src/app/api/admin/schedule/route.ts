import { NextResponse } from "next/server";
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import { saveAvailabilityScheduleAdmin } from "@/lib/reservations-store";
import { isValidIsoDate, isValidSlotTime } from "@/lib/schedule-utils";
import type { AvailabilityOverride, AvailabilityRule } from "@/lib/types";
import { INPUT_LIMITS, sanitizeText } from "@/lib/validation";

const MAX_BODY_BYTES = 32 * 1024;

export async function PUT(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Schedule payload is too large." },
      { status: 413 }
    );
  }

  let body: { rules?: unknown; overrides?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!Array.isArray(body.rules) || !Array.isArray(body.overrides)) {
    return NextResponse.json(
      { error: "Schedule must include rules and overrides arrays." },
      { status: 400 }
    );
  }

  const seenRule = new Set<string>();
  const rules: AvailabilityRule[] = [];
  for (const raw of body.rules.slice(0, 120)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const dayOfWeek = Number(r.dayOfWeek);
    const slotTime = typeof r.slotTime === "string" ? r.slotTime.trim() : "";
    if (
      !Number.isInteger(dayOfWeek) ||
      dayOfWeek < 0 ||
      dayOfWeek > 6 ||
      !isValidSlotTime(slotTime)
    ) {
      continue;
    }
    const key = `${dayOfWeek}-${slotTime}`;
    if (seenRule.has(key)) continue;
    seenRule.add(key);
    rules.push({
      dayOfWeek,
      slotTime,
      isActive: Boolean(r.isActive),
    });
  }

  const seenDate = new Set<string>();
  const overrides: AvailabilityOverride[] = [];
  for (const raw of body.overrides.slice(0, 90)) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    const overrideDate =
      typeof o.overrideDate === "string" ? o.overrideDate.trim() : "";
    if (!isValidIsoDate(overrideDate) || seenDate.has(overrideDate)) continue;
    seenDate.add(overrideDate);
    overrides.push({
      overrideDate,
      isBlocked: o.isBlocked !== false,
      reason: sanitizeText(
        o.reason,
        INPUT_LIMITS.availabilityOverrideReasonMax
      ),
    });
  }

  try {
    await saveAvailabilityScheduleAdmin(rules, overrides);
    return NextResponse.json({ ok: true, rules, overrides });
  } catch (err) {
    if (err instanceof StorageUnavailableError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error(
      JSON.stringify({
        message: "Failed to save availability schedule",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return NextResponse.json(
      { error: "Could not save schedule settings." },
      { status: 500 }
    );
  }
}
