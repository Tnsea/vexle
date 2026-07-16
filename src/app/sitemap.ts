import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-07-16T00:00:00+08:00");
  return [
    { url: "https://www.vexle.pro/", lastModified, changeFrequency: "daily", priority: 1 },
    { url: "https://www.vexle.pro/about/", lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: "https://www.vexle.pro/privacy/", lastModified, changeFrequency: "yearly", priority: 0.4 },
    { url: "https://www.vexle.pro/terms/", lastModified, changeFrequency: "yearly", priority: 0.4 },
  ];
}
