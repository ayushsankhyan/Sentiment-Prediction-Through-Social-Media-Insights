"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="py-24 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-3 text-ink-2">The page failed to load. Your inputs were not saved anywhere.</p>
      <button type="button" onClick={reset} className="mt-6 rounded-full bg-ink px-4 py-2 text-sm font-medium text-plane">
        Try again
      </button>
    </div>
  );
}
