"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * Code sample with a copy button. The literal {origin} is replaced with the
 * address the visitor is on, so samples can be pasted and run as they are.
 */
export function CodeBlock({ code, label }: { code: string; label: string }) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "https://your-deployment.vercel.app");
  const [copied, setCopied] = useState(false);
  const text = code.replaceAll("{origin}", origin);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be denied; the text stays selectable.
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface-2">
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5 text-xs text-ink-2">
        <span>{label}</span>
        <button type="button" onClick={copy} className="rounded px-2 py-0.5 hover:bg-surface hover:text-ink" aria-live="polite">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[13px] leading-relaxed" suppressHydrationWarning>
        <code suppressHydrationWarning>{text}</code>
      </pre>
    </div>
  );
}
