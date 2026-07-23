export interface AdSensePublisherIdentity {
  publisherId: `pub-${string}`;
  accountId: `ca-pub-${string}`;
  adsTxtLine: string;
}

export interface AdSenseRoutePolicy {
  eligible: boolean;
  zone: "country-guide-editorial" | "learning-guide-editorial" | null;
  reason: string;
}

const ADSENSE_PUBLISHER_ID_PATTERN = /^(?:ca-)?pub-(\d{16})$/;
const COUNTRY_GUIDE_PATH_PATTERN = /^\/flags\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LEARNING_GUIDE_PATH_PATTERN = /^\/learn\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function adSensePublisherIdentityFromEnvironment(
  environment: Readonly<Record<string, string | undefined>>,
): AdSensePublisherIdentity | null {
  const configured = environment.VEXLE_ADSENSE_PUBLISHER_ID;
  if (!configured || configured !== configured.trim()) return null;
  const match = ADSENSE_PUBLISHER_ID_PATTERN.exec(configured);
  if (!match) return null;

  const digits = match[1]!;
  if (/^0{16}$/.test(digits)) return null;
  const publisherId = `pub-${digits}` as const;
  return {
    publisherId,
    accountId: `ca-${publisherId}` as const,
    adsTxtLine: `google.com, ${publisherId}, DIRECT, f08c47fec0942fa0`,
  };
}

export function adSenseRoutePolicy(pathname: string): AdSenseRoutePolicy {
  const rawPath = pathname.split(/[?#]/, 1)[0] || "/";
  const normalizedPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;

  if (COUNTRY_GUIDE_PATH_PATTERN.test(normalizedPath)) {
    return {
      eligible: true,
      zone: "country-guide-editorial",
      reason:
        "Only a manually placed slot inside the sourced editorial guide may be considered; the drawing workspace and result controls remain ad-free.",
    };
  }

  if (LEARNING_GUIDE_PATH_PATTERN.test(normalizedPath)) {
    return {
      eligible: true,
      zone: "learning-guide-editorial",
      reason:
        "Only a manually placed slot inside the sourced long-form article may be considered; navigation, practice controls, and private surfaces remain ad-free.",
    };
  }

  return {
    eligible: false,
    zone: null,
    reason:
      "AdSense is denied by default on game, account, private, capability, UGC, navigation, legal, and other non-editorial routes.",
  };
}
