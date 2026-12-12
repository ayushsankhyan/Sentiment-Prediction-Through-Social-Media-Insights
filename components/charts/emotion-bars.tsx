import { EMOTION_COLOR, percent } from "@/lib/emotions";
import type { Emotion } from "@/lib/model/schema";

interface Row {
  emotion: Emotion;
  /** Share between 0 and 1. */
  value: number;
  /** Optional text shown instead of the percentage, for example a count. */
  display?: string;
}

/** Horizontal bars, one per emotion, each labelled with its name and value. */
export function EmotionBars({ rows, max = 1, highlight }: { rows: Row[]; max?: number; highlight?: Emotion }) {
  return (
    <ul className="grid gap-2.5">
      {rows.map(({ emotion, value, display }) => (
        <li key={emotion} className="grid grid-cols-[5.5rem_1fr_3.25rem] items-center gap-3 text-sm">
          <span className={emotion === highlight ? "font-semibold" : "text-ink-2"}>{emotion}</span>
          <span className="block h-2.5 border-l border-line-strong">
            <span
              className="block h-full rounded-r-[4px] transition-[width] duration-300 ease-out"
              style={{ width: `${Math.max(0, Math.min(1, value / max)) * 100}%`, background: EMOTION_COLOR[emotion], minWidth: value > 0 ? 2 : 0 }}
            />
          </span>
          <span className={`text-right tabular-nums ${emotion === highlight ? "font-semibold" : "text-ink-2"}`}>
            {display ?? percent(value)}
          </span>
        </li>
      ))}
    </ul>
  );
}
