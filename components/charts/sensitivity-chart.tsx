"use client";

import { useState } from "react";
import { EMOTION_COLOR, percent } from "@/lib/emotions";
import type { NumericSensitivity } from "@/lib/model/predict";
import type { Emotion } from "@/lib/model/schema";

const W = 280;
const H = 96;
const PAD = { top: 8, right: 8, bottom: 4, left: 8 };
const STRIP = 6;

/**
 * How the chance of the predicted emotion moves as one input changes and the
 * rest stay fixed. The strip underneath shows which emotion would win at each value.
 */
export function SensitivityChart({
  curve,
  baseline,
  confidence,
  unit,
}: {
  curve: NumericSensitivity;
  baseline: Emotion;
  /** Probability of the baseline emotion for the profile as entered. */
  confidence: number;
  unit: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const { points } = curve;
  const min = points[0].value;
  const max = points[points.length - 1].value;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom - STRIP - 6;
  const x = (value: number) => PAD.left + ((value - min) / (max - min)) * plotW;
  const y = (p: number) => PAD.top + (1 - p) * plotH;
  const color = EMOTION_COLOR[baseline];

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.value).toFixed(1)},${y(p.probability).toFixed(1)}`).join("");
  const area = `${line}L${x(max).toFixed(1)},${y(0)}L${x(min).toFixed(1)},${y(0)}Z`;

  // The marker sits on the curve at the current input, clamped to the plotted range.
  const clamped = Math.min(max, Math.max(min, curve.current));
  const nearest = (value: number) =>
    points.reduce((best, p, i) => (Math.abs(p.value - value) < Math.abs(points[best].value - value) ? i : best), 0);
  const inRange = clamped === curve.current;
  // At rest the marker shows the profile as entered; while hovering it follows the pointer.
  const point =
    hover !== null
      ? points[hover]
      : inRange
        ? { value: curve.current, emotion: baseline, probability: confidence }
        : points[nearest(clamped)];
  const stripY = PAD.top + plotH + 6;
  const half = plotW / (points.length - 1) / 2;

  return (
    <figure>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full touch-none"
          role="img"
          aria-label={`Chance of ${baseline} as ${curve.feature} goes from ${min} to ${max}`}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const value = min + (((event.clientX - box.left) / box.width) * W - PAD.left) / plotW * (max - min);
            setHover(nearest(Math.min(max, Math.max(min, value))));
          }}
          onPointerLeave={() => setHover(null)}
        >
          <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke="var(--line-strong)" strokeWidth="1" />
          <line x1={PAD.left} x2={W - PAD.right} y1={y(0.5)} y2={y(0.5)} stroke="var(--line)" strokeWidth="1" />
          <line x1={PAD.left} x2={W - PAD.right} y1={y(1)} y2={y(1)} stroke="var(--line)" strokeWidth="1" />
          <path d={area} fill={color} opacity="0.1" />
          <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {points.map((p, i) => (
            <rect
              key={i}
              x={Math.max(PAD.left, x(p.value) - half)}
              width={Math.min(x(p.value) + half, W - PAD.right) - Math.max(PAD.left, x(p.value) - half)}
              y={stripY}
              height={STRIP}
              fill={EMOTION_COLOR[p.emotion]}
            />
          ))}
          {hover !== null ? (
            <line x1={x(point.value)} x2={x(point.value)} y1={PAD.top} y2={stripY + STRIP} stroke="var(--ink-2)" strokeWidth="1" />
          ) : null}
          <circle cx={x(point.value)} cy={y(point.probability)} r="5" fill={color} stroke="var(--surface)" strokeWidth="2" />
        </svg>
      </div>
      <figcaption className="mt-1.5 flex items-baseline justify-between gap-2 text-xs text-ink-2 tabular-nums">
        <span>{min}</span>
        <span className="text-center text-ink">
          {hover === null ? "Now" : "At"} {point.value} {unit}:{" "}
          <span className="inline-flex items-center gap-1 font-medium">
            <span className="size-2 rounded-[2px]" style={{ background: EMOTION_COLOR[point.emotion] }} />
            {point.emotion}
          </span>
          {point.emotion === baseline ? ` ${percent(point.probability)}` : `, ${baseline} ${percent(point.probability)}`}
        </span>
        <span>{max}</span>
      </figcaption>
    </figure>
  );
}
