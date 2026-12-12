import { EMOTIONS } from "@/lib/model/schema";

/**
 * Confusion matrix as a shaded table. Shade is the share of each row (how the
 * true emotion was predicted); the number in the cell is the raw count.
 */
export function ConfusionMatrix({ matrix }: { matrix: number[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[30rem] border-separate border-spacing-[2px] text-center text-sm tabular-nums">
        <caption className="sr-only">Rows are the true emotion, columns are the predicted emotion.</caption>
        <thead>
          <tr>
            <th scope="col" className="px-2 py-1 text-left text-xs font-normal text-ink-2">
              True ↓ · Predicted →
            </th>
            {EMOTIONS.map((emotion) => (
              <th key={emotion} scope="col" className="px-1 py-1 text-xs font-medium text-ink-2">
                {emotion}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => {
            const total = row.reduce((a, b) => a + b, 0);
            return (
              <tr key={EMOTIONS[i]}>
                <th scope="row" className="px-2 py-1 text-left text-xs font-medium text-ink-2">
                  {EMOTIONS[i]}
                </th>
                {row.map((count, j) => {
                  const share = total ? count / total : 0;
                  const step = count === 0 ? 0 : Math.min(6, 1 + Math.floor(share * 5.999));
                  return (
                    <td
                      key={j}
                      title={`True ${EMOTIONS[i]}, predicted ${EMOTIONS[j]}: ${count} of ${total} (${Math.round(share * 100)}%)`}
                      className={`h-10 rounded-[4px] ${i === j ? "font-semibold" : ""}`}
                      style={{ background: `var(--seq-${step})`, color: step >= 4 ? "var(--seq-ink-hi)" : "var(--ink)" }}
                    >
                      {count}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
