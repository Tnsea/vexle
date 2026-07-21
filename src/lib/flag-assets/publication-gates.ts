export type FlagAssetPublicationStatus =
  | "public-source-reviewed"
  | "restricted-pending-authorization";

export type FlagAssetPublicSurface =
  keyof typeof MEXICO_DIGITAL_EMBLEM_PUBLICATION_GATE.publicSurfaces;

export class FlagAssetPublicationGateError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "FlagAssetPublicationGateError";
  }
}

/**
 * Mexico's current official rules require prior SEGOB authorization for a
 * digital reproduction of the national coat of arms. This literal record is
 * deliberately code, not a reminder in prose, so a future catalog edit fails
 * closed until an authorization record replaces the pending state.
 */
export const MEXICO_DIGITAL_EMBLEM_PUBLICATION_GATE = {
  flagCode: "mx",
  status: "restricted-pending-authorization",
  authority: "Secretaría de Gobernación (SEGOB)",
  procedureId: "SEGOB-2019-069-037-A",
  reviewedAt: "2026-07-18",
  law: {
    url: "https://www.diputados.gob.mx/LeyesBiblio/pdf/LEBHN.pdf",
    retrievedAt: "2026-07-18",
    sourceSha256: "sha256:e117a1f2c91d31d7c478c7cf823501fb07f58e52d62ac53fdb43c888d8d4ac78",
  },
  regulation: {
    url: "https://www.diputados.gob.mx/LeyesBiblio/regley/Reg_LEBHN.pdf",
    retrievedAt: "2026-07-18",
    sourceSha256: "sha256:3a86c9bc8afe7162bbcc0c31a28250ca91cfbf2cb6a08deddae0653977ae3d3f",
  },
  publicSurfaces: {
    catalog: false,
    packs: false,
    daily: false,
    archive: false,
    map: false,
    thumbnails: false,
    replay: false,
    sharing: false,
    productionBuild: false,
  },
  unblockRequires: "A recorded SEGOB authorization or reviewed Mexico-specific legal determination.",
} as const;

interface RuntimeFlagAssetPublicationGate {
  readonly status: FlagAssetPublicationStatus;
  readonly authority: string;
  readonly procedureId: string;
  readonly publicSurfaces: Readonly<Record<FlagAssetPublicSurface, boolean>>;
}

const PUBLICATION_GATES: Readonly<
  Partial<Record<string, RuntimeFlagAssetPublicationGate>>
> = {
  mx: MEXICO_DIGITAL_EMBLEM_PUBLICATION_GATE,
};

function publicationGateFor(code: string) {
  const normalizedCode = code.trim().toLowerCase();
  return PUBLICATION_GATES[normalizedCode];
}

export function flagAssetPublicationStatus(code: string): FlagAssetPublicationStatus {
  return publicationGateFor(code)?.status ?? "public-source-reviewed";
}

/**
 * The runtime guard used by every public output surface. Explicit gate records
 * must opt into both a reviewed status and the requested surface; anything
 * else is denied. Flags without a gate keep the existing reviewed behavior.
 */
export function flagCodeMayEnterPublicSurface(
  code: string,
  surface: FlagAssetPublicSurface,
) {
  const gate = publicationGateFor(code);
  if (!gate) return true;
  return (
    gate.status === "public-source-reviewed" &&
    gate.publicSurfaces[surface] === true
  );
}

export function assertFlagCodeMayEnterPublicSurface(
  code: string,
  surface: FlagAssetPublicSurface,
) {
  if (flagCodeMayEnterPublicSurface(code, surface)) return;
  const gate = publicationGateFor(code);
  throw new FlagAssetPublicationGateError(
    `${code} is blocked from public ${surface} surfaces pending ${gate?.authority ?? "reviewed authority"} authorization (${gate?.procedureId ?? "publication review"}).`,
  );
}

export function assertFlagCodeMayEnterPublicCatalog(code: string) {
  assertFlagCodeMayEnterPublicSurface(code, "catalog");
}

export function assertPublicFlagCatalogAuthorization(codes: readonly string[]) {
  for (const code of codes) assertFlagCodeMayEnterPublicCatalog(code);
  return true;
}
