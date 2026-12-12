import type { Profile } from "@/lib/model/schema";

export const PRESETS: { name: string; profile: Profile }[] = [
  {
    name: "Active Instagram creator",
    profile: { age: 27, gender: "Female", platform: "Instagram", dailyUsageMinutes: 165, postsPerDay: 6, likesPerDay: 90, commentsPerDay: 28, messagesPerDay: 35 },
  },
  {
    name: "Quiet LinkedIn reader",
    profile: { age: 31, gender: "Male", platform: "LinkedIn", dailyUsageMinutes: 50, postsPerDay: 1, likesPerDay: 10, commentsPerDay: 4, messagesPerDay: 12 },
  },
  {
    name: "Heated Twitter debater",
    profile: { age: 29, gender: "Male", platform: "Twitter", dailyUsageMinutes: 90, postsPerDay: 5, likesPerDay: 25, commentsPerDay: 22, messagesPerDay: 30 },
  },
  {
    name: "Casual Facebook scroller",
    profile: { age: 24, gender: "Non-binary", platform: "Facebook", dailyUsageMinutes: 75, postsPerDay: 2, likesPerDay: 20, commentsPerDay: 8, messagesPerDay: 15 },
  },
];
