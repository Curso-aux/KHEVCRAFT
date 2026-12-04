import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getUploadsBucket } from "@/lib/cloudflare-bindings";
import { UPLOADS_DIR } from "@/lib/portfolio-store";
import {
  getSupabaseReadClient,
  SUPABASE_MEDIA_BUCKET,
} from "@/lib/supabase";

const SAFE_FILENAME = /^[a-zA-Z0-9._-]+$/;
const SAFE_PUBLIC_REL_PATH = /^(profile|projects)\/[a-zA-Z0-9._/-]+$/;

const EXT_TO_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

function imageHeaders(contentType: string) {
  return {
    "Content-Type": contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;

  if (!filename || !SAFE_FILENAME.test(filename) || filename.includes("..")) {
    return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
  }

  const ext = path.extname(filename).toLowerCase();
  const fallbackContentType = EXT_TO_MIME[ext];
  if (!fallbackContentType) {
    return NextResponse.json({ error: "Unsupported file type." }, { status: 400 });
  }

  // 1. Primary source: Supabase photos table + Supabase Storage
  const supabase = getSupabaseReadClient();
  if (supabase) {
    try {
      const { data: photo, error } = await supabase
        .from("photos")
        .select("mime_type, storage_bucket, storage_path, content_base64")
        .eq("filename", filename)
        .maybeSingle();

      if (!error && photo) {
        const mimeType = photo.mime_type || fallbackContentType;

        // 1a. Try Supabase Storage object first when bucket/path is recorded
        if (photo.storage_bucket && photo.storage_path) {
          const { data: blob, error: storageErr } = await supabase.storage
            .from(photo.storage_bucket || SUPABASE_MEDIA_BUCKET)
            .download(photo.storage_path);

          if (!storageErr && blob) {
            const arrayBuffer = await blob.arrayBuffer();
            return new NextResponse(arrayBuffer, {
              status: 200,
              headers: imageHeaders(mimeType),
            });
          }
        }

        // 1b. Serve inline base64 payload stored directly in public.photos
        if (photo.content_base64) {
          const decoded = Buffer.from(photo.content_base64, "base64");
          return new NextResponse(decoded, {
            status: 200,
            headers: imageHeaders(mimeType),
          });
        }

        // 1c. Seamless fallback for seeded static assets before Storage sync
        if (
          photo.storage_path &&
          SAFE_PUBLIC_REL_PATH.test(photo.storage_path) &&
          !photo.storage_path.includes("..")
        ) {
          try {
            const staticFile = await fs.readFile(
              path.join(process.cwd(), "public", photo.storage_path)
            );
            return new NextResponse(staticFile, {
              status: 200,
              headers: imageHeaders(mimeType),
            });
          } catch {
            // On Cloudflare Workers (no local public/ fs), redirect to static ASSETS path
            return NextResponse.redirect(
              new URL(`/${photo.storage_path}`, request.url),
              307
            );
          }
        }
      }
    } catch (err) {
      console.error(
        JSON.stringify({
          message: "Failed to serve photo from Supabase",
          filename,
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  // 2. Fallback: Cloudflare R2 bucket
  const bucket = await getUploadsBucket();
  if (bucket) {
    try {
      const object = await bucket.get(filename);
      if (object) {
        return new NextResponse(object.body, {
          status: 200,
          headers: imageHeaders(
            object.httpMetadata?.contentType || fallbackContentType
          ),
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

  // 3. Fallback: local uploads directory
  try {
    const fileBuffer = await fs.readFile(path.join(UPLOADS_DIR, filename));
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: imageHeaders(fallbackContentType),
    });
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }
}
