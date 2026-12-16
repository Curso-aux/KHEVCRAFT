import "server-only";
import { revalidatePath } from "next/cache";
import {
  getSupabaseAdminClient,
  getSupabaseReadClient,
  getSupabaseTokenWriter,
  isSupabaseConfigured,
} from "@/lib/supabase";
import { StorageUnavailableError } from "@/lib/portfolio-store";
import type {
  ClientReview,
  ReviewAuthProvider,
  ReviewerCooldownState,
  ReviewsData,
  ReviewsSummary,
} from "@/lib/types";

export class ReviewCooldownError extends Error {
  statusCode: number;
  nextAllowedAt: string | null;
  kind: "account" | "device";

  constructor(
    message: string,
    kind: "account" | "device",
    nextAllowedAt: string | null = null
  ) {
    super(message);
    this.name = "ReviewCooldownError";
    this.statusCode = 429;
    this.kind = kind;
    this.nextAllowedAt = nextAllowedAt;
  }
}

export class ReviewForbiddenError extends Error {
  statusCode = 403;
  constructor(message = "You can only edit your own comment.") {
    super(message);
    this.name = "ReviewForbiddenError";
  }
}

export function formatRemainingCooldown(nextAllowedIso: string | null): string {
  if (!nextAllowedIso) return "next week";
  const ms = new Date(nextAllowedIso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return "soon";
  const totalMinutes = Math.ceil(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${Math.max(1, mins)}m`;
}

export function computeReviewsSummary(reviews: ClientReview[]): ReviewsSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  if (reviews.length === 0) {
    return { average: 0, total: 0, distribution };
  }

  let sum = 0;
  for (const r of reviews) {
    const clamped = Math.max(1, Math.min(5, Math.round(r.rating))) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    distribution[clamped] += 1;
    sum += clamped;
  }

  return {
    average: Math.round((sum / reviews.length) * 10) / 10,
    total: reviews.length,
    distribution,
  };
}

function normalizeReview(
  raw: Record<string, unknown>,
  editableIds?: Set<number>
): ClientReview {
  const id = Number(raw.id);
  const isAnonymous = Boolean(raw.isAnonymous ?? raw.is_anonymous);
  const providerRaw = String(
    raw.authProvider ??
      raw.auth_provider ??
      (isAnonymous ? "anonymous" : "google")
  );
  const authProvider: ReviewAuthProvider =
    providerRaw === "google" && !isAnonymous ? "google" : "anonymous";

  const origCommentRaw = raw.originalComment ?? raw.original_comment;
  const origRatingRaw = raw.originalRating ?? raw.original_rating;
  const editedAtRaw = raw.editedAt ?? raw.edited_at;

  return {
    id,
    authorName: isAnonymous
      ? "Anonymous"
      : String(raw.authorName ?? raw.author_name ?? "Client").trim() || "Client",
    authorRole: isAnonymous
      ? ""
      : String(raw.authorRole ?? raw.author_role ?? "").trim(),
    avatarUrl: isAnonymous
      ? ""
      : String(raw.avatarUrl ?? raw.avatar_url ?? "").trim(),
    authProvider,
    rating: Math.max(1, Math.min(5, Math.round(Number(raw.rating) || 5))),
    comment: String(raw.comment ?? "").trim(),
    originalComment:
      typeof origCommentRaw === "string" && origCommentRaw.trim().length > 0
        ? origCommentRaw.trim()
        : null,
    originalRating:
      origRatingRaw !== null &&
      origRatingRaw !== undefined &&
      Number.isFinite(Number(origRatingRaw))
        ? Math.max(1, Math.min(5, Math.round(Number(origRatingRaw))))
        : null,
    editedAt:
      typeof editedAtRaw === "string" && editedAtRaw.trim().length > 0
        ? editedAtRaw
        : null,
    editCount: Math.max(
      0,
      Number(raw.editCount ?? raw.edit_count ?? 0) || 0
    ),
    isAnonymous,
    isVisible:
      raw.isVisible !== undefined
        ? Boolean(raw.isVisible)
        : raw.is_visible !== false,
    canEdit: editableIds
      ? editableIds.has(id)
      : raw.canEdit !== undefined
        ? Boolean(raw.canEdit)
        : false,
    createdAt: String(
      raw.createdAt ?? raw.created_at ?? new Date().toISOString()
    ),
  };
}

const PUBLIC_REVIEWS_CACHE_TTL_MS = 15_000;
let cachedPublicReviews: {
  reviews: ClientReview[];
  expiresAt: number;
} | null = null;

function revalidateReviewRoutes() {
  cachedPublicReviews = null;
  try {
    revalidatePath("/");
    revalidatePath("/admin");
  } catch {
    // Ignore outside request context
  }
}

export async function readReviewerCooldownState(params: {
  userId?: string | null;
  deviceHash?: string;
  ipHash?: string;
}): Promise<ReviewerCooldownState> {
  const empty: ReviewerCooldownState = {
    editableReviewIds: [],
    accountNextAllowedAt: null,
    anonymousNextAllowedAt: null,
    cooldownResetAt: null,
  };
  if (!isSupabaseConfigured()) return empty;

  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  try {
    if (tokenWriter) {
      const { data, error } = await tokenWriter.client.rpc(
        "admin_get_reviewer_state",
        {
          p_token: tokenWriter.token,
          p_user_id: (params.userId ?? null) as unknown as string,
          p_device_hash: params.deviceHash ?? "",
          p_ip_hash: params.ipHash ?? "",
        }
      );
      if (error || !data || typeof data !== "object") throw error;
      const obj = data as Record<string, unknown>;
      return {
        editableReviewIds: Array.isArray(obj.editableReviewIds)
          ? obj.editableReviewIds
              .map((x) => Number(x))
              .filter((n) => Number.isInteger(n) && n > 0)
          : [],
        accountNextAllowedAt:
          typeof obj.accountNextAllowedAt === "string"
            ? obj.accountNextAllowedAt
            : null,
        anonymousNextAllowedAt:
          typeof obj.anonymousNextAllowedAt === "string"
            ? obj.anonymousNextAllowedAt
            : null,
        cooldownResetAt:
          typeof obj.cooldownResetAt === "string" ? obj.cooldownResetAt : null,
      };
    }

    if (supabaseAdmin) {
      const { data: stateRow } = await supabaseAdmin
        .from("review_cooldown_state")
        .select("reset_at")
        .eq("id", 1)
        .maybeSingle();

      const resetAt = stateRow?.reset_at ?? "1970-01-01T00:00:00Z";
      const weekAgoIso = new Date(
        Date.now() - 7 * 24 * 60 * 60 * 1000
      ).toISOString();
      const cutoff = resetAt > weekAgoIso ? resetAt : weekAgoIso;

      let accountNextAllowedAt: string | null = null;
      let anonymousNextAllowedAt: string | null = null;
      const editableSet = new Set<number>();

      if (params.userId) {
        const { data: userRevs } = await supabaseAdmin
          .from("client_reviews")
          .select("id, created_at")
          .eq("user_id", params.userId)
          .eq("is_anonymous", false)
          .order("created_at", { ascending: false });

        for (const r of userRevs ?? []) {
          editableSet.add(r.id);
          if (!accountNextAllowedAt && r.created_at > cutoff) {
            accountNextAllowedAt = new Date(
              new Date(r.created_at).getTime() + 7 * 24 * 60 * 60 * 1000
            ).toISOString();
          }
        }
      }

      if (params.deviceHash) {
        const { data: devFps } = await supabaseAdmin
          .from("review_fingerprints")
          .select("review_id, created_at")
          .eq("is_anonymous", true)
          .eq("device_hash", params.deviceHash)
          .order("created_at", { ascending: false });

        for (const f of devFps ?? []) {
          editableSet.add(f.review_id);
          if (!anonymousNextAllowedAt && f.created_at > cutoff) {
            anonymousNextAllowedAt = new Date(
              new Date(f.created_at).getTime() + 7 * 24 * 60 * 60 * 1000
            ).toISOString();
          }
        }
      }

      if (!anonymousNextAllowedAt && params.ipHash) {
        const { data: ipFps } = await supabaseAdmin
          .from("review_fingerprints")
          .select("created_at")
          .eq("is_anonymous", true)
          .eq("ip_hash", params.ipHash)
          .gt("created_at", cutoff)
          .order("created_at", { ascending: false })
          .limit(1);

        if (ipFps && ipFps[0]) {
          anonymousNextAllowedAt = new Date(
            new Date(ipFps[0].created_at).getTime() + 7 * 24 * 60 * 60 * 1000
          ).toISOString();
        }
      }

      return {
        editableReviewIds: Array.from(editableSet),
        accountNextAllowedAt,
        anonymousNextAllowedAt,
        cooldownResetAt: resetAt,
      };
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "Failed to read reviewer cooldown state",
        error: err instanceof Error ? err.message : String(err),
      })
    );
  }

  return empty;
}

export async function readPublicReviews(options?: {
  editableReviewIds?: number[];
}): Promise<ReviewsData> {
  const supabase = getSupabaseReadClient();
  if (!supabase) {
    return { reviews: [], summary: computeReviewsSummary([]) };
  }

  const editableSet = options?.editableReviewIds
    ? new Set(options.editableReviewIds)
    : undefined;

  const now = Date.now();
  if (cachedPublicReviews && cachedPublicReviews.expiresAt > now) {
    const reviews = editableSet
      ? cachedPublicReviews.reviews.map((r) => ({
          ...r,
          canEdit: editableSet.has(r.id),
        }))
      : cachedPublicReviews.reviews;
    return {
      reviews,
      summary: computeReviewsSummary(reviews),
    };
  }

  try {
    const { data, error } = await supabase
      .from("client_reviews")
      .select(
        "id, author_name, author_role, avatar_url, auth_provider, rating, comment, original_comment, original_rating, edited_at, edit_count, is_anonymous, is_visible, created_at"
      )
      .eq("is_visible", true)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100);

    if (error) throw error;

    const baseReviews = (data ?? []).map((row) =>
      normalizeReview(row as unknown as Record<string, unknown>)
    );
    cachedPublicReviews = {
      reviews: baseReviews,
      expiresAt: now + PUBLIC_REVIEWS_CACHE_TTL_MS,
    };

    const reviews = editableSet
      ? baseReviews.map((r) => ({
          ...r,
          canEdit: editableSet.has(r.id),
        }))
      : baseReviews;
    return {
      reviews,
      summary: computeReviewsSummary(reviews),
    };
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "Failed to read public client reviews from Supabase",
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return { reviews: [], summary: computeReviewsSummary([]) };
  }
}

export async function readAllReviewsAdmin(): Promise<ReviewsData> {
  if (!isSupabaseConfigured()) {
    return { reviews: [], summary: computeReviewsSummary([]) };
  }

  const supabaseAdmin = getSupabaseAdminClient();
  const tokenWriter = getSupabaseTokenWriter();

  try {
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin
        .from("client_reviews")
        .select(
          "id, author_name, author_role, avatar_url, auth_provider, rating, comment, original_comment, original_rating, edited_at, edit_count, is_anonymous, is_visible, created_at"
        )
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(200);

      if (error) throw error;
      const reviews = (data ?? []).map((row) =>
        normalizeReview(row as unknown as Record<string, unknown>)
      );
      return {
        reviews,
        summary: computeReviewsSummary(reviews.filter((r) => r.isVisible)),
      };
    }

    if (tokenWriter) {
      const { data, error } = await tokenWriter.client.rpc(
        "admin_list_reviews",
        { p_token: tokenWriter.token }
      );
      if (error) throw error;
      const list = Array.isArray(data) ? data : [];
      const reviews = list.map((row) =>
        normalizeReview(row as unknown as Record<string, unknown>)
      );
      return {
        reviews,
        summary: computeReviewsSummary(reviews.filter((r) => r.isVisible)),
      };
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "Failed to read admin client reviews from Supabase",
        error: err instanceof Error ? err.message : String(err),
      })
    );
  }

  return { reviews: [], summary: computeReviewsSummary([]) };
}

export type CreateReviewInput = {
  userId: string | null;
  authorName: string;
  authorRole: string;
  avatarUrl: string;
  authProvider: ReviewAuthProvider;
  rating: number;
  comment: string;
  isAnonymous: boolean;
  deviceHash: string;
  ipHash: string;
};

function parseCooldownRpcError(message: string): never | void {
  if (message.includes("ACCOUNT_COOLDOWN|")) {
    const iso = message.split("ACCOUNT_COOLDOWN|")[1]?.trim() || null;
    throw new ReviewCooldownError(
      `You can post 1 review per week per account. Try again in ${formatRemainingCooldown(iso)}, or edit your existing comment below.`,
      "account",
      iso
    );
  }
  if (message.includes("DEVICE_COOLDOWN|")) {
    const iso = message.split("DEVICE_COOLDOWN|")[1]?.trim() || null;
    throw new ReviewCooldownError(
      `Anonymous reviews are limited to 1 per week per device. Try again in ${formatRemainingCooldown(iso)}, or edit your existing comment below.`,
      "device",
      iso
    );
  }
}

export async function createClientReview(
  input: CreateReviewInput
): Promise<ClientReview> {
  if (!isSupabaseConfigured()) {
    throw new StorageUnavailableError(
      "Supabase database is not configured yet."
    );
  }

  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  // Prefer atomic SQL RPC so cooldown checks, locks, and fingerprint recording execute in one transaction
  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc("admin_create_review", {
      p_token: tokenWriter.token,
      p_user_id: (input.isAnonymous ? null : input.userId) as unknown as string,
      p_author_name: input.isAnonymous ? "Anonymous" : input.authorName,
      p_author_role: input.isAnonymous ? "" : input.authorRole,
      p_avatar_url: input.isAnonymous ? "" : input.avatarUrl,
      p_auth_provider: input.isAnonymous ? "anonymous" : input.authProvider,
      p_rating: input.rating,
      p_comment: input.comment,
      p_is_anonymous: input.isAnonymous,
      p_device_hash: input.deviceHash,
      p_ip_hash: input.ipHash,
    });

    if (error) {
      parseCooldownRpcError(error.message || "");
      throw new Error(error.message || "Failed to save review.");
    }
    if (!data) {
      throw new Error("Failed to save review.");
    }

    revalidateReviewRoutes();
    return normalizeReview(data as unknown as Record<string, unknown>);
  }

  if (supabaseAdmin) {
    const state = await readReviewerCooldownState({
      userId: input.isAnonymous ? null : input.userId,
      deviceHash: input.deviceHash,
      ipHash: input.ipHash,
    });

    if (!input.isAnonymous && state.accountNextAllowedAt) {
      throw new ReviewCooldownError(
        `You can post 1 review per week per account. Try again in ${formatRemainingCooldown(state.accountNextAllowedAt)}, or edit your existing comment below.`,
        "account",
        state.accountNextAllowedAt
      );
    }
    if (input.isAnonymous && state.anonymousNextAllowedAt) {
      throw new ReviewCooldownError(
        `Anonymous reviews are limited to 1 per week per device. Try again in ${formatRemainingCooldown(state.anonymousNextAllowedAt)}, or edit your existing comment below.`,
        "device",
        state.anonymousNextAllowedAt
      );
    }

    const { data, error } = await supabaseAdmin
      .from("client_reviews")
      .insert({
        user_id: input.isAnonymous ? null : input.userId,
        author_name: input.isAnonymous ? "Anonymous" : input.authorName,
        author_role: input.isAnonymous ? "" : input.authorRole,
        avatar_url: input.isAnonymous ? "" : input.avatarUrl,
        auth_provider: input.isAnonymous ? "anonymous" : input.authProvider,
        rating: input.rating,
        comment: input.comment,
        is_anonymous: input.isAnonymous,
        is_visible: true,
      })
      .select(
        "id, author_name, author_role, avatar_url, auth_provider, rating, comment, original_comment, original_rating, edited_at, edit_count, is_anonymous, is_visible, created_at"
      )
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to save review.");
    }

    await supabaseAdmin.from("review_fingerprints").insert({
      review_id: data.id,
      user_id: input.isAnonymous ? null : input.userId,
      is_anonymous: input.isAnonymous,
      device_hash: input.deviceHash,
      ip_hash: input.ipHash,
      created_at: data.created_at,
    });

    revalidateReviewRoutes();
    return normalizeReview(
      { ...(data as unknown as Record<string, unknown>), canEdit: true }
    );
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}

export async function editClientReview(params: {
  id: number;
  userId: string | null;
  deviceHash: string;
  comment: string;
  rating?: number;
}): Promise<ClientReview | null> {
  if (!isSupabaseConfigured()) {
    throw new StorageUnavailableError(
      "Supabase database is not configured yet."
    );
  }

  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc("admin_edit_review", {
      p_token: tokenWriter.token,
      p_id: params.id,
      p_user_id: (params.userId ?? null) as unknown as string,
      p_device_hash: params.deviceHash,
      p_comment: params.comment,
      p_rating: (params.rating ?? null) as unknown as number,
    });

    if (error) {
      if (error.message?.includes("FORBIDDEN_EDIT") || error.code === "42501") {
        throw new ReviewForbiddenError();
      }
      throw new Error(error.message || "Could not update comment.");
    }

    revalidateReviewRoutes();
    return data
      ? normalizeReview(data as unknown as Record<string, unknown>)
      : null;
  }

  if (supabaseAdmin) {
    const { data: existing, error: fetchErr } = await supabaseAdmin
      .from("client_reviews")
      .select("*")
      .eq("id", params.id)
      .maybeSingle();

    if (fetchErr) throw new Error(fetchErr.message);
    if (!existing) return null;

    if (!existing.is_anonymous) {
      if (!params.userId || existing.user_id !== params.userId) {
        throw new ReviewForbiddenError();
      }
    } else {
      const { data: fp } = await supabaseAdmin
        .from("review_fingerprints")
        .select("device_hash")
        .eq("review_id", params.id)
        .maybeSingle();

      if (
        !params.deviceHash ||
        !fp?.device_hash ||
        fp.device_hash !== params.deviceHash
      ) {
        throw new ReviewForbiddenError();
      }
    }

    const nextRating = params.rating ?? existing.rating;
    if (params.comment === existing.comment && nextRating === existing.rating) {
      return normalizeReview({
        ...(existing as unknown as Record<string, unknown>),
        canEdit: true,
      });
    }

    const { data: updated, error: updErr } = await supabaseAdmin
      .from("client_reviews")
      .update({
        original_comment: existing.original_comment ?? existing.comment,
        original_rating: existing.original_rating ?? existing.rating,
        comment: params.comment,
        rating: nextRating,
        edited_at: new Date().toISOString(),
        edit_count: (existing.edit_count ?? 0) + 1,
      })
      .eq("id", params.id)
      .select(
        "id, author_name, author_role, avatar_url, auth_provider, rating, comment, original_comment, original_rating, edited_at, edit_count, is_anonymous, is_visible, created_at"
      )
      .single();

    if (updErr || !updated) {
      throw new Error(updErr?.message || "Could not update comment.");
    }

    revalidateReviewRoutes();
    return normalizeReview({
      ...(updated as unknown as Record<string, unknown>),
      canEdit: true,
    });
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}

export async function resetAllReviewCooldownsAdmin(): Promise<string> {
  if (!isSupabaseConfigured()) {
    throw new StorageUnavailableError(
      "Supabase database is not configured yet."
    );
  }

  const tokenWriter = getSupabaseTokenWriter();
  const supabaseAdmin = getSupabaseAdminClient();

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_reset_review_cooldowns",
      { p_token: tokenWriter.token }
    );
    if (error) throw new Error(error.message);
    revalidateReviewRoutes();
    return typeof data === "string" ? data : new Date().toISOString();
  }

  if (supabaseAdmin) {
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("review_cooldown_state")
      .upsert({ id: 1, reset_at: now, updated_at: now });
    if (error) throw new Error(error.message);
    revalidateReviewRoutes();
    return now;
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}

export async function setReviewVisibility(
  id: number,
  isVisible: boolean
): Promise<ClientReview | null> {
  const supabaseAdmin = getSupabaseAdminClient();
  const tokenWriter = getSupabaseTokenWriter();

  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from("client_reviews")
      .update({ is_visible: isVisible })
      .eq("id", id)
      .select(
        "id, author_name, author_role, avatar_url, auth_provider, rating, comment, original_comment, original_rating, edited_at, edit_count, is_anonymous, is_visible, created_at"
      )
      .maybeSingle();

    if (error) throw new Error(error.message);

    revalidateReviewRoutes();

    return data
      ? normalizeReview(data as unknown as Record<string, unknown>)
      : null;
  }

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc(
      "admin_set_review_visibility",
      {
        p_token: tokenWriter.token,
        p_id: id,
        p_visible: isVisible,
      }
    );

    if (error) throw new Error(error.message);

    revalidateReviewRoutes();

    return data
      ? normalizeReview(data as unknown as Record<string, unknown>)
      : null;
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}

export async function deleteClientReview(id: number): Promise<boolean> {
  const supabaseAdmin = getSupabaseAdminClient();
  const tokenWriter = getSupabaseTokenWriter();

  if (supabaseAdmin) {
    const { error, count } = await supabaseAdmin
      .from("client_reviews")
      .delete({ count: "exact" })
      .eq("id", id);

    if (error) throw new Error(error.message);

    revalidateReviewRoutes();

    return (count ?? 0) > 0;
  }

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc("admin_delete_review", {
      p_token: tokenWriter.token,
      p_id: id,
    });

    if (error) throw new Error(error.message);

    revalidateReviewRoutes();

    return Boolean(data);
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}
