import type { Metadata } from "next";
import { EmotionBars } from "@/components/charts/emotion-bars";
import { StackedBars, type StackRow } from "@/components/charts/stacked-bars";
import { Card, CardTitle, PageIntro, StatTile, tableClass } from "@/components/ui";
import { EMOTION_COLOR, percent } from "@/lib/emotions";
import { insights } from "@/lib/model/card";
import { EMOTIONS, FIELD_SPECS, NUMERIC_FIELDS, type Emotion } from "@/lib/model/schema";

export const metadata: Metadata = {
  title: "Insights",
  description: "How emotions split across platforms, usage time, age and gender in the dataset behind the model.",
};

function leader(row: StackRow) {
  const top = row.counts.indexOf(Math.max(...row.counts));
  return { emotion: EMOTIONS[top], share: row.counts[top] / row.total };
}

/** Findings are derived from the data at build time, so the copy can never drift from the charts. */
function findings() {
  const platforms = insights.byPlatform.map((row) => ({ ...row, ...leader(row) })).sort((a, b) => b.share - a.share);
  const [first, second] = platforms;
  const mixed = platforms[platforms.length - 1];
  const usage = insights.byUsageBand;
  const heavy = leader(usage[usage.length - 1]);
  const light = leader(usage[0]);
  const byMinutes = [...insights.meansByEmotion].sort((a, b) => b.dailyUsageMinutes - a.dailyUsageMinutes);
  return [
    `${first.key} is the most one-sided platform: ${percent(first.share)} of its profiles are labelled ${first.emotion}.`,
    `${second.key} follows, with ${percent(second.share)} labelled ${second.emotion}.`,
    `${mixed.key} is the most mixed. Its leading emotion, ${mixed.emotion}, covers only ${percent(mixed.share)} of profiles.`,
    `People online 150 minutes or more a day are mostly labelled ${heavy.emotion} (${percent(heavy.share)}); under 60 minutes, ${light.emotion} leads (${percent(light.share)}).`,
    `${byMinutes[0].emotion} profiles spend the longest online, ${Math.round(byMinutes[0].dailyUsageMinutes)} minutes a day on average. ${byMinutes[byMinutes.length - 1].emotion} profiles spend the least, ${Math.round(byMinutes[byMinutes.length - 1].dailyUsageMinutes)} minutes.`,
  ];
}

export default function InsightsPage() {
  const total = insights.uniqueProfiles;
  const distribution = EMOTIONS.map((emotion, i) => ({
    emotion,
    value: insights.emotionCounts[i] / total,
    display: String(insights.emotionCounts[i]),
  })).sort((a, b) => b.value - a.value);
  const maxShare = distribution[0].value;

  return (
    <>
      <PageIntro eyebrow="Dataset insights" title="How emotion varies with platform and habit">
        <p>
          Every chart here is computed from the {total} distinct profiles the model learns from, taken from the public
          Social Media Usage and Emotional Well-Being dataset. They describe this dataset, not social media users at
          large.
        </p>
      </PageIntro>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Distinct profiles" value={String(total)} note={`from ${insights.cleanedRows.toLocaleString("en-US")} cleaned rows`} />
        <StatTile label="Platforms" value={String(insights.byPlatform.length)} />
        <StatTile label="Emotions" value={String(EMOTIONS.length)} />
        <StatTile label="Age range" value="21 to 35" note="years" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle hint="Number of distinct profiles labelled with each emotion.">Emotion mix</CardTitle>
          <EmotionBars rows={distribution} max={maxShare} />
        </Card>
        <Card>
          <CardTitle>What stands out</CardTitle>
          <ul className="grid gap-3 text-sm leading-relaxed">
            {findings().map((finding) => (
              <li key={finding} className="flex gap-3">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-2" aria-hidden="true" />
                {finding}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-5">
        <CardTitle hint="Share of each platform's profiles by dominant emotion. The label on the right names the leading emotion.">
          Emotion by platform
        </CardTitle>
        <StackedBars rows={insights.byPlatform} groupLabel="Platform" />
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle hint="Minutes per day on the platform.">Emotion by daily usage</CardTitle>
          <StackedBars rows={insights.byUsageBand} groupLabel="Minutes per day" />
        </Card>
        <div className="grid gap-5">
          <Card>
            <CardTitle>Emotion by age</CardTitle>
            <StackedBars rows={insights.byAgeBand} groupLabel="Age" />
          </Card>
          <Card>
            <CardTitle>Emotion by gender</CardTitle>
            <StackedBars rows={insights.byGender} groupLabel="Gender" />
          </Card>
        </div>
      </div>

      <Card className="mt-5">
        <CardTitle hint="Mean of each activity measure across the profiles labelled with that emotion.">
          Average activity by emotion
        </CardTitle>
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Emotion</th>
                {NUMERIC_FIELDS.map((field) => (
                  <th key={field} scope="col" className="text-right">
                    {FIELD_SPECS[field].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {insights.meansByEmotion.map((row) => (
                <tr key={row.emotion}>
                  <td>
                    <span className="flex items-center gap-2">
                      <span className="size-2.5 rounded-[3px]" style={{ background: EMOTION_COLOR[row.emotion as Emotion] }} aria-hidden="true" />
                      {row.emotion}
                    </span>
                  </td>
                  {NUMERIC_FIELDS.map((field) => (
                    <td key={field} className="text-right">
                      {row[field].toFixed(1)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
