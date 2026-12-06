import Link from "next/link";

export default function ReserveLoading() {
  return (
    <div className="relative min-h-screen bg-bg text-fg">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-grid opacity-45"
      />

      {/* Instant Branded Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-14 sm:h-[60px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="font-display text-xl sm:text-2xl tracking-wide uppercase text-fg"
            >
              KHEVCRAFT
            </Link>
            <span className="hidden sm:inline-block h-4 w-px bg-line" />
            <span className="hidden sm:inline-block font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
              Project Inquiry
            </span>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted hover:border-fg hover:text-fg"
          >
            <span aria-hidden="true">←</span>
            <span>Portfolio</span>
          </Link>
        </div>
      </header>

      {/* Instant Visual Skeleton Matching /reserve Studio */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-pulse">
        {/* Live Queue Skeleton */}
        <section className="studio-card rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-44 rounded-full bg-surface-2" />
            <div className="h-7 w-24 rounded-full bg-surface-2" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-16 rounded-xl border border-line bg-input/70"
              />
            ))}
          </div>
        </section>

        {/* 2-Column Booking Studio Skeleton */}
        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] items-start">
          {/* Step 01 Calendar Skeleton */}
          <section className="studio-card rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-line pb-3.5">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-surface-2" />
                <div className="space-y-1.5">
                  <div className="h-2.5 w-8 rounded bg-surface-2" />
                  <div className="h-4 w-28 rounded bg-surface-2" />
                </div>
              </div>
              <div className="h-8 w-36 rounded-full bg-surface-2" />
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 35 }).map((_, i) => (
                <div
                  key={i}
                  className="h-10 rounded-xl bg-surface-2/70"
                />
              ))}
            </div>

            <div className="h-14 rounded-xl bg-input/70 border border-line" />
          </section>

          {/* Step 02 Brief Skeleton */}
          <section className="studio-card rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-line pb-3.5">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-surface-2" />
                <div className="space-y-1.5">
                  <div className="h-2.5 w-8 rounded bg-surface-2" />
                  <div className="h-4 w-32 rounded bg-surface-2" />
                </div>
              </div>
              <div className="h-6 w-20 rounded-full bg-surface-2" />
            </div>

            <div className="h-14 rounded-xl bg-input/70 border border-line" />
            <div className="h-10 rounded-xl bg-surface-2/70" />
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="h-11 rounded-xl bg-input/70 border border-line" />
              <div className="h-11 rounded-xl bg-input/70 border border-line" />
            </div>
            <div className="h-11 rounded-xl bg-input/70 border border-line" />
            <div className="h-24 rounded-xl bg-input/70 border border-line" />
            <div className="h-11 rounded-full bg-surface-2" />
          </section>
        </div>
      </main>
    </div>
  );
}
