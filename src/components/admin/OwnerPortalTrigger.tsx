"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCarouselStore } from "@/store/useCarouselStore";
import { useTheme } from "@/components/providers/ThemeProvider";
import { INPUT_LIMITS } from "@/lib/validation";

type AuthStep = "password" | "otp";

function formatMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function OwnerPortalTrigger() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const prefersReducedMotion = useReducedMotion();
  const activeAccent = useCarouselStore((s) => s.activeAccent);
  const setCursor = useCarouselStore((s) => s.setCursor);

  const [authenticated, setAuthenticated] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<AuthStep>("password");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("lu****07@gmail.com");
  const [expiresLeft, setExpiresLeft] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);
  const [hovered, setHovered] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const otpInputRef = useRef<HTMLInputElement>(null);
  const portalAlertSentRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/session", { cache: "no-store" })
      .then(async (res): Promise<{ authenticated?: boolean }> =>
        res.ok
          ? ((await res.json()) as { authenticated?: boolean })
          : { authenticated: false }
      )
      .then((data) => {
        if (active) setAuthenticated(Boolean(data.authenticated));
      })
      .catch(() => {
        // Ignore network check error
      });
    return () => {
      active = false;
    };
  }, []);

  const openFreshLogin = (trigger: "button" | "shortcut" = "button") => {
    setStep("password");
    setError(null);
    setInfo(null);
    setPassword("");
    setOtp("");
    setExpiresLeft(0);
    setResendCooldown(0);
    setModalOpen(true);

    if (!portalAlertSentRef.current) {
      portalAlertSentRef.current = true;
      fetch("/api/admin/access-alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trigger }),
        keepalive: true,
      }).catch(() => {
        // Silent best-effort alert
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (authenticated) {
          router.push("/admin");
        } else {
          openFreshLogin("shortcut");
        }
        return;
      }

      if (e.key === "Escape" && modalOpen) {
        e.stopPropagation();
        setModalOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authenticated, modalOpen, router]);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = setTimeout(() => {
      if (step === "otp") {
        otpInputRef.current?.focus();
      } else {
        passwordInputRef.current?.focus();
      }
    }, 60);
    return () => {
      clearTimeout(id);
      document.body.style.overflow = prevOverflow;
    };
  }, [modalOpen, step]);

  // Countdown timers for OTP expiry & resend cooldown
  useEffect(() => {
    if (!modalOpen || step !== "otp") return;
    const timer = setInterval(() => {
      setExpiresLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [modalOpen, step]);

  const handleTriggerClick = () => {
    setCursor("default");
    if (authenticated) {
      router.push("/admin");
      return;
    }
    openFreshLogin();
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || submitting) return;
    if (password.length > INPUT_LIMITS.adminPasswordMax) {
      setError(
        `Password must be ${INPUT_LIMITS.adminPasswordMax} characters or fewer.`
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setInfo(null);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        otpRequired?: boolean;
        maskedEmail?: string;
        expiresInSeconds?: number;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || "Incorrect password.");
        setShakeCount((c) => c + 1);
        setPassword("");
        passwordInputRef.current?.focus();
        return;
      }

      if (data.otpRequired) {
        setPassword("");
        setOtp("");
        setMaskedEmail(data.maskedEmail || "lu****07@gmail.com");
        setExpiresLeft(data.expiresInSeconds ?? 300);
        setResendCooldown(30);
        setInfo(
          `6-digit OTP sent to ${data.maskedEmail || "lu****07@gmail.com"}. Check your inbox or spam folder.`
        );
        setStep("otp");
        return;
      }

      setAuthenticated(true);
      setModalOpen(false);
      router.push("/admin");
    } catch {
      setError("Could not reach server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otp.replace(/\D+/g, "").slice(0, 6);
    if (cleanOtp.length !== 6 || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp: cleanOtp }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        expired?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || "Incorrect OTP code.");
        setShakeCount((c) => c + 1);
        setOtp("");
        if (data.expired) {
          setStep("password");
          setInfo(null);
        } else {
          otpInputRef.current?.focus();
        }
        return;
      }

      setAuthenticated(true);
      setModalOpen(false);
      router.push("/admin");
    } catch {
      setError("Could not reach server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resending || resendCooldown > 0) return;
    setResending(true);
    setError(null);
    setInfo(null);

    try {
      const res = await fetch("/api/admin/resend-otp", {
        method: "POST",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        expired?: boolean;
        maskedEmail?: string;
        expiresInSeconds?: number;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || "Could not resend OTP.");
        if (data.expired) {
          setStep("password");
        }
        return;
      }

      setOtp("");
      setMaskedEmail(data.maskedEmail || maskedEmail);
      setExpiresLeft(data.expiresInSeconds ?? 300);
      setResendCooldown(30);
      setInfo(
        `A fresh 6-digit OTP has been sent to ${data.maskedEmail || maskedEmail}.`
      );
      otpInputRef.current?.focus();
    } catch {
      setError("Network error while resending OTP.");
    } finally {
      setResending(false);
    }
  };

  const dur = prefersReducedMotion ? 0.01 : 0.22;

  return (
    <>
      {/* Discreet Bottom-Left Owner Button (replaces Next.js dev indicator spot) */}
      <button
        type="button"
        onClick={handleTriggerClick}
        onMouseEnter={() => {
          setHovered(true);
          setCursor("link");
        }}
        onMouseLeave={() => {
          setHovered(false);
          setCursor("default");
        }}
        aria-label={authenticated ? "Open Admin Panel" : "Owner Admin Login"}
        title={
          authenticated
            ? "Open Admin Panel (Ctrl+Shift+K)"
            : "Owner Login (Ctrl+Shift+K)"
        }
        style={{
          borderColor: hovered ? activeAccent : undefined,
          boxShadow: hovered ? `0 0 18px ${activeAccent}33` : undefined,
        }}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 sm:bottom-5 sm:left-5 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface/90 text-fg/80 shadow-lg backdrop-blur-md transition-all duration-200 hover:text-fg focus-visible:outline-2 focus-visible:outline-fg active:scale-95"
      >
        <span className="font-display text-lg leading-none tracking-tight select-none">
          K
        </span>
        {authenticated && (
          <span
            aria-hidden="true"
            style={{ backgroundColor: activeAccent }}
            className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface"
          />
        )}
      </button>

      {/* Owner 2-Step Password + Email OTP Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            key="owner-auth-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur }}
            onClick={() => setModalOpen(false)}
            className={`fixed inset-0 z-[65] flex items-center justify-center p-4 backdrop-blur-md ${
              isLight ? "bg-black/45" : "bg-black/75"
            }`}
          >
            <motion.div
              key={`owner-auth-card-${shakeCount}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="owner-auth-title"
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={
                shakeCount > 0 && !prefersReducedMotion
                  ? {
                      opacity: 1,
                      scale: 1,
                      y: 0,
                      x: [0, -8, 8, -5, 5, 0],
                    }
                  : { opacity: 1, scale: 1, y: 0 }
              }
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: shakeCount > 0 ? 0.35 : dur }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 mb-4 sm:mb-5">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: activeAccent }}
                    />
                    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                      {step === "password"
                        ? "Owner Access · Step 1 of 2"
                        : "Email Verification · Step 2 of 2"}
                    </span>
                  </div>
                  <h2
                    id="owner-auth-title"
                    className="font-display text-3xl sm:text-4xl uppercase leading-none text-fg"
                  >
                    {step === "password" ? "Admin Console" : "Verify OTP"}
                  </h2>
                </div>

                <button
                  type="button"
                  aria-label="Close owner login"
                  onClick={() => setModalOpen(false)}
                  onMouseEnter={() => setCursor("link")}
                  onMouseLeave={() => setCursor("default")}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-sm text-muted transition-colors hover:border-fg hover:text-fg"
                >
                  ✕
                </button>
              </div>

              {step === "password" ? (
                <>
                  <p className="text-sm text-muted leading-relaxed mb-4">
                    Enter your owner password. A 6-digit verification code will
                    be emailed to verify admin access.
                  </p>

                  <form onSubmit={handlePasswordSubmit} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          htmlFor="owner-password-input"
                          className="font-mono text-[11px] uppercase tracking-widest text-muted"
                        >
                          Password
                        </label>
                        <span className="font-mono text-[10px] text-muted tabular-nums">
                          {password.length} / {INPUT_LIMITS.adminPasswordMax}
                        </span>
                      </div>
                      <div className="relative">
                        <input
                          ref={passwordInputRef}
                          id="owner-password-input"
                          type={showPassword ? "text" : "password"}
                          maxLength={INPUT_LIMITS.adminPasswordMax}
                          value={password}
                          onChange={(e) =>
                            setPassword(
                              e.target.value.slice(
                                0,
                                INPUT_LIMITS.adminPasswordMax
                              )
                            )
                          }
                          autoComplete="current-password"
                          placeholder="Enter admin password"
                          disabled={submitting}
                          className="w-full rounded-xl border border-line bg-input px-4 py-3 pr-16 font-mono text-base sm:text-sm text-fg placeholder:text-muted/60 focus:border-fg/60 focus:outline-none disabled:opacity-60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          onMouseEnter={() => setCursor("link")}
                          onMouseLeave={() => setCursor("default")}
                          className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-wider text-muted hover:text-fg px-1.5 py-1"
                        >
                          {showPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <p
                        role="alert"
                        className={`rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 font-mono text-xs leading-relaxed ${
                          isLight ? "text-red-700" : "text-red-300"
                        }`}
                      >
                        {error}
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        onMouseEnter={() => setCursor("link")}
                        onMouseLeave={() => setCursor("default")}
                        className="rounded-full border border-line px-4 py-2.5 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:border-fg hover:text-fg"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || !password.trim()}
                        onMouseEnter={() => setCursor("link")}
                        onMouseLeave={() => setCursor("default")}
                        style={{ backgroundColor: activeAccent }}
                        className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        <span>
                          {submitting ? "Sending OTP..." : "Send OTP"}
                        </span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted leading-relaxed mb-4">
                    Enter the 6-digit code sent to{" "}
                    <strong className="font-mono text-xs text-fg">
                      {maskedEmail}
                    </strong>{" "}
                    to access the Owner Admin Console.
                  </p>

                  <form onSubmit={handleOtpSubmit} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          htmlFor="owner-otp-input"
                          className="font-mono text-[11px] uppercase tracking-widest text-muted"
                        >
                          6-Digit OTP Code
                        </label>
                        <span
                          className={`font-mono text-[10px] tabular-nums ${
                            expiresLeft <= 30 ? "text-amber-500" : "text-muted"
                          }`}
                        >
                          {expiresLeft > 0
                            ? `Expires in ${formatMmSs(expiresLeft)}`
                            : "Code expired"}
                        </span>
                      </div>

                      <input
                        ref={otpInputRef}
                        id="owner-otp-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otp}
                        onChange={(e) => {
                          const digits = e.target.value
                            .replace(/\D+/g, "")
                            .slice(0, 6);
                          setOtp(digits);
                          setError(null);
                        }}
                        placeholder="000000"
                        disabled={submitting}
                        className="w-full rounded-xl border border-line bg-input px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.42em] text-fg placeholder:text-muted/35 focus:border-fg/60 focus:outline-none disabled:opacity-60 tabular-nums"
                      />
                    </div>

                    {info && (
                      <p
                        role="status"
                        className={`rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed ${
                          isLight ? "text-emerald-700" : "text-emerald-300"
                        }`}
                      >
                        {info}
                      </p>
                    )}

                    {error && (
                      <p
                        role="alert"
                        className={`rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 font-mono text-xs leading-relaxed ${
                          isLight ? "text-red-700" : "text-red-300"
                        }`}
                      >
                        {error}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setStep("password");
                          setError(null);
                          setInfo(null);
                          setOtp("");
                        }}
                        className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-fg"
                      >
                        ← Back
                      </button>

                      <button
                        type="button"
                        disabled={resending || resendCooldown > 0}
                        onClick={handleResendOtp}
                        className="font-mono text-[11px] uppercase tracking-wider text-fg underline decoration-line-strong underline-offset-4 hover:text-accent disabled:opacity-45 disabled:no-underline"
                      >
                        {resending
                          ? "Resending..."
                          : resendCooldown > 0
                            ? `Resend in ${resendCooldown}s`
                            : "Resend OTP"}
                      </button>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        onMouseEnter={() => setCursor("link")}
                        onMouseLeave={() => setCursor("default")}
                        className="rounded-full border border-line px-4 py-2.5 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:border-fg hover:text-fg"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={
                          submitting || otp.length !== 6 || expiresLeft === 0
                        }
                        onMouseEnter={() => setCursor("link")}
                        onMouseLeave={() => setCursor("default")}
                        style={{ backgroundColor: activeAccent }}
                        className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-mono text-xs uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        <span>
                          {submitting ? "Verifying..." : "Verify & Unlock"}
                        </span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
