const REPO = "https://github.com/ayushsankhyan/Sentiment-Prediction-Through-Social-Media-Insights";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-ink-2 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <p className="max-w-xl">
          A research demo, not a diagnostic tool. Predictions describe patterns in a small public dataset and say
          nothing certain about any one person.
        </p>
        <p className="shrink-0">
          Built by Ayush Sankhyan ·{" "}
          <a href={REPO} className="underline underline-offset-4 hover:text-ink">
            Source on GitHub
          </a>
        </p>
      </div>
    </footer>
  );
}
