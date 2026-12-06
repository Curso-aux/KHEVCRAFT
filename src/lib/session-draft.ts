"use client";

/**
 * Hydration-safe browser sessionStorage draft helpers.
 * Preserves user-entered form inputs across page refreshes (F5) and
 * OAuth redirects within the current browser tab session, while automatically
 * clearing when the browser session ends. Never use for passwords or OTPs.
 */

export const SESSION_DRAFT_KEYS = {
  inquiryForm: "khevcraft:session:inquiry-draft:v1",
  reviewForm: "khevcraft:session:review-draft:v1",
  adminPortfolio: "khevcraft:session:admin-portfolio-draft:v1",
  adminTab: "khevcraft:session:admin-active-tab:v1",
  adminInquiries: "khevcraft:session:admin-inquiries-draft:v1",
} as const;

export function readSessionDraft<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeSessionDraft<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function clearSessionDraft(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Restores a draft asynchronously in a microtask after hydration so SSR HTML
 * always matches initial client render and React 19 strict effect rules stay clean.
 */
export function scheduleSessionRestore<T>(
  key: string,
  onRestore: (draft: T | null) => void
): () => void {
  let cancelled = false;
  queueMicrotask(() => {
    if (cancelled) return;
    onRestore(readSessionDraft<T>(key));
  });
  return () => {
    cancelled = true;
  };
}
