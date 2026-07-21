import {
  eventPhaseAt,
  findLiveEventBySlug,
  liveEventManifest,
  validateLiveEventManifest,
  type LiveEventDefinition,
} from "@/lib/events";
import { findPack, packCountries } from "@/lib/packs";
import type {
  ActiveLiveEventResponse,
  LiveEventListResponse,
  LiveEventSummary,
} from "@/types/api";

export class EventServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function requireServerNow(now: Date) {
  if (!Number.isFinite(now.getTime())) {
    throw new EventServiceError(500, "EVENT_CALENDAR_UNAVAILABLE", "The Event calendar is unavailable.");
  }
  return now;
}

function requireValidManifest(manifest = liveEventManifest) {
  try {
    return validateLiveEventManifest(manifest);
  } catch {
    throw new EventServiceError(500, "EVENT_CALENDAR_UNAVAILABLE", "The Event calendar is unavailable.");
  }
}

export function publicLiveEventView(event: LiveEventDefinition, now: Date): LiveEventSummary {
  requireValidManifest();
  requireValidManifest([event]);
  requireServerNow(now);
  const pack = findPack(event.packKey);
  if (!pack || pack.contentVersion !== event.packContentVersion) {
    throw new EventServiceError(500, "EVENT_CALENDAR_UNAVAILABLE", "The Event calendar is unavailable.");
  }
  return {
    key: event.key,
    slug: event.slug,
    rulesVersion: event.rulesVersion,
    title: event.title,
    teaser: event.teaser,
    description: event.description,
    phase: eventPhaseAt(event, now),
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    postEventAccess: event.postEventAccess,
    packContentVersion: event.packContentVersion,
    pack: {
      key: pack.key,
      slug: pack.slug,
      title: pack.title,
      shortDescription: pack.shortDescription,
      accent: pack.accent,
      flagCount: pack.flagCodes.length,
      countries: packCountries(pack).map((flag) => flag.country),
      contentVersion: pack.contentVersion,
    },
  };
}

export function getLiveEvents(now = new Date()): LiveEventListResponse {
  requireServerNow(now);
  const events = [...requireValidManifest()]
    .sort((left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt))
    .map((event) => publicLiveEventView(event, now));
  return { serverNow: now.toISOString(), events };
}

export function getActiveLiveEvent(now = new Date()): ActiveLiveEventResponse {
  const response = getLiveEvents(now);
  return {
    serverNow: response.serverNow,
    event: response.events.find((event) => event.phase === "live") ?? null,
    upcoming: response.events.find((event) => event.phase === "upcoming") ?? null,
  };
}

export function getLiveEventBySlug(slug: string, now = new Date()) {
  requireServerNow(now);
  const event = findLiveEventBySlug(slug);
  return event ? publicLiveEventView(event, now) : null;
}

// Readable aliases for server and static-page call sites.
export const getEventList = getLiveEvents;
export const getActiveEvent = getActiveLiveEvent;
