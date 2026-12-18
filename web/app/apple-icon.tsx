import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The Clue mark for iOS home screens: a white C on the brand gradient. iOS rounds the corners itself. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #6E98FB, #9B8CFF)" }}>
        <svg width="112" height="112" viewBox="0 0 64 64">
          <path d="M42 22.4A14.5 14.5 0 1 0 42 41.6" fill="none" stroke="#ffffff" strokeWidth="7.5" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size,
  );
}
