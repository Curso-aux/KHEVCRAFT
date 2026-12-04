import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getUploadsBucket } from "@/lib/cloudflare-bindings";
import { UPLOADS_DIR } from "@/lib/portfolio-store";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data upload." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file field." }, { status: 400 });
  }

  const ext = MIME_TO_EXT[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Unsupported image format. Use PNG, JPG, WEBP, or SVG." },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be between 1 byte and 8 MB." },
      { status: 400 }
    );
  }

  const baseName = file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32) || "upload";

  const id = crypto.randomBytes(6).toString("hex");
  const filename = `${Date.now()}-${id}-${baseName}.${ext}`;

  const arrayBuffer = await file.arrayBuffer();
  const bucket = await getUploadsBucket();

  if (bucket) {
    await bucket.put(filename, arrayBuffer, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000, immutable",
      },
    });
  } else {
    try {
      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      await fs.writeFile(path.join(UPLOADS_DIR, filename), Buffer.from(arrayBuffer));
    } catch {
      return NextResponse.json(
        {
          error:
            "Image upload storage is not configured on Cloudflare yet. Bind an R2 bucket named UPLOADS_BUCKET to this Worker, or enter an image URL / public path.",
        },
        { status: 503 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    url: `/api/uploads/${filename}`,
    filename,
  });
}
