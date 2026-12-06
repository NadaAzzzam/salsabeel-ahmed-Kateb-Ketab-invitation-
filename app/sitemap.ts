import type { MetadataRoute } from "next";
import { absoluteUrl, shareImage } from "./site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: absoluteUrl("/"),
      lastModified: new Date("2026-12-05"),
      changeFrequency: "weekly",
      priority: 1,
      images: [shareImage.url],
    },
  ];
}
