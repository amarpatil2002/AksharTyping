import type { ReactNode } from "react";

// ============================================================================
// COMMON SKELETON LOADING
// One set of building blocks + ready-made page skeletons, so every loading
// state in the app looks the same and keeps the layout of the real content.
// ============================================================================

/** A single grey block. Size and shape come from `className`. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`}
    />
  );
}

/** Wraps a skeleton so screen readers announce it once. */
function Busy({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function SkeletonText({
  lines = 3,
  className = "",
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton
          key={i}
          className={`h-3 ${i === lines - 1 && lines > 1 ? "w-2/3" : "w-full"}`}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({
  lines = 3,
  className = "",
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-5 ${className}`}
    >
      <Skeleton className="h-5 w-1/2" />
      <SkeletonText lines={lines} className="mt-4" />
    </div>
  );
}

export function SkeletonGrid({
  count = 6,
  className = "grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3",
  label = "Loading",
}: {
  count?: number;
  className?: string;
  label?: string;
}) {
  return (
    <Busy label={label} className={className}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </Busy>
  );
}

export function SkeletonRows({
  rows = 6,
  label = "Loading",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <Busy label={label} className="space-y-2 p-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </Busy>
  );
}

// ---------------------------------------------------------------------------
// Page level skeletons
// ---------------------------------------------------------------------------

/** Default page placeholder (hero + a grid of cards). Used while routes load. */
export function PageSkeleton({ label = "Loading page" }: { label?: string }) {
  return (
    <Busy
      label={label}
      className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </Busy>
  );
}

/** Dashboard / history: stat tiles, a chart and a list. */
export function DashboardSkeleton({
  label = "Loading dashboard",
}: {
  label?: string;
}) {
  return (
    <Busy label={label} className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-4"
          >
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="mt-3 h-7 w-2/3" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="mt-4 h-60 w-full" />
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-2">
        <SkeletonRows rows={4} label="Loading list" />
      </div>
    </Busy>
  );
}

/** Typing result and analytics pages. */
export function ResultPageSkeleton({
  label = "Loading your result",
}: {
  label?: string;
}) {
  return (
    <Busy
      label={label}
      className="mx-auto w-full max-w-6xl space-y-5 bg-[#F8FAFC] px-4 py-8 sm:px-6"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <Skeleton className="h-5 w-32 rounded-full" />
        <Skeleton className="mt-3 h-8 w-2/3" />
        <Skeleton className="mt-3 h-4 w-1/2" />
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-4"
          >
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="mt-3 h-8 w-3/4" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-4 h-64 w-full" />
        </div>
        <SkeletonCard lines={6} />
      </div>
    </Busy>
  );
}

/** Typing workspace: top bar, passage pane, typing pane. */
export function WorkspaceSkeleton({
  label = "Preparing your typing workspace",
}: {
  label?: string;
}) {
  return (
    <Busy label={label} className="flex h-full min-h-screen flex-col bg-[#edf3ff]">
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Skeleton className="h-6 w-48" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-24" />
        </div>
      </div>
      <div className="grid flex-1 gap-4 p-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <SkeletonText lines={10} />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <SkeletonText lines={10} />
        </div>
      </div>
    </Busy>
  );
}

/** Login / register / OTP modal while the session is being checked. */
export function AuthModalSkeleton() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <Busy
        label="Loading sign in"
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        <div className="mt-5 space-y-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      </Busy>
    </div>
  );
}
