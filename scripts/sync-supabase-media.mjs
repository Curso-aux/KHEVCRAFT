import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "portfolio-media";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(process.cwd(), ".env.local"));
loadEnvFile(path.join(process.cwd(), ".env"));

const supabaseUrl =
  process.env.SUPABASE_URL?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  "";
const secretKey =
  process.env.SUPABASE_SECRET_KEY?.trim() ||
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
  "";

if (!supabaseUrl || !secretKey) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) in .env.local / environment."
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const portfolio = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "data", "portfolio.json"), "utf8")
);

const assets = [
  {
    localPath: path.join(process.cwd(), "public", "profile", "khevin.jpg"),
    filename: "profile-khevin.jpg",
    storagePath: "profile/khevin.jpg",
    kind: "profile",
    altText: `${portfolio.profile.name} portrait`,
    mimeType: "image/jpeg",
  },
];

for (const proj of portfolio.projects) {
  const coverRel = proj.cover.replace(/^\//, "");
  assets.push({
    localPath: path.join(process.cwd(), "public", coverRel),
    filename: `${proj.slug}-${path.basename(coverRel)}`,
    storagePath: coverRel,
    kind: "project_cover",
    altText: `${proj.title} cover screenshot`,
    mimeType: "image/svg+xml",
  });

  proj.gallery.forEach((g, idx) => {
    const galRel = g.replace(/^\//, "");
    assets.push({
      localPath: path.join(process.cwd(), "public", galRel),
      filename: `${proj.slug}-${path.basename(galRel)}`,
      storagePath: galRel,
      kind: "project_gallery",
      altText: `${proj.title} screenshot ${idx + 1}`,
      mimeType: "image/svg+xml",
    });
  });
}

let uploaded = 0;

for (const asset of assets) {
  if (!fs.existsSync(asset.localPath)) {
    console.warn(`Skipping missing local file: ${asset.localPath}`);
    continue;
  }

  const buffer = fs.readFileSync(asset.localPath);

  const { error: storageError } = await supabase.storage
    .from(BUCKET)
    .upload(asset.storagePath, buffer, {
      contentType: asset.mimeType,
      cacheControl: "31536000",
      upsert: true,
    });

  if (storageError) {
    console.error(`Failed uploading ${asset.storagePath}:`, storageError.message);
    process.exit(1);
  }

  const { error: dbError } = await supabase.from("photos").upsert(
    {
      filename: asset.filename,
      kind: asset.kind,
      alt_text: asset.altText,
      mime_type: asset.mimeType,
      size_bytes: buffer.length,
      storage_bucket: BUCKET,
      storage_path: asset.storagePath,
      public_url: `/api/uploads/${asset.filename}`,
    },
    { onConflict: "filename" }
  );

  if (dbError) {
    console.error(`Failed updating photos row ${asset.filename}:`, dbError.message);
    process.exit(1);
  }

  uploaded += 1;
  console.log(`Synced ${asset.filename} -> ${BUCKET}/${asset.storagePath} (${buffer.length} bytes)`);
}

console.log(`\nDone! Synced ${uploaded} photos into Supabase Storage & public.photos.`);
