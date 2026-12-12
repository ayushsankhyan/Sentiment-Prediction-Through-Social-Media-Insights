/** Single-series horizontal bars for a ranked magnitude, each with its value at the end. */
export function ValueBars({ rows }: { rows: { label: string; value: number; display: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <ul className="grid gap-2.5">
      {rows.map(({ label, value, display }) => (
        <li key={label} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm">
          <span className="truncate text-ink-2">{label}</span>
          <span className="block h-2.5 border-l border-line-strong">
            <span className="block h-full rounded-r-[4px]" style={{ width: `${(value / max) * 100}%`, background: "var(--seq-bar)" }} />
          </span>
          <span className="text-right tabular-nums">{display}</span>
        </li>
      ))}
    </ul>
  );
}
