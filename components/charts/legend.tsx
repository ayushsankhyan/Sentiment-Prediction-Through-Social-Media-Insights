import { EMOTION_COLOR, EMOTION_DISPLAY_ORDER } from "@/lib/emotions";

export function EmotionLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-2">
      {EMOTION_DISPLAY_ORDER.map((emotion) => (
        <li key={emotion} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: EMOTION_COLOR[emotion] }} aria-hidden="true" />
          {emotion}
        </li>
      ))}
    </ul>
  );
}
