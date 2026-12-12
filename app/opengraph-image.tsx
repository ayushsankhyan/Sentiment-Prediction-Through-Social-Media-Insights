import { ImageResponse } from "next/og";

export const alt = "Social Media Insights: predict the emotion behind a social media profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BARS = [
  { color: "#338ced", height: 150 },
  { color: "#f47230", height: 90 },
  { color: "#00b894", height: 220 },
  { color: "#f2a600", height: 330 },
  { color: "#ee7fac", height: 180 },
  { color: "#0aac23", height: 120 },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b0b0b", color: "#efefef", padding: 72, justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640 }}>
          <div style={{ fontSize: 30, color: "#9c9c9c" }}>Social Media Insights</div>
          <div style={{ fontSize: 68, fontWeight: 600, lineHeight: 1.1, letterSpacing: -2 }}>
            What does a social media habit say about how someone feels?
          </div>
          <div style={{ fontSize: 28, color: "#9c9c9c" }}>Emotion prediction with XGBoost · open JSON API</div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 18 }}>
          {BARS.map((bar) => (
            <div key={bar.color} style={{ width: 44, height: bar.height, background: bar.color, borderRadius: 10 }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
