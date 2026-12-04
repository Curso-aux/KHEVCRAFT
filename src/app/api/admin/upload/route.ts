import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
<<<<<<< HEAD
import { isAdminAuthenticated } from "@/lib/auth";
import { getUploadsBucket } from "@/lib/cloudflare-bindings";
=======
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
>>>>>>> 7bdfe2c36c9f982c76743ed7c620f791d61be4b7
import { UPLOADS_DIR } from "@/lib/portfolio-store";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

const MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

function hasValidMagicBytes(ext: string, buf: Buffer): boolean {
  if (ext === "png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (ext === "jpg") {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === "webp") {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (ext === "svg") {
    const text = buf.toString("utf8");
    const looksSvg = /<svg[\s>]/i.test(text);
    const hasActiveScript =
      /<script[\s>]|javascript:|on[a-z]+\s*=/i.test(text);
    return looksSvg && !hasActiveScript;
  }
  return false;
}

export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden origin." }, { status: 403 });
  }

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

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasValidMagicBytes(ext, buffer)) {
    return NextResponse.json(
      { error: "File contents do not match a valid, safe image." },
      { status: 400 }
    );
  }

  const baseName =
    file.name
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "upload";

  const id = crypto.randomBytes(6).toString("hex");
  const filename = `${Date.now()}-${id}-${baseName}.${ext}`;

<<<<<<< HEAD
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
=======
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOADS_DIR, filename), buffer);
>>>>>>> 7bdfe2c36c9f982c76743ed7c620f791d61be4b7

  return NextResponse.json({
    ok: true,
    url: `/api/uploads/${filename}`,
    filename,
  });
}
