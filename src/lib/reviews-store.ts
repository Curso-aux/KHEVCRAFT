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
  ReviewsData,
  ReviewsSummary,
} from "@/lib/types";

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

function normalizeReview(raw: Record<string, unknown>): ClientReview {
  const isAnonymous = Boolean(raw.isAnonymous ?? raw.is_anonymous);
  const providerRaw = String(
    raw.authProvider ?? raw.auth_provider ?? (isAnonymous ? "anonymous" : "google")
  );
  const authProvider: ReviewAuthProvider =
    providerRaw === "google" && !isAnonymous ? "google" : "anonymous";

  return {
    id: Number(raw.id),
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
    isAnonymous,
    isVisible: raw.isVisible !== undefined ? Boolean(raw.isVisible) : raw.is_visible !== false,
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString()),
  };
}

export async function readPublicReviews(): Promise<ReviewsData> {
  const supabase = getSupabaseReadClient();
  if (!supabase) {
    return { reviews: [], summary: computeReviewsSummary([]) };
  }

  try {
    const { data, error } = await supabase
      .from("client_reviews")
      .select(
        "id, author_name, author_role, avatar_url, auth_provider, rating, comment, is_anonymous, is_visible, created_at"
      )
      .eq("is_visible", true)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100);

    if (error) throw error;

    const reviews = (data ?? []).map((row) =>
      normalizeReview(row as unknown as Record<string, unknown>)
    );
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
          "id, author_name, author_role, avatar_url, auth_provider, rating, comment, is_anonymous, is_visible, created_at"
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
};

export async function createClientReview(
  input: CreateReviewInput
): Promise<ClientReview> {
  if (!isSupabaseConfigured()) {
    throw new StorageUnavailableError(
      "Supabase database is not configured yet."
    );
  }

  const supabaseAdmin = getSupabaseAdminClient();
  const tokenWriter = getSupabaseTokenWriter();

  if (supabaseAdmin) {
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
        "id, author_name, author_role, avatar_url, auth_provider, rating, comment, is_anonymous, is_visible, created_at"
      )
      .single();

    if (error || !data) {
      throw new Error(error?.message || "Failed to save review.");
    }

    try {
      revalidatePath("/");
      revalidatePath("/admin");
    } catch {
      // Ignore outside request context
    }

    return normalizeReview(data as unknown as Record<string, unknown>);
  }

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
    });

    if (error || !data) {
      throw new Error(error?.message || "Failed to save review.");
    }

    try {
      revalidatePath("/");
      revalidatePath("/admin");
    } catch {
      // Ignore outside request context
    }

    return normalizeReview(data as unknown as Record<string, unknown>);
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
        "id, author_name, author_role, avatar_url, auth_provider, rating, comment, is_anonymous, is_visible, created_at"
      )
      .maybeSingle();

    if (error) throw new Error(error.message);

    try {
      revalidatePath("/");
      revalidatePath("/admin");
    } catch {
      // Ignore
    }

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

    try {
      revalidatePath("/");
      revalidatePath("/admin");
    } catch {
      // Ignore
    }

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

    try {
      revalidatePath("/");
      revalidatePath("/admin");
    } catch {
      // Ignore
    }

    return (count ?? 0) > 0;
  }

  if (tokenWriter) {
    const { data, error } = await tokenWriter.client.rpc("admin_delete_review", {
      p_token: tokenWriter.token,
      p_id: id,
    });

    if (error) throw new Error(error.message);

    try {
      revalidatePath("/");
      revalidatePath("/admin");
    } catch {
      // Ignore
    }

    return Boolean(data);
  }

  throw new StorageUnavailableError(
    "Supabase write credentials are not configured on the server."
  );
}
