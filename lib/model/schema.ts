import { z } from "zod";

export const EMOTIONS = ["Anger", "Anxiety", "Boredom", "Happiness", "Neutral", "Sadness"] as const;
export type Emotion = (typeof EMOTIONS)[number];

export const GENDERS = ["Female", "Male", "Non-binary"] as const;
export type Gender = (typeof GENDERS)[number];

export const PLATFORMS = [
  "Facebook",
  "Instagram",
  "LinkedIn",
  "Snapchat",
  "Telegram",
  "Twitter",
  "WhatsApp",
] as const;
export type Platform = (typeof PLATFORMS)[number];

export const NUMERIC_FIELDS = [
  "age",
  "dailyUsageMinutes",
  "postsPerDay",
  "likesPerDay",
  "commentsPerDay",
  "messagesPerDay",
] as const;
export type NumericField = (typeof NUMERIC_FIELDS)[number];

export interface FieldSpec {
  label: string;
  unit: string;
  /** Hard limits the API accepts. Values outside the training range are allowed but flagged. */
  min: number;
  max: number;
  step: number;
}

export const FIELD_SPECS: Record<NumericField, FieldSpec> = {
  age: { label: "Age", unit: "years", min: 13, max: 100, step: 1 },
  dailyUsageMinutes: { label: "Daily usage", unit: "min per day", min: 0, max: 1440, step: 5 },
  postsPerDay: { label: "Posts", unit: "per day", min: 0, max: 200, step: 1 },
  likesPerDay: { label: "Likes received", unit: "per day", min: 0, max: 100000, step: 1 },
  commentsPerDay: { label: "Comments received", unit: "per day", min: 0, max: 100000, step: 1 },
  messagesPerDay: { label: "Messages sent", unit: "per day", min: 0, max: 10000, step: 1 },
};

export const CATEGORICAL_LABELS = { gender: "Gender", platform: "Platform" } as const;

const normalise = (value: string) => value.toLowerCase().replace(/[^a-z]/g, "");

const GENDER_ALIASES: Record<string, Gender> = {
  female: "Female",
  woman: "Female",
  f: "Female",
  male: "Male",
  man: "Male",
  m: "Male",
  nonbinary: "Non-binary",
  nb: "Non-binary",
};

const PLATFORM_ALIASES: Record<string, Platform> = {
  ...Object.fromEntries(PLATFORMS.map((p) => [normalise(p), p])),
  x: "Twitter",
  twitterx: "Twitter",
  xtwitter: "Twitter",
  fb: "Facebook",
  ig: "Instagram",
  insta: "Instagram",
};

function aliased<T extends string>(values: readonly T[], aliases: Record<string, T>, name: string) {
  return z
    .string({ error: `${name} must be one of: ${values.join(", ")}` })
    .transform((raw, ctx) => {
      const match = aliases[normalise(raw)];
      if (!match) {
        ctx.addIssue({ code: "custom", message: `${name} must be one of: ${values.join(", ")}` });
        return z.NEVER;
      }
      return match;
    });
}

function numeric(field: NumericField) {
  const { label, min, max } = FIELD_SPECS[field];
  return z
    .number({ error: `${label} must be a number` })
    .refine(Number.isFinite, `${label} must be a finite number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);
}

export const profileSchema = z.strictObject({
  age: numeric("age"),
  gender: aliased(GENDERS, GENDER_ALIASES, "gender"),
  platform: aliased(PLATFORMS, PLATFORM_ALIASES, "platform"),
  dailyUsageMinutes: numeric("dailyUsageMinutes"),
  postsPerDay: numeric("postsPerDay"),
  likesPerDay: numeric("likesPerDay"),
  commentsPerDay: numeric("commentsPerDay"),
  messagesPerDay: numeric("messagesPerDay"),
});

export type Profile = z.infer<typeof profileSchema>;

export const MAX_BATCH_SIZE = 100;

export const batchSchema = z.strictObject({
  instances: z
    .array(profileSchema, { error: "instances must be an array of profiles" })
    .min(1, "instances must contain at least one profile")
    .max(MAX_BATCH_SIZE, `instances may contain at most ${MAX_BATCH_SIZE} profiles`),
});

export const DEFAULT_PROFILE: Profile = {
  age: 27,
  gender: "Female",
  platform: "Instagram",
  dailyUsageMinutes: 120,
  postsPerDay: 4,
  likesPerDay: 60,
  commentsPerDay: 20,
  messagesPerDay: 25,
};
