"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { EmotionBars } from "@/components/charts/emotion-bars";
import { SensitivityChart } from "@/components/charts/sensitivity-chart";
import { Card, CardTitle } from "@/components/ui";
import { EMOTION_BLURB, EMOTION_COLOR, percent } from "@/lib/emotions";
import type { Explanation } from "@/lib/model/predict";
import {
  DEFAULT_PROFILE,
  FIELD_SPECS,
  GENDERS,
  NUMERIC_FIELDS,
  PLATFORMS,
  type NumericField,
  type Profile,
} from "@/lib/model/schema";
import { PRESETS } from "./presets";

type Range = Record<NumericField, { min: number; max: number }>;
type Draft = Record<NumericField, string>;

const toDraft = (profile: Profile): Draft =>
  Object.fromEntries(NUMERIC_FIELDS.map((f) => [f, String(profile[f])])) as Draft;

function fieldError(field: NumericField, raw: string): string | null {
  const { label, min, max } = FIELD_SPECS[field];
  if (raw.trim() === "") return `Enter a value for ${label.toLowerCase()}.`;
  const value = Number(raw);
  if (!Number.isFinite(value)) return `${label} must be a number.`;
  if (value < min || value > max) return `${label} must be between ${min} and ${max.toLocaleString("en-US")}.`;
  return null;
}

export function Predictor({ initial, trainingRange }: { initial: Explanation; trainingRange: Range }) {
  const [categories, setCategories] = useState({ gender: DEFAULT_PROFILE.gender, platform: DEFAULT_PROFILE.platform });
  const [draft, setDraft] = useState<Draft>(toDraft(DEFAULT_PROFILE));
  const [result, setResult] = useState<Explanation>(initial);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [attempt, setAttempt] = useState(0);
  const firstRun = useRef(true);
  const formId = useId();

  const errors = useMemo(
    () => Object.fromEntries(NUMERIC_FIELDS.map((f) => [f, fieldError(f, draft[f])])) as Record<NumericField, string | null>,
    [draft],
  );
  const valid = NUMERIC_FIELDS.every((f) => !errors[f]);

  const profile = useMemo<Profile | null>(() => {
    if (!valid) return null;
    return {
      ...categories,
      ...(Object.fromEntries(NUMERIC_FIELDS.map((f) => [f, Number(draft[f])])) as Record<NumericField, number>),
    };
  }, [categories, draft, valid]);

  useEffect(() => {
    // The server already rendered the result for the default profile.
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (!profile) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("loading");
      try {
        const response = await fetch("/api/v1/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(profile),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Request failed with ${response.status}`);
        setResult((await response.json()) as Explanation);
        setStatus("idle");
      } catch (error) {
        if ((error as Error).name !== "AbortError") setStatus("error");
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [profile, attempt]);

  function apply(next: Profile) {
    setCategories({ gender: next.gender, platform: next.platform });
    setDraft(toDraft(next));
  }

  const { prediction, sensitivity } = result;
  const stale = status !== "idle" || !valid;
  const ranked = [...sensitivity.numeric].sort((a, b) => b.impact - a.impact);
  const strongest = [...sensitivity.numeric, ...sensitivity.categorical].sort((a, b) => b.impact - a.impact)[0];
  const strongestLabel =
    strongest.feature === "gender" || strongest.feature === "platform"
      ? strongest.feature
      : FIELD_SPECS[strongest.feature].label.toLowerCase();

  return (
    <div className="grid gap-5">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card>
          <CardTitle hint="Change anything and the prediction updates as you go.">Profile</CardTitle>

          <div className="mb-5 flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => apply(preset.profile)}
                className="rounded-full border border-line px-3 py-1.5 text-sm text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
              >
                {preset.name}
              </button>
            ))}
          </div>

          <form className="grid gap-5" onSubmit={(event) => event.preventDefault()} noValidate>
            <ChoiceGroup
              legend="Platform"
              name={`${formId}-platform`}
              options={PLATFORMS}
              value={categories.platform}
              onChange={(platform) => setCategories((c) => ({ ...c, platform }))}
            />
            <ChoiceGroup
              legend="Gender"
              name={`${formId}-gender`}
              options={GENDERS}
              value={categories.gender}
              onChange={(gender) => setCategories((c) => ({ ...c, gender }))}
            />

            <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              {NUMERIC_FIELDS.map((field) => {
                const spec = FIELD_SPECS[field];
                const range = trainingRange[field];
                const inputId = `${formId}-${field}`;
                const numeric = Number(draft[field]);
                const sliderValue = Number.isFinite(numeric) ? Math.min(range.max, Math.max(range.min, numeric)) : range.min;
                return (
                  <div key={field}>
                    <div className="flex items-baseline justify-between gap-3">
                      <label htmlFor={inputId} className="text-sm font-medium">
                        {spec.label} <span className="font-normal text-ink-2">({spec.unit})</span>
                      </label>
                      <input
                        id={inputId}
                        type="number"
                        inputMode="decimal"
                        min={spec.min}
                        max={spec.max}
                        step={spec.step}
                        value={draft[field]}
                        aria-invalid={errors[field] ? true : undefined}
                        aria-describedby={errors[field] ? `${inputId}-error` : undefined}
                        onChange={(event) => setDraft((d) => ({ ...d, [field]: event.target.value }))}
                        className="w-20 rounded-lg border border-line bg-surface px-2 py-1 text-right text-sm tabular-nums aria-[invalid]:border-warning-ink"
                      />
                    </div>
                    <input
                      type="range"
                      aria-label={`${spec.label} slider`}
                      min={range.min}
                      max={range.max}
                      step={spec.step}
                      value={sliderValue}
                      onChange={(event) => setDraft((d) => ({ ...d, [field]: event.target.value }))}
                      className="mt-2 w-full"
                    />
                    {errors[field] ? (
                      <p id={`${inputId}-error`} className="mt-1 text-sm text-warning-ink">
                        {errors[field]}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div>
              <button
                type="button"
                onClick={() => apply(DEFAULT_PROFILE)}
                className="text-sm text-ink-2 underline underline-offset-4 hover:text-ink"
              >
                Reset to the starting profile
              </button>
            </div>
          </form>
        </Card>

        <Card className="lg:sticky lg:top-20">
          <div aria-live="polite" aria-busy={status === "loading"}>
            <p className="text-sm text-ink-2">Predicted dominant emotion</p>
            <div className={`mt-2 flex items-center gap-3 transition-opacity ${stale ? "opacity-60" : ""}`}>
              <span className="size-4 shrink-0 rounded-full" style={{ background: EMOTION_COLOR[prediction.emotion] }} aria-hidden="true" />
              <p className="text-4xl font-semibold tracking-tight">{prediction.emotion}</p>
              <p className="ml-auto text-right">
                <span className="block text-2xl font-semibold tabular-nums">{percent(prediction.confidence)}</span>
                <span className="block text-xs text-ink-2">model confidence</span>
              </p>
            </div>
            <p className="mt-3 text-sm text-ink-2">{EMOTION_BLURB[prediction.emotion]}</p>
          </div>

          {!valid ? (
            <p className="mt-4 rounded-lg bg-warning-surface px-3 py-2 text-sm text-warning-ink">
              Fix the highlighted fields to update the prediction.
            </p>
          ) : null}
          {status === "error" ? (
            <p role="alert" className="mt-4 rounded-lg bg-warning-surface px-3 py-2 text-sm text-warning-ink">
              The prediction could not be updated.{" "}
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-medium underline underline-offset-4">
                Try again
              </button>
            </p>
          ) : null}

          <div className={`mt-6 transition-opacity ${stale ? "opacity-60" : ""}`}>
            <EmotionBars
              rows={prediction.probabilities.map((p) => ({ emotion: p.emotion, value: p.probability }))}
              highlight={prediction.emotion}
            />
          </div>

          {prediction.warnings.length > 0 ? (
            <div className="mt-5 rounded-lg bg-warning-surface px-3 py-2.5 text-sm text-warning-ink">
              <p className="font-medium">Outside what the model has seen</p>
              <ul className="mt-1 list-disc pl-5">
                {prediction.warnings.map((warning) => (
                  <li key={warning.field}>{warning.message}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="mt-5 border-t border-line pt-4 text-sm text-ink-2">
            For this profile, <span className="font-medium text-ink">{strongestLabel}</span> matters most: changing it
            alone can move the chance of {prediction.emotion} by up to {Math.round(strongest.impact * 100)} points.
          </p>
        </Card>
      </div>

      <Card>
        <CardTitle
          hint={`Each chart changes one input and holds the rest. The line is the chance of ${prediction.emotion}; the strip below it shows which emotion would be predicted instead. Hover or drag to read values.`}
        >
          What would change the prediction
        </CardTitle>
        <div className={`grid gap-x-8 gap-y-7 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${stale ? "opacity-60" : ""}`}>
          {ranked.map((curve) => (
            <div key={curve.feature}>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-medium">{FIELD_SPECS[curve.feature].label}</h3>
                <p className="text-xs text-ink-2 tabular-nums">up to {Math.round(curve.impact * 100)} pts</p>
              </div>
              <SensitivityChart curve={curve} baseline={prediction.emotion} confidence={prediction.confidence} unit={FIELD_SPECS[curve.feature].unit} />
            </div>
          ))}
        </div>

        <div className={`mt-8 grid gap-8 border-t border-line pt-6 transition-opacity sm:grid-cols-2 ${stale ? "opacity-60" : ""}`}>
          {sensitivity.categorical.map((group) => (
            <div key={group.feature}>
              <h3 className="mb-3 text-sm font-medium">
                If only the {group.feature} changed
                <span className="ml-2 font-normal text-ink-2">chance of {prediction.emotion}</span>
              </h3>
              <ul className="grid gap-2">
                {group.points.map((point) => (
                  <li key={point.value} className="grid grid-cols-[5.5rem_1fr_2.75rem_6rem] items-center gap-3 text-sm">
                    <span className={point.value === group.current ? "font-semibold" : "text-ink-2"}>{point.value}</span>
                    <span className="block h-2.5 border-l border-line-strong">
                      <span
                        className="block h-full rounded-r-[4px] transition-[width] duration-300"
                        style={{ width: `${point.probability * 100}%`, minWidth: 2, background: EMOTION_COLOR[prediction.emotion] }}
                      />
                    </span>
                    <span className="text-right tabular-nums">{percent(point.probability)}</span>
                    <span className="flex items-center gap-1.5 text-ink-2">
                      <span className="size-2 shrink-0 rounded-[2px]" style={{ background: EMOTION_COLOR[point.emotion] }} aria-hidden="true" />
                      {point.emotion}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function ChoiceGroup<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="cursor-pointer rounded-full border border-line px-3 py-1.5 text-sm transition-colors hover:border-line-strong has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-plane has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus"
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
