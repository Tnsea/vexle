export const CHANGELOG_CATEGORY_LABELS = {
  feature: "New",
  rule: "Rule",
  fix: "Fixed",
} as const;

export type ChangelogCategory = keyof typeof CHANGELOG_CATEGORY_LABELS;

export interface ChangelogChange {
  category: ChangelogCategory;
  title: string;
  detail: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  changes: readonly ChangelogChange[];
}

const publicChangelog = [
  {
    version: "v0.9.0",
    date: "2026-07-19",
    title: "Results that are easier to read and revisit",
    summary:
      "Grades now stay attached to the result that earned them, while Practice history makes earlier attempts useful again.",
    changes: [
      {
        category: "feature",
        title: "Saved Grade presentation",
        detail:
          "Fresh results reveal the score and flagpole once. Restored results remain still and show the Grade saved with that attempt.",
      },
      {
        category: "feature",
        title: "Practice attempt history",
        detail:
          "Filter and review earlier Practice attempts, reopen a comparison, or practise the same flag again without changing the saved score.",
      },
      {
        category: "rule",
        title: "Grade provenance",
        detail:
          "A result keeps the Grade table version used when it was submitted. Future Grade rule changes do not silently rewrite history.",
      },
      {
        category: "fix",
        title: "Result layout",
        detail:
          "The score and flagpole no longer overlap in the desktop result card, and reduced-motion preferences remain respected.",
      },
    ],
  },
  {
    version: "v0.8.0",
    date: "2026-07-19",
    title: "Private play with people you know",
    summary:
      "Challenges, rematches, friends, private Leagues, Party modes, profiles, safety controls, and a bounded Activity inbox now share one privacy model.",
    changes: [
      {
        category: "feature",
        title: "Challenges and rematches",
        detail:
          "Invite one person to draw the same frozen flag, compare only after both finish, and continue through a private rematch chain.",
      },
      {
        category: "feature",
        title: "Party modes",
        detail:
          "Private rooms support Draw Battle, timed Recall, Spy rounds, reconnectable play, and consent-based recap links.",
      },
      {
        category: "rule",
        title: "Private by default",
        detail:
          "Invites and recaps use revocable capabilities. Private artwork, account identifiers, and entitlement data are excluded from public projections.",
      },
      {
        category: "fix",
        title: "Social safety boundaries",
        detail:
          "Known Friend and League relationships now support report and block controls without turning private play into public discovery.",
      },
    ],
  },
  {
    version: "v0.7.0",
    date: "2026-07-18",
    title: "More ways to keep playing",
    summary:
      "Events, Daily Bounties, Growth Packs, Archive access, Gallery controls, collections, and the World Map now form a single non-commercial progress loop.",
    changes: [
      {
        category: "feature",
        title: "Events, Bounties, and Growth",
        detail:
          "Valid play can advance Daily targets and improve the chance of earning play access, with a visible pity rule and no purchase path.",
      },
      {
        category: "feature",
        title: "Private collection tools",
        detail:
          "Gallery visibility, ZIP export, Sticker sharing, Pack Trophies, and map progress remain under the player’s control.",
      },
      {
        category: "rule",
        title: "Sharing earns nothing",
        detail:
          "Opening, copying, downloading, or publishing a share never counts as valid play and never changes unlock probability or entitlements.",
      },
    ],
  },
  {
    version: "v0.6.0",
    date: "2026-07-18",
    title: "Recall and Build become complete game families",
    summary:
      "Flash Recall and Classic Build now have independent scoring, history, Stats, rankings, sharing, and weekly training goals.",
    changes: [
      {
        category: "feature",
        title: "Flash Recall",
        detail:
          "Study three short flashes, choose structure and region colors, then review a private 0–450 result and Recall Rank.",
      },
      {
        category: "feature",
        title: "Classic Build",
        detail:
          "Use six feedback rounds to reconstruct a flag from shared templates, with Daily, Practice, and Pack histories kept separate.",
      },
      {
        category: "rule",
        title: "Separate score scales",
        detail:
          "Draw, Recall, and Build keep independent score meanings. Their Stats and shares never mix incompatible scales.",
      },
    ],
  },
  {
    version: "v0.5.0",
    date: "2026-07-17",
    title: "A clearer drawing and scoring foundation",
    summary:
      "The canvas toolset, structured flag models, comparison view, score breakdown, percentile, Replay, Stats, and sharing now use versioned rules.",
    changes: [
      {
        category: "feature",
        title: "Complete drawing toolkit",
        detail:
          "Brush, Fill, Eraser, Rectangle, Circle, Line, Star, Undo, Redo, and Clear share one bounded editing history.",
      },
      {
        category: "feature",
        title: "Private comparison and Replay",
        detail:
          "Review the saved drawing beside its reference, inspect score components, and create local share or Replay files.",
      },
      {
        category: "rule",
        title: "Versioned scoring",
        detail:
          "Scores identify the scoring and flag-model versions that produced them instead of being silently recalculated later.",
      },
    ],
  },
] as const satisfies readonly ChangelogEntry[];

function boundedText(value: string, label: string, maximum: number) {
  if (!value.trim() || value !== value.trim() || value.length > maximum) {
    throw new TypeError(`${label} must be trimmed and contain 1–${maximum} characters.`);
  }
}

function validIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function validateChangelog(entries: readonly ChangelogEntry[]) {
  if (entries.length === 0) throw new TypeError("The Changelog must contain at least one release.");
  const versions = new Set<string>();
  let previousDate = "9999-12-31";

  entries.forEach((entry, entryIndex) => {
    if (!/^v\d+\.\d+\.\d+$/.test(entry.version) || versions.has(entry.version)) {
      throw new TypeError(`Changelog entry ${entryIndex} has an invalid or duplicate version.`);
    }
    versions.add(entry.version);
    if (!validIsoDate(entry.date) || entry.date > previousDate) {
      throw new TypeError(`Changelog entry ${entry.version} has an invalid or unsorted date.`);
    }
    previousDate = entry.date;
    boundedText(entry.title, `${entry.version}.title`, 100);
    boundedText(entry.summary, `${entry.version}.summary`, 240);
    if (entry.changes.length === 0) {
      throw new TypeError(`Changelog entry ${entry.version} must contain at least one change.`);
    }
    entry.changes.forEach((change, changeIndex) => {
      if (!(change.category in CHANGELOG_CATEGORY_LABELS)) {
        throw new TypeError(`${entry.version}.changes[${changeIndex}] has an invalid category.`);
      }
      boundedText(change.title, `${entry.version}.changes[${changeIndex}].title`, 100);
      boundedText(change.detail, `${entry.version}.changes[${changeIndex}].detail`, 360);
    });
  });

  return entries;
}

export const changelogEntries = validateChangelog(publicChangelog);
export const latestChangelogEntry = changelogEntries[0]!;

export const LAST_READ_CHANGELOG_STORAGE_KEY = "vexle:last-read-changelog";

export function shouldShowUpdateNotice(storedVersion: string | null, currentVersion: string) {
  return storedVersion !== currentVersion;
}

const communityDefinitions = [
  ["Discord", "VEXLE_COMMUNITY_DISCORD_URL"],
  ["YouTube", "VEXLE_COMMUNITY_YOUTUBE_URL"],
  ["TikTok", "VEXLE_COMMUNITY_TIKTOK_URL"],
  ["Instagram", "VEXLE_COMMUNITY_INSTAGRAM_URL"],
  ["X", "VEXLE_COMMUNITY_X_URL"],
] as const;

export interface CommunityLink {
  label: (typeof communityDefinitions)[number][0];
  href: string;
}

function verifiedHttpsUrl(value: string | undefined) {
  if (!value || value !== value.trim() || value.length > 500) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function communityLinksFromEnvironment(
  environment: Readonly<Record<string, string | undefined>>,
): readonly CommunityLink[] {
  return communityDefinitions.flatMap(([label, key]) => {
    const href = verifiedHttpsUrl(environment[key]);
    return href ? [{ label, href }] : [];
  });
}

export function supportEmailFromEnvironment(
  environment: Readonly<Record<string, string | undefined>>,
) {
  const value = environment.VEXLE_SUPPORT_EMAIL;
  if (!value || value !== value.trim() || value.length > 254) return null;
  return /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i.test(value)
    ? value
    : null;
}

export function currentCommunityLinks() {
  return communityLinksFromEnvironment(process.env);
}

export function currentSupportEmail() {
  return supportEmailFromEnvironment(process.env);
}
