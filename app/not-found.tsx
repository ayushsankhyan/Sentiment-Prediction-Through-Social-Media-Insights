import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-3 text-ink-2">That address does not match anything on this site.</p>
      <Link href="/" className="mt-6 inline-block rounded-full bg-ink px-4 py-2 text-sm font-medium text-plane">
        Back to the predictor
      </Link>
    </div>
  );
}
