import type { Metadata } from "next";
import { ConfusionMatrix } from "@/components/charts/confusion-matrix";
import { ValueBars } from "@/components/charts/value-bars";
import { Card, CardTitle, PageIntro, StatTile, tableClass } from "@/components/ui";
import { percent } from "@/lib/emotions";
import { metrics } from "@/lib/model/card";
import { MODEL_VERSION, TRAINING_RANGE, TREE_COUNT } from "@/lib/model/inference";
import { EMOTIONS, FIELD_SPECS, NUMERIC_FIELDS, type Emotion, type NumericField } from "@/lib/model/schema";

export const metadata: Metadata = {
  title: "Model",
  description: "How the emotion model was trained, how accurate it is on unseen profiles, and where its limits are.",
};

const featureLabel = (feature: string) =>
  feature in FIELD_SPECS ? FIELD_SPECS[feature as NumericField].label : feature[0].toUpperCase() + feature.slice(1);

export default function ModelPage() {
  const ev = metrics.evaluation;
  const weakest = [...ev.perClass].sort((a, b) => a.f1 - b.f1)[0];
  const weakestIndex = EMOTIONS.indexOf(weakest.emotion as Emotion);
  const misses = ev.confusionMatrix[weakestIndex].map((count, i) => (i === weakestIndex ? -1 : count));
  const confusedWith = EMOTIONS[misses.indexOf(Math.max(...misses))];
  return (
    <>
      <PageIntro eyebrow={`Model card · ${MODEL_VERSION}`} title="How good is the model, honestly?">
        <p>
          An XGBoost classifier with {TREE_COUNT} small trees reads eight inputs and returns a probability for each of
          six emotions. It is right about {percent(ev.accuracy)} of the time on profiles it has never seen, roughly{" "}
          {Math.round(ev.accuracy / ev.chance)} times better than guessing.
        </p>
      </PageIntro>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Accuracy on unseen profiles" value={percent(ev.accuracy, 1)} note={`plus or minus ${percent(ev.accuracyStd, 1)} across folds`} />
        <StatTile label="Macro F1" value={ev.macroF1.toFixed(2)} note="average across the six emotions" />
        <StatTile label="Chance rate" value={percent(ev.chance, 1)} note={`${percent(ev.majorityBaseline, 1)} if you always guess the commonest`} />
        <StatTile label="Training profiles" value={String(metrics.uniqueProfiles)} note="distinct, after de-duplication" />
      </div>

      <Card className="mt-5">
        <CardTitle>Why this number is lower than the 98% reported earlier</CardTitle>
        <div className="grid max-w-3xl gap-3 text-sm leading-relaxed text-ink-2">
          <p>
            The source data has {metrics.cleanedRows.toLocaleString("en-US")} usable rows, but only{" "}
            {metrics.uniqueProfiles} distinct profiles: most rows are exact copies of another row. The original
            notebook split those rows at random, so nearly every test row had an identical twin in the training set and
            the model could simply recall the answer.
          </p>
          <p>
            Re-running that protocol with this model gives{" "}
            <span className="font-medium text-ink">{percent(ev.duplicateSplitAccuracy, 1)}</span>. Removing the copies
            first, so the model is always tested on profiles it has not seen, gives{" "}
            <span className="font-medium text-ink">{percent(ev.accuracy, 1)}</span>. The second figure is the one that
            tells you how the model behaves on a new person, so it is the one this site reports.
          </p>
        </div>
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle hint="Counts from cross-validation. Darker cells hold a larger share of their row; the diagonal is correct predictions.">
            Where it gets confused
          </CardTitle>
          <ConfusionMatrix matrix={ev.confusionMatrix} />
        </Card>
        <Card>
          <CardTitle hint="Precision: when it predicts this emotion, how often it is right. Recall: how many true cases it finds.">
            Accuracy by emotion
          </CardTitle>
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th scope="col">Emotion</th>
                  <th scope="col" className="text-right">Precision</th>
                  <th scope="col" className="text-right">Recall</th>
                  <th scope="col" className="text-right">F1</th>
                  <th scope="col" className="text-right">Profiles</th>
                </tr>
              </thead>
              <tbody>
                {ev.perClass.map((row) => (
                  <tr key={row.emotion}>
                    <td>{row.emotion}</td>
                    <td className="text-right">{percent(row.precision)}</td>
                    <td className="text-right">{percent(row.recall)}</td>
                    <td className="text-right">{row.f1.toFixed(2)}</td>
                    <td className="text-right">{row.support}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle hint="Share of the model's total split gain attributed to each input.">Which inputs it leans on</CardTitle>
          <ValueBars
            rows={metrics.featureImportance.map((f) => ({ label: featureLabel(f.feature), value: f.share, display: percent(f.share) }))}
          />
        </Card>
        <Card>
          <CardTitle hint="Values outside these ranges are accepted but flagged, because tree models cannot extrapolate.">
            What it was trained on
          </CardTitle>
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Input</th>
                <th scope="col" className="text-right">Lowest seen</th>
                <th scope="col" className="text-right">Highest seen</th>
              </tr>
            </thead>
            <tbody>
              {NUMERIC_FIELDS.map((field) => (
                <tr key={field}>
                  <td>
                    {FIELD_SPECS[field].label} <span className="text-ink-2">({FIELD_SPECS[field].unit})</span>
                  </td>
                  <td className="text-right">{TRAINING_RANGE[field].min}</td>
                  <td className="text-right">{TRAINING_RANGE[field].max}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>How it was built</CardTitle>
          <ol className="grid list-decimal gap-2 pl-5 text-sm leading-relaxed text-ink-2">
            <li>Clean the raw files: drop blank lines, repair rows with age and gender swapped, discard corrupted records.</li>
            <li>Remove exact duplicate profiles so each one counts once.</li>
            <li>Encode platform and gender as indicator columns; keep the six numeric inputs as they are.</li>
            <li>Train XGBoost ({metrics.params.n_estimators} rounds, depth {metrics.params.max_depth}) and evaluate with {ev.protocol}.</li>
            <li>Export the trees to JSON. The site evaluates them in TypeScript and a test checks the results match XGBoost.</li>
          </ol>
        </Card>
        <Card>
          <CardTitle>Limits to keep in mind</CardTitle>
          <ul className="grid list-disc gap-2 pl-5 text-sm leading-relaxed text-ink-2">
            <li>It learned from {metrics.uniqueProfiles} profiles aged 21 to 35 on seven platforms. It knows nothing beyond that.</li>
            <li>The emotion labels come with the dataset, one per profile. They are not a clinical assessment.</li>
            <li>It finds associations, not causes. A platform does not make anyone happy or anxious.</li>
            <li>
              {weakest.emotion} is its weakest class, and is most often mistaken for {confusedWith}.
            </li>
            <li>Do not use it to make decisions about a real person.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
