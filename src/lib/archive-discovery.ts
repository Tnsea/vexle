import type {
  ArchiveDiscoveryRulesVersion,
  ArchiveMonthOption,
  ArchiveStatusFilter,
} from "@/types/api";

export const ARCHIVE_DISCOVERY_RULES_VERSION: ArchiveDiscoveryRulesVersion =
  "archive-discovery-v1";
export const ARCHIVE_EARLIEST_DATE = "2020-01-01";
export const ARCHIVE_DEFAULT_PAGE_SIZE = 30;
export const ARCHIVE_MAX_PAGE_SIZE = 60;

export const ARCHIVE_FEATURED_DATES = [
  {
    featureKey: "first-2026-daily",
    dateKey: "2026-01-01",
    title: "The first 2026 Daily",
    note: "Start at the opening Daily in the current rules era.",
  },
  {
    featureKey: "equinox-checkpoint",
    dateKey: "2026-03-20",
    title: "Equinox checkpoint",
    note: "Return to a balanced point in the year.",
  },
  {
    featureKey: "midyear-replay",
    dateKey: "2026-07-01",
    title: "Midyear replay",
    note: "Use the halfway mark as a memory check.",
  },
] as const;

const DAY_MS = 86_400_000;

function exactDateDay(dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const timestamp = Date.parse(`${dateKey}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return null;
  return new Date(timestamp).toISOString().slice(0, 10) === dateKey
    ? Math.floor(timestamp / DAY_MS)
    : null;
}

export function archiveHistoricalDateRange(latestDate: string) {
  const earliestDay = exactDateDay(ARCHIVE_EARLIEST_DATE);
  const latestDay = exactDateDay(latestDate);
  if (earliestDay === null || latestDay === null || latestDay < earliestDay) return [];
  return Array.from(
    { length: latestDay - earliestDay + 1 },
    (_, index) => new Date((latestDay - index) * DAY_MS).toISOString().slice(0, 10),
  );
}

export function archiveMonthOptions(latestDate: string): ArchiveMonthOption[] {
  const latest = exactDateDay(latestDate);
  if (latest === null) return [];
  const [latestYear, latestMonth] = latestDate.split("-").map(Number);
  const [earliestYear, earliestMonth] = ARCHIVE_EARLIEST_DATE.split("-").map(Number);
  const options: ArchiveMonthOption[] = [];
  let year = latestYear!;
  let month = latestMonth!;
  while (year > earliestYear! || (year === earliestYear && month >= earliestMonth!)) {
    const key = `${year}-${String(month).padStart(2, "0")}`;
    options.push({
      key,
      label: new Date(`${key}-01T00:00:00.000Z`).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    });
    month -= 1;
    if (month === 0) {
      year -= 1;
      month = 12;
    }
  }
  return options;
}

export function normalizeArchiveSearch(value: string | undefined) {
  return (value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("en-US");
}

export function isArchiveStatusFilter(value: string): value is ArchiveStatusFilter {
  return value === "all" || value === "open" || value === "completed" || value === "locked";
}
