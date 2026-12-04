import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { assertSameOrigin, isAdminAuthenticated } from "@/lib/auth";
import { getUploadsBucket } from "@/lib/cloudflare-bindings";
import { UPLOADS_DIR } from "@/lib/portfolio-store";
import {
  getSupabaseAdminClient,
  getSupabaseTokenWriter,
  isSupabaseConfigured,
  SUPABASE_MEDIA_BUCKET,
} from "@/lib/supabase";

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

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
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
  const publicUrl = `/api/uploads/${filename}`;
  const altText = baseName.replaceAll("-", " ");

  if (isSupabaseConfigured()) {
    const supabaseAdmin = getSupabaseAdminClient();
    const tokenWriter = getSupabaseTokenWriter();

    if (supabaseAdmin) {
      const storagePath = `uploads/${filename}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from(SUPABASE_MEDIA_BUCKET)
        .upload(storagePath, buffer, {
          contentType: file.type,
          cacheControl: "31536000",
          upsert: true,
        });

      if (uploadError) {
        console.error(
          JSON.stringify({
            message: "Failed to upload photo to Supabase Storage",
            filename,
            error: uploadError.message,
          })
        );
        return NextResponse.json(
          { error: "Could not upload image to Supabase Storage." },
          { status: 500 }
        );
      }

      const { error: dbError } = await supabaseAdmin.from("photos").insert({
        filename,
        kind: "upload",
        alt_text: altText,
        mime_type: file.type,
        size_bytes: buffer.length,
        storage_bucket: SUPABASE_MEDIA_BUCKET,
        storage_path: storagePath,
        public_url: publicUrl,
        content_base64: null,
      });

      if (dbError) {
        console.error(
          JSON.stringify({
            message: "Failed to record uploaded photo in Supabase photos table",
            filename,
            error: dbError.message,
          })
        );
        return NextResponse.json(
          {
            error:
              "Image uploaded, but failed to save photo metadata in database.",
          },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        url: publicUrl,
        filename,
      });
    }

    if (tokenWriter) {
      const { data: savedUrl, error: rpcError } = await tokenWriter.client.rpc(
        "admin_save_photo",
        {
          p_token: tokenWriter.token,
          p_filename: filename,
          p_kind: "upload",
          p_alt_text: altText,
          p_mime_type: file.type,
          p_size_bytes: buffer.length,
          p_content_base64: buffer.toString("base64"),
        }
      );

      if (rpcError) {
        console.error(
          JSON.stringify({
            message: "Failed to save uploaded photo via Supabase RPC",
            filename,
            error: rpcError.message,
          })
        );
        return NextResponse.json(
          { error: "Could not save uploaded image to Supabase." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        url: savedUrl || publicUrl,
        filename,
      });
    }

    return NextResponse.json(
      {
        error:
          "Supabase upload requires SUPABASE_ADMIN_WRITE_TOKEN or SUPABASE_SECRET_KEY in your server environment variables.",
      },
      { status: 503 }
    );
  }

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
      await fs.writeFile(path.join(UPLOADS_DIR, filename), buffer);
    } catch {
      return NextResponse.json(
        {
          error:
            "Image upload storage is not configured yet. Configure Supabase (SUPABASE_URL + SUPABASE_ADMIN_WRITE_TOKEN / SUPABASE_SECRET_KEY) or bind an R2 bucket named UPLOADS_BUCKET.",
        },
        { status: 503 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    url: publicUrl,
    filename,
  });
}
