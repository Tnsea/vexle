export type FlagPattern =
  | { kind: "horizontal"; colors: string[] }
  | { kind: "vertical"; colors: string[] }
  | { kind: "disc"; field: string; dot: string; radius: number; offsetX?: number }
  | { kind: "nordic"; field: string; cross: string }
  | { kind: "czechia" };

export interface FlagCatalogEntry {
  code: string;
  country: string;
  pattern: FlagPattern;
}

export const flagCatalog: FlagCatalogEntry[] = [
  { code: "fr", country: "France", pattern: { kind: "vertical", colors: ["#002395", "#ffffff", "#ed2939"] } },
  { code: "de", country: "Germany", pattern: { kind: "horizontal", colors: ["#000000", "#dd0000", "#ffce00"] } },
  { code: "it", country: "Italy", pattern: { kind: "vertical", colors: ["#009246", "#ffffff", "#ce2b37"] } },
  { code: "be", country: "Belgium", pattern: { kind: "vertical", colors: ["#000000", "#ffe936", "#ef3340"] } },
  { code: "ie", country: "Ireland", pattern: { kind: "vertical", colors: ["#169b62", "#ffffff", "#ff883e"] } },
  { code: "nl", country: "Netherlands", pattern: { kind: "horizontal", colors: ["#ae1c28", "#ffffff", "#21468b"] } },
  { code: "at", country: "Austria", pattern: { kind: "horizontal", colors: ["#ed2939", "#ffffff", "#ed2939"] } },
  { code: "ua", country: "Ukraine", pattern: { kind: "horizontal", colors: ["#0057b7", "#ffd700"] } },
  { code: "pl", country: "Poland", pattern: { kind: "horizontal", colors: ["#ffffff", "#dc143c"] } },
  { code: "jp", country: "Japan", pattern: { kind: "disc", field: "#ffffff", dot: "#bc002d", radius: 0.28 } },
  { code: "bd", country: "Bangladesh", pattern: { kind: "disc", field: "#006a4e", dot: "#f42a41", radius: 0.3, offsetX: -0.07 } },
  { code: "se", country: "Sweden", pattern: { kind: "nordic", field: "#006aa7", cross: "#fecc00" } },
  { code: "fi", country: "Finland", pattern: { kind: "nordic", field: "#ffffff", cross: "#002f6c" } },
  { code: "dk", country: "Denmark", pattern: { kind: "nordic", field: "#c8102e", cross: "#ffffff" } },
  { code: "cz", country: "Czechia", pattern: { kind: "czechia" } },
  { code: "ng", country: "Nigeria", pattern: { kind: "vertical", colors: ["#008751", "#ffffff", "#008751"] } },
];

export function findFlag(code: string) {
  return flagCatalog.find((flag) => flag.code === code);
}

export function utcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function dailyFlagEntry(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const start = Date.UTC(2026, 0, 1);
  const now = Date.UTC(year, month - 1, day);
  const index = Math.floor((now - start) / 86_400_000) % flagCatalog.length;
  return flagCatalog[(index + flagCatalog.length) % flagCatalog.length];
}
