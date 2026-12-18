// Media for the landing page, hosted on Vercel Blob. Override the base with NEXT_PUBLIC_MEDIA_BASE.
const base = (process.env.NEXT_PUBLIC_MEDIA_BASE ?? "https://j7w3xc8mj02myg5t.public.blob.vercel-storage.com").replace(/\/$/, "");

export const media = {
  /** Soft grainy colour gradient (3200x1800): hero and closing band background. */
  textureWebp: `${base}/media/texture.webp`,
  textureJpg: `${base}/media/texture.jpg`,
  /** Property loop, no audio. 1440p for large screens, 1080p otherwise. */
  video1440: `${base}/media/property-1440.mp4`,
  video1080: `${base}/media/property-1080.mp4`,
  videoPoster: `${base}/media/property-poster.jpg`,
} as const;
