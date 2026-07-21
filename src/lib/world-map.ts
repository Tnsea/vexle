import world from "@svg-maps/world";

import { findFlag } from "@/lib/flag-catalog";

export const MAP_SCORE_THRESHOLD = 85;
export const MAP_GEOGRAPHY_VERSION = "svg-maps-world-v2-editorial-247" as const;

const EXCLUDED_LOCATION_IDS = new Set(["bv", "hm", "go", "ju"]);
const US_MINOR_ISLAND_PREFIX = "um-";

export interface WorldMapShape {
  locationId: string;
  entityCode: string;
  name: string;
  path: string;
}

export interface WorldMapEntity {
  code: string;
  name: string;
  playable: boolean;
  locationIds: string[];
}

export const worldMapShapes: readonly WorldMapShape[] = world.locations.flatMap((location) => {
  if (EXCLUDED_LOCATION_IDS.has(location.id)) return [];
  const isUsMinorIsland = location.id.startsWith(US_MINOR_ISLAND_PREFIX);
  return [{
    locationId: location.id,
    entityCode: isUsMinorIsland ? "um" : location.id,
    name: isUsMinorIsland ? "United States Minor Outlying Islands" : location.name,
    path: location.path,
  }];
});

export const worldMapEntities: readonly WorldMapEntity[] = [...worldMapShapes.reduce(
  (entities, shape) => {
    const current = entities.get(shape.entityCode);
    if (current) current.locationIds.push(shape.locationId);
    else {
      entities.set(shape.entityCode, {
        code: shape.entityCode,
        name: shape.name,
        playable: Boolean(findFlag(shape.entityCode)),
        locationIds: [shape.locationId],
      });
    }
    return entities;
  },
  new Map<string, WorldMapEntity>(),
).values()].sort((left, right) => left.name.localeCompare(right.name));

export const WORLD_MAP_ENTITY_COUNT = worldMapEntities.length;
export const WORLD_MAP_PLAYABLE_COUNT = worldMapEntities.filter((entity) => entity.playable).length;

if (WORLD_MAP_ENTITY_COUNT !== 247) {
  throw new Error(`World Map editorial set must contain 247 entities, received ${WORLD_MAP_ENTITY_COUNT}.`);
}
