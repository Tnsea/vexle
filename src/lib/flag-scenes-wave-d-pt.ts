import {
  FLAG_PATH_ASSET_MANIFEST_V1,
  registeredFlagPathAssetScene,
} from "@/lib/flag-assets/manifest";
import { PORTUGAL_NATIONAL_EMBLEM_ASSET } from "@/lib/flag-assets/pt-national-emblem-v1";

/** Official Presidency SVG, normalized offline and manifest-gated. */
export const portugalSymbols = registeredFlagPathAssetScene(
  PORTUGAL_NATIONAL_EMBLEM_ASSET,
  FLAG_PATH_ASSET_MANIFEST_V1,
);
