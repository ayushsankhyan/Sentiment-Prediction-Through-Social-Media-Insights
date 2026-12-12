import type { Emotion } from "@/lib/model/schema";

/**
 * Display order for charts. It follows the colour slots, whose ordering is
 * what keeps neighbouring segments distinguishable for colour-blind readers.
 */
export const EMOTION_DISPLAY_ORDER: Emotion[] = ["Sadness", "Anger", "Neutral", "Happiness", "Anxiety", "Boredom"];

export const EMOTION_COLOR: Record<Emotion, string> = {
  Sadness: "var(--emotion-sadness)",
  Anger: "var(--emotion-anger)",
  Neutral: "var(--emotion-neutral)",
  Happiness: "var(--emotion-happiness)",
  Anxiety: "var(--emotion-anxiety)",
  Boredom: "var(--emotion-boredom)",
};

export const EMOTION_BLURB: Record<Emotion, string> = {
  Happiness: "Activity like this most often goes with a happy, upbeat mood.",
  Neutral: "Activity like this most often goes with an even, neutral mood.",
  Anxiety: "Activity like this most often goes with feeling anxious.",
  Sadness: "Activity like this most often goes with feeling low.",
  Boredom: "Activity like this most often goes with boredom.",
  Anger: "Activity like this most often goes with frustration or anger.",
};

export const percent = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`;
