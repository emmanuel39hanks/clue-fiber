import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const updated = "2026-12-18";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, lastModified: updated, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/app`, lastModified: updated, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/app/b/demo`, lastModified: updated, changeFrequency: "daily", priority: 0.6 },
  ];
}
