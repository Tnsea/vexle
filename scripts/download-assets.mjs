import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const root = "/Users/beihai/Documents/vexle";

const assets = [
  ["https://www.vexle.pro/", "docs/research/vexle.pro/original-home.html"],
  ["https://www.vexle.pro/about/", "docs/research/vexle.pro/original-about.html"],
  ["https://www.vexle.pro/privacy/", "docs/research/vexle.pro/original-privacy.html"],
  ["https://www.vexle.pro/terms/", "docs/research/vexle.pro/original-terms.html"],
  ["https://www.vexle.pro/styles.css", "docs/research/vexle.pro/original-styles.css"],
  ["https://www.vexle.pro/app.js", "docs/research/vexle.pro/original-app.js"],
  ["https://www.vexle.pro/data/game-data.json", "public/data/game-data.json"],
  ["https://www.vexle.pro/icon.png", "public/seo/icon.png"],
  ["https://www.vexle.pro/og-image.svg", "public/seo/og-image.svg"],
  ["https://www.vexle.pro/site.webmanifest", "public/seo/site.webmanifest"],
  ["https://www.vexle.pro/robots.txt", "docs/research/vexle.pro/robots.txt"],
  ["https://www.vexle.pro/sitemap.xml", "docs/research/vexle.pro/sitemap.xml"],
  ["https://saasdance.com/badge/badge_dark.png", "public/assets/badges/saasdance.png"],
  ["https://findly.tools/badges/findly-tools-badge-dark.svg", "public/assets/badges/findly.svg"],
  ["https://deeplaunch.io/badge/badge_dark.svg", "public/assets/badges/deeplaunch.svg"],
  ["https://goodaitools.com/assets/images/badge-dark.png", "public/assets/badges/good-ai-tools.png"],
  ["https://neeed.directory/badges/neeed-badge-light.svg", "public/assets/badges/neeed.svg"],
  ["https://www.puthusu.com/products/vexle/badge", "public/assets/badges/puthusu.svg"],
  ["https://launchbuff.com/badge-featured-dark.svg", "public/assets/badges/launchbuff.svg"],
  ["https://dailypings.com/badge.svg", "public/assets/badges/dailypings.svg"],
];

const manifest = [];

async function download([url, relativePath]) {
  const target = join(root, relativePath);
  await mkdir(dirname(target), { recursive: true });

  let response;
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      response = await fetch(url, {
        headers: { "user-agent": "Mozilla/5.0 VexleClone/1.0" },
        redirect: "follow",
      });
      if (response.ok) break;
      lastError = new Error(`${response.status} ${response.statusText}`);
    } catch (error) {
      lastError = error;
    }
  }

  if (!response?.ok) {
    manifest.push({ url, relativePath, ok: false, error: String(lastError) });
    return;
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(target, bytes);
  manifest.push({
    url,
    relativePath,
    ok: true,
    bytes: bytes.length,
    contentType: response.headers.get("content-type"),
  });
}

for (let index = 0; index < assets.length; index += 4) {
  await Promise.all(assets.slice(index, index + 4).map(download));
}

await writeFile(
  join(root, "docs/research/vexle.pro/download-manifest.json"),
  JSON.stringify(manifest, null, 2),
);

const succeeded = manifest.filter((entry) => entry.ok).length;
const failed = manifest.length - succeeded;
console.log(`Downloaded ${succeeded}/${manifest.length} assets (${failed} failed).`);
if (failed) {
  console.log(manifest.filter((entry) => !entry.ok));
}
