"use client";

import { useState } from "react";
import { EMOTION_COLOR, EMOTION_DISPLAY_ORDER, percent } from "@/lib/emotions";
import { EMOTIONS } from "@/lib/model/schema";
import { TableView, tableClass } from "@/components/ui";
import { EmotionLegend } from "./legend";

export interface StackRow {
  key: string;
  total: number;
  /** Counts in the order of EMOTIONS. */
  counts: number[];
}

interface Hover {
  row: string;
  emotion: string;
  count: number;
  share: number;
  x: number;
  y: number;
}

/** 100% stacked bars: how each group's profiles split across the six emotions. */
export function StackedBars({ rows, groupLabel }: { rows: StackRow[]; groupLabel: string }) {
  const [hover, setHover] = useState<Hover | null>(null);

  return (
    <div>
      <EmotionLegend />
      <div className="relative mt-4" onPointerLeave={() => setHover(null)}>
        <ul className="grid gap-3">
          {rows.map((row) => {
            const top = row.counts.indexOf(Math.max(...row.counts));
            return (
              <li key={row.key} className="grid grid-cols-[5.5rem_1fr] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[6.5rem_1fr_9rem]">
                <span className="truncate">{row.key}</span>
                <span className="flex h-5 gap-[2px] overflow-hidden rounded-[4px]">
                  {EMOTION_DISPLAY_ORDER.map((emotion) => {
                    const count = row.counts[EMOTIONS.indexOf(emotion)];
                    if (count === 0) return null;
                    const share = count / row.total;
                    const active = hover?.row === row.key && hover.emotion === emotion;
                    return (
                      <span
                        key={emotion}
                        className="h-full transition-opacity"
                        style={{
                          flexGrow: count,
                          flexBasis: 0,
                          minWidth: 3,
                          background: EMOTION_COLOR[emotion],
                          opacity: hover && !active ? 0.45 : 1,
                        }}
                        onPointerMove={(event) => {
                          const box = event.currentTarget.closest("[data-plot]")?.getBoundingClientRect();
                          setHover({
                            row: row.key,
                            emotion,
                            count,
                            share,
                            x: event.clientX - (box?.left ?? 0),
                            y: event.clientY - (box?.top ?? 0),
                          });
                        }}
                      />
                    );
                  })}
                </span>
                <span className="col-start-2 text-ink-2 tabular-nums sm:col-start-3 sm:text-right">
                  {EMOTIONS[top]} {percent(row.counts[top] / row.total)}
                </span>
              </li>
            );
          })}
        </ul>
        <div data-plot className="pointer-events-none absolute inset-0">
          {hover ? (
            <div
              className="absolute z-10 w-max max-w-56 rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg"
              style={{ left: hover.x, top: hover.y - 12, transform: `translate(${hover.x > 200 ? "-100%" : "0"}, -100%)` }}
            >
              <p className="text-ink-2">{hover.row}</p>
              <p className="flex items-center gap-1.5 font-medium">
                <span className="size-2.5 rounded-[3px]" style={{ background: EMOTION_COLOR[hover.emotion as keyof typeof EMOTION_COLOR] }} />
                {hover.emotion}: {percent(hover.share)} <span className="font-normal text-ink-2">({hover.count} profiles)</span>
              </p>
            </div>
          ) : null}
        </div>
      </div>
      <TableView>
        <table className={tableClass}>
          <thead>
            <tr>
              <th scope="col">{groupLabel}</th>
              {EMOTIONS.map((emotion) => (
                <th key={emotion} scope="col" className="text-right">
                  {emotion}
                </th>
              ))}
              <th scope="col" className="text-right">
                Profiles
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td>{row.key}</td>
                {row.counts.map((count, i) => (
                  <td key={i} className="text-right">
                    {count}
                  </td>
                ))}
                <td className="text-right">{row.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableView>
    </div>
  );
}
