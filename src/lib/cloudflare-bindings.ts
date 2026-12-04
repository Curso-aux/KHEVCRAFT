import { getCloudflareContext } from "@opennextjs/cloudflare";

export interface PortfolioKVBinding {
  get(key: string, type: "text"): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface UploadsR2Object {
  body: ReadableStream<Uint8Array>;
  httpMetadata?: {
    contentType?: string;
  };
}

export interface UploadsR2Binding {
  get(key: string): Promise<UploadsR2Object | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
    }
  ): Promise<unknown>;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPortfolioKV(value: unknown): value is PortfolioKVBinding {
  return (
    isObjectRecord(value) &&
    typeof value.get === "function" &&
    typeof value.put === "function"
  );
}

function isUploadsR2(value: unknown): value is UploadsR2Binding {
  return (
    isObjectRecord(value) &&
    typeof value.get === "function" &&
    typeof value.put === "function"
  );
}

async function getOptionalCloudflareEnv(): Promise<Record<string, unknown> | null> {
  try {
    const context = await getCloudflareContext({ async: true });
    if (isObjectRecord(context.env)) {
      return context.env;
    }
  } catch {
    // Running outside OpenNext / Cloudflare Workers (e.g. plain next build or Node)
  }
  return null;
}

export async function getPortfolioKV(): Promise<PortfolioKVBinding | null> {
  const env = await getOptionalCloudflareEnv();
  if (!env) return null;
  const candidate = Reflect.get(env, "PORTFOLIO_KV");
  return isPortfolioKV(candidate) ? candidate : null;
}

export async function getUploadsBucket(): Promise<UploadsR2Binding | null> {
  const env = await getOptionalCloudflareEnv();
  if (!env) return null;
  const candidate = Reflect.get(env, "UPLOADS_BUCKET");
  return isUploadsR2(candidate) ? candidate : null;
}
