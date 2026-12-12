import Link from "next/link";
import { Predictor } from "@/components/predictor/predictor";
import { percent } from "@/lib/emotions";
import { metrics } from "@/lib/model/card";
import { TRAINING_RANGE } from "@/lib/model/inference";
import { explain } from "@/lib/model/predict";
import { DEFAULT_PROFILE } from "@/lib/model/schema";

export default function HomePage() {
  const evaluation = metrics.evaluation;
  return (
    <>
      <div className="max-w-3xl pb-8 pt-10 sm:pt-14">
        <p className="text-sm font-medium text-ink-2">Emotion prediction from social media activity</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          What does a social media habit say about how someone feels?
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-2 text-pretty">
          Describe a profile and an XGBoost model predicts the dominant emotion behind it, then shows which inputs
          would change its mind.
        </p>
      </div>

      <Predictor initial={explain(DEFAULT_PROFILE)} trainingRange={TRAINING_RANGE} />

      <section className="mt-12 grid gap-5 sm:grid-cols-3">
        <InfoLink href="/model" title={`${percent(evaluation.accuracy)} accurate on unseen profiles`}>
          Measured on profiles the model never trained on, against a {percent(evaluation.chance)} chance rate. See how
          it was tested and where it goes wrong.
        </InfoLink>
        <InfoLink href="/insights" title={`${metrics.uniqueProfiles} profiles, 7 platforms`}>
          Explore how emotions split across platforms, usage time and age in the underlying dataset.
        </InfoLink>
        <InfoLink href="/docs" title="One JSON API">
          The page above calls the same public endpoint you can. Predict one profile, a batch, or get the explanation.
        </InfoLink>
      </section>
    </>
  );
}

function InfoLink({ href, title, children }: { href: string; title: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-line-strong">
      <h2 className="font-semibold tracking-tight">
        {title} <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">{children}</p>
    </Link>
  );
}
