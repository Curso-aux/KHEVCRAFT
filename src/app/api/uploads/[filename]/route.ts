import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getUploadsBucket } from "@/lib/cloudflare-bindings";
import { UPLOADS_DIR } from "@/lib/portfolio-store";

const SAFE_FILENAME = /^[a-zA-Z0-9._-]+$/;

const EXT_TO_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;

  if (!filename || !SAFE_FILENAME.test(filename) || filename.includes("..")) {
    return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType = EXT_TO_MIME[ext];
  if (!contentType) {
    return NextResponse.json({ error: "Unsupported file type." }, { status: 400 });
  }

  const bucket = await getUploadsBucket();
  if (bucket) {
    try {
      const object = await bucket.get(filename);
      if (object) {
        return new NextResponse(object.body, {
          status: 200,
          headers: {
            "Content-Type": object.httpMetadata?.contentType || contentType,
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
    } catch (err) {
      console.error(
        JSON.stringify({
          message: "Failed to read upload from UPLOADS_BUCKET",
          filename,
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  try {
    const fileBuffer = await fs.readFile(path.join(UPLOADS_DIR, filename));
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }
}
