// The 1200x630 social card shared by opengraph-image and twitter-image.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { tagline } from "./site";

export const ogSize = { width: 1200, height: 630 };

const texture = await readFile(join(process.cwd(), "assets/og-texture.jpg"));
const textureSrc = `data:image/jpeg;base64,${texture.toString("base64")}`;

export function renderOgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "sans-serif", color: "#0a0a0a" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={textureSrc} width={1200} height={630} alt="" style={{ position: "absolute", inset: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", width: "100%", height: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", fontSize: 54, fontWeight: 700, letterSpacing: -2 }}>Clue</div>
            <div style={{ display: "flex", fontSize: 24, padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,0.75)" }}>Testnet preview</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 92, fontWeight: 700, letterSpacing: -4, lineHeight: 1.02 }}>Own it together.</div>
            <div style={{ display: "flex", fontSize: 92, fontWeight: 700, letterSpacing: -4, lineHeight: 1.02 }}>Get paid together.</div>
            <div style={{ display: "flex", fontSize: 30, marginTop: 28, color: "rgba(10,10,10,0.65)" }}>Every owner gets their share the moment the money comes in.</div>
          </div>
        </div>
      </div>
    ),
    ogSize,
  );
}

export const ogAlt = `Clue. ${tagline}`;
