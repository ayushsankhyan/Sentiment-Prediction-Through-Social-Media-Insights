import Link from "next/link";
import { NavLinks } from "./nav-links";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-plane/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
            <rect x="2" y="13" width="4" height="9" rx="1.5" fill="var(--emotion-sadness)" />
            <rect x="8" y="8" width="4" height="14" rx="1.5" fill="var(--emotion-neutral)" />
            <rect x="14" y="2" width="4" height="20" rx="1.5" fill="var(--emotion-happiness)" />
            <rect x="20" y="10" width="2.5" height="12" rx="1.25" fill="var(--emotion-anxiety)" />
          </svg>
          <span className="hidden sm:inline">Social Media Insights</span>
        </Link>
        <NavLinks />
        <ThemeToggle />
      </div>
    </header>
  );
}
