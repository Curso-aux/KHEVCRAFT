"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useTheme } from "@/components/providers/ThemeProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import { INPUT_LIMITS } from "@/lib/validation";
import type {
  ClientReview,
  ReviewerProfile,
  ReviewsData,
} from "@/lib/types";

const RATING_LABELS: Record<number, string> = {
  1: "Needs work",
  2: "Fair",
  3: "Good",
  4: "Great",
  5: "Exceptional",
};

function StarIcon({
  filled,
  className = "h-4 w-4",
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function GoogleGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09C6.23 6.86 8.88 4.75 12 4.75Z"
      />
    </svg>
  );
}

function ReviewAvatar({
  name,
  avatarUrl,
  isAnonymous,
}: {
  name: string;
  avatarUrl: string;
  isAnonymous: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (isAnonymous) {
    return (
      <div
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-muted"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          className="h-4.5 w-4.5"
        >
          <path d="M20 21a8 8 0 0 0-16 0" />
          <circle cx="12" cy="8" r="4" />
        </svg>
      </div>
    );
  }

  if (avatarUrl && !imgFailed) {
    return (
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-line-strong bg-bg">
        <Image
          src={avatarUrl}
          alt={name}
          fill
          unoptimized
          referrerPolicy="no-referrer"
          sizes="40px"
          onError={() => setImgFailed(true)}
          className="object-cover"
        />
      </div>
    );
  }

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-2 font-mono text-xs font-medium text-fg"
    >
      {initials || "C"}
    </div>
  );
}

function formatReviewDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

type ReviewsSectionProps = {
  initialData: ReviewsData;
  initialReviewer: ReviewerProfile | null;
  initialAuthError?: boolean;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
};

export function ReviewsSection({
  initialData,
  initialReviewer,
  initialAuthError = false,
  supabaseUrl,
  supabasePublishableKey,
}: ReviewsSectionProps) {
  const setCursor = useCarouselStore((s) => s.setCursor);
  const activeAccent = useCarouselStore((s) => s.activeAccent);
  const { theme } = useTheme();
  const isLight = theme === "light";
  const prefersReducedMotion = useReducedMotion();

  const [reviews, setReviews] = useState<ClientReview[]>(initialData.reviews);
  const [summary, setSummary] = useState(initialData.summary);
  const [reviewer, setReviewer] = useState<ReviewerProfile | null>(
    initialReviewer
  );

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [authorRole, setAuthorRole] = useState<string>("");
  const [comment, setComment] = useState<string>("");
  const [honeypot, setHoneypot] = useState<string>("");

  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    initialAuthError
      ? "Google sign-in could not be completed. Make sure Google OAuth is enabled in Supabase, or toggle 'Comment anonymously' to post right away."
      : null
  );
  const [success, setSuccess] = useState<string | null>(null);

  const resolvedSupabaseUrl =
    supabaseUrl?.trim() || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const resolvedPublishableKey =
    supabasePublishableKey?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";
  const oauthAvailable = Boolean(resolvedSupabaseUrl && resolvedPublishableKey);

  // Sync browser Supabase Auth state after Google OAuth redirect
  useEffect(() => {
    const supabase = createSupabaseBrowserClient(
      resolvedSupabaseUrl,
      resolvedPublishableKey
    );
    if (!supabase) return;

    const extractProfile = (user: {
      email?: string;
      user_metadata?: Record<string, unknown>;
    } | null): ReviewerProfile | null => {
      if (!user) return null;
      const meta = user.user_metadata ?? {};
      const name =
        (typeof meta.full_name === "string" && meta.full_name.trim()) ||
        (typeof meta.name === "string" && meta.name.trim()) ||
        (typeof user.email === "string" ? user.email.split("@")[0] : "") ||
        "Client";
      const avatarUrl =
        (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
        (typeof meta.picture === "string" && meta.picture.trim()) ||
        "";
      return { name, avatarUrl };
    };

    supabase.auth.getUser().then(({ data }) => {
      const profile = extractProfile(data.user);
      if (profile) {
        setReviewer(profile);
        setIsAnonymous(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const profile = extractProfile(session?.user ?? null);
      setReviewer(profile);
      if (profile) {
        setIsAnonymous(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [resolvedSupabaseUrl, resolvedPublishableKey]);

  const handleGoogleSignIn = async () => {
    const supabase = createSupabaseBrowserClient(
      resolvedSupabaseUrl,
      resolvedPublishableKey
    );

    if (!supabase || !resolvedSupabaseUrl || !resolvedPublishableKey) {
      setError(
        "Google sign-in is not configured yet. You can still comment anonymously."
      );
      return;
    }

    setSigningIn(true);
    setError(null);
    try {
      // Pre-check that Google provider is enabled in Supabase before redirecting
      // so visitors never land on a raw JSON 400 "Unsupported provider" screen.
      const settingsRes = await fetch(
        `${resolvedSupabaseUrl}/auth/v1/settings`,
        {
          headers: { apikey: resolvedPublishableKey },
          cache: "no-store",
        }
      );
      if (settingsRes.ok) {
        const settings = (await settingsRes.json()) as {
          external?: { google?: boolean };
        };
        if (!settings.external?.google) {
          setError(
            "Google sign-in isn't enabled in Supabase yet (Authentication → Providers → Google). Turn on 'Comment anonymously' above to post right away."
          );
          setSigningIn(false);
          return;
        }
      }

      const redirectTo = `${window.location.origin}/auth/callback?next=/%23reviews`;
      const { error: authErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (authErr) {
        setError(
          authErr.message ||
            "Could not start Google sign-in. You can still comment anonymously."
        );
        setSigningIn(false);
      }
    } catch {
      setError("Could not start Google sign-in. Please try again.");
      setSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    const supabase = createSupabaseBrowserClient(
      resolvedSupabaseUrl,
      resolvedPublishableKey
    );
    if (!supabase || signingOut) return;
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      setReviewer(null);
      setIsAnonymous(true);
    } finally {
      setSigningOut(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setError(null);
    setSuccess(null);

    if (!isAnonymous && !reviewer) {
      setError(
        "Please click 'Continue with Google' to show your profile picture, or turn on 'Comment anonymously'."
      );
      return;
    }

    const trimmed = comment.trim();
    if (trimmed.length < INPUT_LIMITS.reviewCommentMin) {
      setError(
        `Please write at least ${INPUT_LIMITS.reviewCommentMin} characters in your comment.`
      );
      return;
    }
    if (trimmed.length > INPUT_LIMITS.reviewCommentMax) {
      setError(
        `Comment cannot exceed ${INPUT_LIMITS.reviewCommentMax} characters.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          comment: trimmed,
          authorRole: isAnonymous ? "" : authorRole.trim(),
          isAnonymous,
          website: honeypot,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        reviews?: ClientReview[];
        summary?: ReviewsData["summary"];
      };

      if (!res.ok || !payload.ok) {
        setError(payload.error || "Could not submit your review.");
        return;
      }

      if (payload.reviews) setReviews(payload.reviews);
      if (payload.summary) setSummary(payload.summary);
      setComment("");
      setAuthorRole("");
      setRating(5);
      setSuccess("Thank you! Your rating and comment have been published.");
    } catch {
      setError("Network error while submitting your review.");
    } finally {
      setSubmitting(false);
    }
  };

  const reveal = {
    initial: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.12 },
    transition: {
      duration: prefersReducedMotion ? 0.01 : 0.6,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  };

  const displayStar = hoverRating || rating;

  return (
    <section
      id="reviews"
      className="relative border-t border-line py-10 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-10 overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid opacity-30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 -left-24 h-[400px] w-[400px] rounded-full blur-3xl opacity-[0.11] transition-colors duration-700"
        style={{ backgroundColor: activeAccent }}
      />

      <div className="relative z-10 mx-auto max-w-6xl">
        {/* Section Header */}
        <motion.div
          {...reveal}
          className="mb-6 sm:mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-line pb-4 sm:pb-6"
        >
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.26em] text-muted mb-2.5">
              <span
                aria-hidden="true"
                className="h-[2px] w-4 rounded-full transition-colors duration-500"
                style={{ backgroundColor: activeAccent }}
              />
              Client Feedback
            </p>
            <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl uppercase leading-[0.92] sm:leading-[0.9] tracking-tight text-metallic">
              Ratings &amp; Reviews
            </h2>
          </div>

          <div className="flex items-center gap-4">
            {summary.total > 0 ? (
              <div className="flex items-center gap-3.5">
                <span className="font-display text-4xl sm:text-5xl leading-none text-fg tabular-nums">
                  {summary.average.toFixed(1)}
                </span>
                <div>
                  <div
                    className="flex items-center gap-0.5 text-amber-500"
                    aria-label={`${summary.average.toFixed(1)} out of 5 stars`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <StarIcon
                        key={star}
                        filled={star <= Math.round(summary.average)}
                        className="h-3.5 w-3.5"
                      />
                    ))}
                  </div>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums">
                    {summary.total} {summary.total === 1 ? "Review" : "Reviews"}
                  </p>
                </div>
              </div>
            ) : (
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                No reviews yet · Be the first
              </p>
            )}
          </div>
        </motion.div>

        {/* Main 2-Column Layout */}
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-[380px_1fr] items-start">
          {/* Left Column: Breakdown + Composer */}
          <motion.div {...reveal} className="space-y-4">
            {/* Rating Breakdown Card (shown when reviews exist) */}
            {summary.total > 0 && (
              <div className="studio-card rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between border-b border-line pb-2.5 mb-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
                    Rating Distribution
                  </span>
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {summary.average.toFixed(1)} / 5.0
                  </span>
                </div>
                <div className="space-y-1.5">
                  {([5, 4, 3, 2, 1] as const).map((star) => {
                    const count = summary.distribution[star] ?? 0;
                    const pct =
                      summary.total > 0
                        ? Math.round((count / summary.total) * 100)
                        : 0;
                    return (
                      <div
                        key={star}
                        className="flex items-center gap-3 font-mono text-[11px] text-muted tabular-nums"
                      >
                        <span className="w-7 shrink-0">{star}★</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <div
                            className="h-full rounded-full bg-fg/80 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-6 text-right text-muted">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Leave a Review Composer */}
            <form
              onSubmit={handleSubmit}
              className="studio-card rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted">
                  Leave a Rating
                </span>
                <span className="text-xs font-medium text-amber-500">
                  {RATING_LABELS[displayStar]}
                </span>
              </div>

              {/* Hidden Anti-Spam Honeypot */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                maxLength={INPUT_LIMITS.reviewHoneypotMax}
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="sr-only"
                aria-hidden="true"
              />

              {/* Star Selector */}
              <div>
                <div
                  role="radiogroup"
                  aria-label="Select your rating from 1 to 5 stars"
                  className="flex items-center gap-1.5"
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= displayStar;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={`${star} star${star === 1 ? "" : "s"}`}
                        onClick={() => setRating(star)}
                        onMouseEnter={() => {
                          setHoverRating(star);
                          setCursor("link");
                        }}
                        onMouseLeave={() => {
                          setHoverRating(0);
                          setCursor("default");
                        }}
                        className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border transition-all duration-150 active:scale-95 ${
                          active
                            ? "border-amber-500/40 bg-amber-500/12 text-amber-500"
                            : "border-line bg-input text-muted/60 hover:border-line-strong hover:text-fg"
                        }`}
                      >
                        <StarIcon filled={active} className="h-5 w-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Anonymous Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-input px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-medium text-fg">
                    Comment anonymously
                  </p>
                  <p className="text-[11px] font-light text-muted">
                    Hide your name and profile photo
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isAnonymous}
                  onClick={() => {
                    setIsAnonymous((prev) => !prev);
                    setError(null);
                  }}
                  onMouseEnter={() => setCursor("link")}
                  onMouseLeave={() => setCursor("default")}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 ${
                    isAnonymous
                      ? "border-fg bg-fg"
                      : "border-line-strong bg-surface-2"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform duration-200 ${
                      isAnonymous
                        ? "translate-x-5 bg-bg"
                        : "translate-x-1 bg-muted"
                    }`}
                  />
                </button>
              </div>

              {/* Identity Section */}
              {isAnonymous ? (
                <div className="flex items-center gap-3 rounded-xl border border-line bg-input px-3.5 py-2.5">
                  <ReviewAvatar name="Anonymous" avatarUrl="" isAnonymous />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-fg">Anonymous</p>
                    <p className="text-[11px] font-light text-muted">
                      No account needed · Identity hidden
                    </p>
                  </div>
                </div>
              ) : reviewer ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-input px-3.5 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <ReviewAvatar
                        name={reviewer.name}
                        avatarUrl={reviewer.avatarUrl}
                        isAnonymous={false}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-fg">
                          {reviewer.name}
                        </p>
                        <p className="flex items-center gap-1.5 text-[11px] font-light text-muted">
                          <GoogleGlyph />
                          <span>Verified Google profile</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignOut}
                      disabled={signingOut}
                      onMouseEnter={() => setCursor("link")}
                      onMouseLeave={() => setCursor("default")}
                      className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg transition-colors"
                    >
                      {signingOut ? "..." : "Sign out"}
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="review-role-input"
                        className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted"
                      >
                        Role / Company (Optional)
                      </label>
                      <span className="font-mono text-[10px] text-muted tabular-nums">
                        {authorRole.length} / {INPUT_LIMITS.reviewAuthorRoleMax}
                      </span>
                    </div>
                    <input
                      id="review-role-input"
                      type="text"
                      maxLength={INPUT_LIMITS.reviewAuthorRoleMax}
                      value={authorRole}
                      onChange={(e) =>
                        setAuthorRole(
                          e.target.value.slice(0, INPUT_LIMITS.reviewAuthorRoleMax)
                        )
                      }
                      placeholder="e.g. Startup Founder, Web Client"
                      className="w-full rounded-xl border border-line bg-input px-3.5 py-2 text-base sm:text-sm text-fg placeholder:text-muted/60 focus:border-line-strong focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 rounded-xl border border-line bg-input p-3.5">
                  <p className="text-xs font-light leading-relaxed text-muted">
                    Sign in with Google to automatically display your verified
                    name &amp; profile picture on your review.
                  </p>
                  <button
                    type="button"
                    disabled={signingIn || !oauthAvailable}
                    onClick={handleGoogleSignIn}
                    onMouseEnter={() => setCursor("link")}
                    onMouseLeave={() => setCursor("default")}
                    className="flex w-full items-center justify-center gap-2.5 rounded-full border border-line-strong bg-surface px-4 py-2.5 text-xs font-medium tracking-wide text-fg transition-colors hover:border-fg hover:bg-surface-2 disabled:opacity-50 active:scale-[0.99]"
                  >
                    <GoogleGlyph />
                    <span>
                      {signingIn ? "Redirecting to Google..." : "Continue with Google"}
                    </span>
                  </button>
                </div>
              )}

              {/* Comment Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="review-comment-input"
                    className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted"
                  >
                    Your Comment
                  </label>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      comment.length >= INPUT_LIMITS.reviewCommentMax
                        ? "text-amber-500 font-semibold"
                        : "text-muted"
                    }`}
                  >
                    {comment.length} / {INPUT_LIMITS.reviewCommentMax}
                  </span>
                </div>
                <textarea
                  id="review-comment-input"
                  rows={3}
                  maxLength={INPUT_LIMITS.reviewCommentMax}
                  value={comment}
                  onChange={(e) =>
                    setComment(
                      e.target.value.slice(0, INPUT_LIMITS.reviewCommentMax)
                    )
                  }
                  placeholder="Share your experience working together..."
                  className="w-full rounded-xl border border-line bg-input px-3.5 py-2.5 text-base sm:text-sm font-light leading-relaxed text-fg placeholder:text-muted/60 focus:border-line-strong focus:outline-none resize-y"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className={`rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs leading-relaxed ${
                    isLight ? "text-red-700" : "text-red-300"
                  }`}
                >
                  {error}
                </p>
              )}

              {success && (
                <p
                  role="status"
                  className={`rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs leading-relaxed ${
                    isLight ? "text-emerald-700" : "text-emerald-300"
                  }`}
                >
                  {success}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  comment.trim().length < 3 ||
                  (!isAnonymous && !reviewer)
                }
                onMouseEnter={() => setCursor("link")}
                onMouseLeave={() => setCursor("default")}
                className="w-full rounded-full bg-fg px-5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-bg transition-opacity hover:opacity-90 disabled:opacity-40 active:scale-[0.99]"
              >
                {submitting
                  ? "Publishing..."
                  : isAnonymous
                    ? "Post Anonymous Review"
                    : "Publish Review"}
              </button>
            </form>
          </motion.div>

          {/* Right Column: Published Reviews List */}
          <motion.div {...reveal} className="space-y-3.5">
            {reviews.length === 0 ? (
              <div className="studio-card flex flex-col items-center justify-center rounded-2xl px-5 py-10 text-center">
                <div className="mb-3 flex items-center gap-1 text-muted/40">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <StarIcon key={s} filled={false} className="h-5 w-5" />
                  ))}
                </div>
                <p className="text-base font-medium text-fg">
                  No client reviews yet
                </p>
                <p className="mt-1.5 max-w-sm text-sm font-light text-muted leading-relaxed">
                  Worked with me on a project? Sign in with Google or leave an
                  anonymous rating to be the first featured review.
                </p>
              </div>
            ) : (
              reviews.map((review) => (
                <article
                  key={review.id}
                  className="studio-card rounded-2xl p-4 sm:p-5 transition-colors duration-200 hover:border-line-strong"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ReviewAvatar
                        name={review.authorName}
                        avatarUrl={review.avatarUrl}
                        isAnonymous={review.isAnonymous}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-medium tracking-[-0.01em] text-fg">
                            {review.authorName}
                          </h3>
                          {review.authProvider === "google" &&
                            !review.isAnonymous && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] text-muted">
                                <GoogleGlyph />
                                <span>Verified</span>
                              </span>
                            )}
                          {review.isAnonymous && (
                            <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                              Anonymous
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs font-light text-muted">
                          {review.authorRole ? (
                            <>
                              {review.authorRole}
                              <span className="mx-1.5 text-fg/25">·</span>
                            </>
                          ) : null}
                          <time dateTime={review.createdAt}>
                            {formatReviewDate(review.createdAt)}
                          </time>
                        </p>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-0.5 text-amber-500 shrink-0 pt-0.5"
                      aria-label={`Rated ${review.rating} out of 5 stars`}
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <StarIcon
                          key={star}
                          filled={star <= review.rating}
                          className="h-3.5 w-3.5"
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-sm sm:text-[15px] font-light leading-[1.65] tracking-[-0.008em] text-fg/90 whitespace-pre-line break-words">
                    {review.comment}
                  </p>
                </article>
              ))
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
