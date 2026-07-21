import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { GROWTH_STARTER_PACK_KEY } from "@/lib/growth-rewards";
import { packCatalog, packCountries, type PackDefinition } from "@/lib/packs";
import type {
  EventPhase,
  LiveEventRulesVersion,
  PackContentVersion,
} from "@/types/api";

export const LIVE_EVENT_RULES_VERSION = "live-event-v1" satisfies LiveEventRulesVersion;
export const EVENT_RUN_GRACE_MS = 30 * 60_000;

export interface LiveEventDefinition {
  readonly key: string;
  readonly slug: string;
  readonly rulesVersion: LiveEventRulesVersion;
  readonly title: string;
  readonly teaser: string;
  readonly description: string;
  readonly packKey: string;
  readonly packContentVersion: PackContentVersion;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly postEventAccess: "growth";
}

export class LiveEventManifestError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "LiveEventManifestError";
  }
}

function frozenEvent(definition: LiveEventDefinition) {
  return Object.freeze({ ...definition });
}

/**
 * Publication calendar v1. The definitions are immutable public content: an
 * Event may be extended with a new definition, but an existing key/slug and
 * its frozen Pack revision must not be rewritten after publication.
 */
export const liveEventManifest: readonly LiveEventDefinition[] = Object.freeze([
  frozenEvent({
    key: "vexle-northern-lines-2026",
    slug: "northern-lines-2026",
    rulesVersion: LIVE_EVENT_RULES_VERSION,
    title: "Vexle Northern Lines",
    teaser: "A finished cross-pattern study from Vexle's first Event calendar.",
    description:
      "Revisit five Nordic cross structures and the ordinary Sticker and Trophy progress earned while this Event was open.",
    packKey: "growth-nordic-crosses",
    packContentVersion: "pack-content-v2",
    startsAt: "2026-07-11T12:00:00.000Z",
    endsAt: "2026-07-13T12:00:00.000Z",
    postEventAccess: "growth",
  }),
  frozenEvent({
    key: "vexle-colour-relay-2026",
    slug: "colour-relay-2026",
    rulesVersion: LIVE_EVENT_RULES_VERSION,
    title: "Vexle Colour Relay",
    teaser: "Ten close tricolours are temporarily open to every player.",
    description:
      "Follow colour order and contrast across the Tricolour Studio Pack during this server-timed Vexle Event.",
    packKey: "growth-tricolour-studio",
    packContentVersion: "pack-content-v2",
    startsAt: "2026-07-18T00:00:00.000Z",
    endsAt: "2026-07-19T00:00:00.000Z",
    postEventAccess: "growth",
  }),
  frozenEvent({
    key: "vexle-horizon-bands-2026",
    slug: "horizon-bands-2026",
    rulesVersion: LIVE_EVENT_RULES_VERSION,
    title: "Vexle Horizon Bands",
    teaser: "A coming study of horizontal rhythm, borders, and close colour families.",
    description:
      "Preview the Bands & Borders collection before its temporary public play window begins on the server clock.",
    packKey: "growth-bands-borders",
    packContentVersion: "pack-content-v2",
    startsAt: "2026-07-22T12:00:00.000Z",
    endsAt: "2026-07-24T12:00:00.000Z",
    postEventAccess: "growth",
  }),
]);

function requireCanonicalTimestamp(value: string, field: string, key: string) {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== value) {
    throw new LiveEventManifestError(`Event ${key} has an invalid ${field} timestamp.`);
  }
  return parsed;
}

function requireBoundedText(value: string, field: string, key: string, maximum: number) {
  if (value.trim() !== value || value.length < 1 || value.length > maximum) {
    throw new LiveEventManifestError(`Event ${key} has invalid ${field} copy.`);
  }
}

/**
 * Validates the whole calendar as one unit. A malformed definition therefore
 * cannot disappear from discovery while accidentally continuing to grant its
 * Pack through a second code path.
 */
export function validateLiveEventManifest(
  manifest: readonly LiveEventDefinition[] = liveEventManifest,
  packs: readonly PackDefinition[] = packCatalog,
) {
  const keys = new Set<string>();
  const slugs = new Set<string>();
  const intervals: Array<{ key: string; startsAt: number; endsAt: number }> = [];

  for (const event of manifest) {
    if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(event.key)) {
      throw new LiveEventManifestError("An Event has an invalid key.");
    }
    if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(event.slug)) {
      throw new LiveEventManifestError(`Event ${event.key} has an invalid slug.`);
    }
    if (keys.has(event.key)) {
      throw new LiveEventManifestError(`Event key ${event.key} is duplicated.`);
    }
    if (slugs.has(event.slug)) {
      throw new LiveEventManifestError(`Event slug ${event.slug} is duplicated.`);
    }
    keys.add(event.key);
    slugs.add(event.slug);

    if (event.rulesVersion !== LIVE_EVENT_RULES_VERSION) {
      throw new LiveEventManifestError(`Event ${event.key} has an unsupported rules version.`);
    }
    if (event.postEventAccess !== "growth") {
      throw new LiveEventManifestError(`Event ${event.key} has an unsupported post-Event access rule.`);
    }
    requireBoundedText(event.title, "title", event.key, 100);
    requireBoundedText(event.teaser, "teaser", event.key, 180);
    requireBoundedText(event.description, "description", event.key, 600);

    const startsAt = requireCanonicalTimestamp(event.startsAt, "startsAt", event.key);
    const endsAt = requireCanonicalTimestamp(event.endsAt, "endsAt", event.key);
    if (startsAt >= endsAt) {
      throw new LiveEventManifestError(`Event ${event.key} must end after it starts.`);
    }
    intervals.push({ key: event.key, startsAt, endsAt });

    const pack = packs.find((candidate) => candidate.key === event.packKey);
    if (!pack) {
      throw new LiveEventManifestError(`Event ${event.key} references an unknown Pack.`);
    }
    if (pack.accessType !== "growth" || pack.key === GROWTH_STARTER_PACK_KEY) {
      throw new LiveEventManifestError(
        `Event ${event.key} must reference a non-starter Growth Pack.`,
      );
    }
    if (pack.contentVersion !== event.packContentVersion) {
      throw new LiveEventManifestError(`Event ${event.key} references a changed Pack revision.`);
    }
    const flags = packCountries(pack);
    if (flags.some((flag) => !flagCodeMayEnterPublicSurface(flag.code, "packs"))) {
      throw new LiveEventManifestError(
        `Event ${event.key} references a flag that is not approved for public Pack surfaces.`,
      );
    }
    try {
      flags.forEach((flag) => currentFlagModelProvenance(flag.code));
    } catch {
      throw new LiveEventManifestError(
        `Event ${event.key} references a flag model that is not publication-ready.`,
      );
    }
  }

  intervals.sort((left, right) => left.startsAt - right.startsAt || left.key.localeCompare(right.key));
  for (let index = 1; index < intervals.length; index += 1) {
    const previous = intervals[index - 1]!;
    const current = intervals[index]!;
    if (current.startsAt < previous.endsAt) {
      throw new LiveEventManifestError(
        `Events ${previous.key} and ${current.key} have overlapping live windows.`,
      );
    }
  }

  return manifest;
}

function validNowMs(now: Date) {
  const value = now.getTime();
  if (!Number.isFinite(value)) throw new TypeError("A valid server time is required.");
  return value;
}

export function eventPhaseAt(event: LiveEventDefinition, now: Date): EventPhase {
  const nowMs = validNowMs(now);
  if (nowMs < Date.parse(event.startsAt)) return "upcoming";
  if (nowMs < Date.parse(event.endsAt)) return "live";
  return "ended";
}

export function findLiveEventBySlug(slug: string) {
  return validateLiveEventManifest().find((event) => event.slug === slug) ?? null;
}

export function liveEventsForPack(packKey: string) {
  return validateLiveEventManifest()
    .filter((event) => event.packKey === packKey)
    .sort((left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt));
}

/** Returns the live Event, otherwise the nearest future Event, otherwise the latest past Event. */
export function findLiveEventForPack(packKey: string, now: Date) {
  const nowMs = validNowMs(now);
  const events = liveEventsForPack(packKey);
  return events.find(
    (event) => Date.parse(event.startsAt) <= nowMs && nowMs < Date.parse(event.endsAt),
  ) ?? events.find((event) => Date.parse(event.startsAt) > nowMs) ?? events.at(-1) ?? null;
}

export function findLiveEventForRun(packKey: string, runCreatedAtMs: number) {
  if (!Number.isSafeInteger(runCreatedAtMs) || runCreatedAtMs < 0) return null;
  return liveEventsForPack(packKey).find(
    (event) =>
      Date.parse(event.startsAt) <= runCreatedAtMs &&
      runCreatedAtMs < Date.parse(event.endsAt),
  ) ?? null;
}

export function eventMatchesQuery(event: LiveEventDefinition, query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return true;
  return [event.title, event.teaser, event.description]
    .join(" ")
    .toLocaleLowerCase()
    .includes(normalized);
}

// Validate checked-in public content eagerly as well as at every service boundary.
validateLiveEventManifest();
