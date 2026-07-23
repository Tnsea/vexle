import { adSensePublisherIdentityFromEnvironment } from "@/lib/adsense";

export const dynamic = "force-dynamic";

export function GET() {
  const identity = adSensePublisherIdentityFromEnvironment(process.env);
  if (!identity) {
    return new Response("Not configured.\n", {
      status: 404,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex",
      },
    });
  }

  return new Response(`${identity.adsTxtLine}\n`, {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=300",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
