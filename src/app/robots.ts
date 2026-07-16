import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: "https://www.vexle.pro/sitemap.xml",
    host: "https://www.vexle.pro",
  };
}
