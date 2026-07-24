import {
  getFlagTemplate,
  templateRegionIndexAt,
  type FlagTemplateId,
} from "@/lib/flag-templates";
import {
  compileFixedSymbols,
  fixedEllipse,
  fixedGroup,
  fixedPolygon,
  fixedPolyline,
  fixedRect,
  fixedRepeat,
  fixedStar,
  fixedSymbolColorAt,
  validateFixedSymbols,
  type FlagSceneNode,
} from "@/lib/flag-symbols";
import { assertPublicFlagCatalogAuthorization } from "@/lib/flag-assets/publication-gates";
import {
  algeriaSymbols,
  chinaSymbols,
  moroccoSymbols,
  pakistanSymbols,
  turkiyeSymbols,
  unitedStatesSymbols,
} from "@/lib/flag-scenes-wave-b";
import {
  southAfricaSymbols,
  southKoreaSymbols,
} from "@/lib/flag-scenes-wave-c";
import { croatiaSymbols } from "@/lib/flag-scenes-wave-d-hr";
import {
  NEPAL_CRIMSON,
  nepalSymbols,
  nepalValidMask,
} from "@/lib/flag-scenes-wave-d-np";
import { portugalSymbols } from "@/lib/flag-scenes-wave-d-pt";
import {
  cubaSymbols,
  drCongoSymbols,
  hondurasSymbols,
  maldivesSymbols,
  seychellesSymbols,
  somaliaSymbols,
  surinameSymbols,
  timorLesteSymbols,
  togoSymbols,
  vietnamSymbols,
} from "@/lib/flag-scenes-wave-e";
import {
  azerbaijanSymbols,
  bosniaAndHerzegovinaSymbols,
  georgiaSymbols,
  guyanaSymbols,
  liberiaSymbols,
  liechtensteinSymbols,
  nauruSymbols,
  qatarSymbols,
  saintLuciaSymbols,
  samoaSymbols,
} from "@/lib/flag-scenes-wave-f";
import {
  bahrainSymbols,
  burundiSymbols,
  centralAfricanRepublicSymbols,
  djiboutiSymbols,
  guineaBissauSymbols,
  malawiSymbols,
  namibiaSymbols,
  northMacedoniaSymbols,
  rwandaSymbols,
  saoTomeAndPrincipeSymbols,
} from "@/lib/flag-scenes-wave-g";
import { withFlagValidMask } from "@/lib/flag-valid-mask";
import type { FlagModelDetail } from "@/types/game";
import { FLAG_MODEL_V3_MANIFEST } from "@/lib/flag-model-manifest";

interface FlagPatternModifiers {
  fixedSymbols?: readonly FlagSceneNode[];
  flipX?: boolean;
  regionWeights?: readonly number[];
}

type FlagPatternBase =
  | { kind: "horizontal"; colors: string[] }
  | { kind: "vertical"; colors: string[] }
  | { kind: "disc"; field: string; dot: string; radius: number; offsetX?: number }
  | { kind: "nordic"; field: string; cross: string }
  | { kind: "czechia" }
  | { kind: "template"; templateId: FlagTemplateId; colors: string[] };

export type FlagPattern = FlagPatternBase & FlagPatternModifiers;

export interface FlagCatalogEntry {
  code: string;
  country: string;
  pattern: FlagPattern;
  modelDetail?: FlagModelDetail;
}

export function flagCountrySlug(country: string) {
  const slug = country
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug) throw new TypeError(`Country name ${country} cannot produce a URL slug.`);
  return slug;
}

const unitedKingdomSymbols = [
  fixedRect(128, 0, 44, 180, "#ffffff", "geometry", {
    colorRef: "region-3",
    scoringRole: "structural",
    scoringGroup: "uk-cardinal-cross",
  }),
  fixedRect(0, 66, 300, 48, "#ffffff", "geometry", {
    colorRef: "region-3",
    scoringRole: "structural",
    scoringGroup: "uk-cardinal-cross",
  }),
  fixedRect(138, 0, 24, 180, "#c8102e", "geometry", {
    colorRef: "region-4",
    scoringRole: "structural",
    scoringGroup: "uk-cardinal-cross",
  }),
  fixedRect(0, 76, 300, 28, "#c8102e", "geometry", {
    colorRef: "region-4",
    scoringRole: "structural",
    scoringGroup: "uk-cardinal-cross",
  }),
] as const;

const kuwaitSymbols = [
  fixedPolygon([[0, 0], [78, 0], [78, 60]], "#007a3d", "geometry", {
    colorRef: "region-2",
    scoringRole: "structural",
    scoringGroup: "kw-hoist-geometry",
  }),
  fixedPolygon([[0, 180], [78, 180], [78, 120]], "#ce1126", "geometry", {
    colorRef: "region-4",
    scoringRole: "structural",
    scoringGroup: "kw-hoist-geometry",
  }),
] as const;

const papuaNewGuineaSymbols = [
  fixedPolygon([[170, 74], [201, 47], [239, 34], [218, 58], [247, 72], [211, 66], [185, 91]], "#fcd116", "emblem", {
    scoringRole: "key-emblem",
    scoringGroup: "pg-bird-of-paradise",
  }),
  fixedPolygon([[201, 54], [173, 37], [192, 65]], "#fcd116", "emblem", {
    scoringRole: "key-emblem",
    scoringGroup: "pg-bird-of-paradise",
  }),
  fixedPolygon([[185, 76], [151, 101], [179, 67]], "#fcd116", "emblem", {
    scoringRole: "key-emblem",
    scoringGroup: "pg-bird-of-paradise",
  }),
  fixedPolygon([[190, 81], [166, 112], [185, 73]], "#fcd116", "emblem", {
    scoringRole: "key-emblem",
    scoringGroup: "pg-bird-of-paradise",
  }),
  fixedStar(56, 116, 10, "#ffffff", { scoringRole: "decorative", scoringGroup: "pg-southern-cross" }),
  fixedStar(84, 91, 7, "#ffffff", { scoringRole: "decorative", scoringGroup: "pg-southern-cross" }),
  fixedStar(86, 142, 7, "#ffffff", { scoringRole: "decorative", scoringGroup: "pg-southern-cross" }),
  fixedStar(116, 119, 8, "#ffffff", { scoringRole: "decorative", scoringGroup: "pg-southern-cross" }),
  fixedStar(82, 117, 5, "#ffffff", { scoringRole: "decorative", scoringGroup: "pg-southern-cross" }),
] as const;

const brazilSymbols = [
  fixedPolyline([[116, 100], [145, 82], [184, 84]], 9, "#ffffff", "emblem", {
    scoringRole: "key-emblem",
    scoringGroup: "br-motto-band",
  }),
  fixedStar(135, 72, 3.8, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(151, 69, 3.2, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(168, 73, 3.6, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(126, 87, 3, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(145, 91, 3.4, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(163, 94, 3, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(178, 91, 3.3, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(134, 106, 3.2, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(153, 110, 3.7, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
  fixedStar(171, 106, 3, "#ffffff", { scoringRole: "decorative", scoringGroup: "br-stars" }),
] as const;

const canadaSymbols = [
  fixedPolygon([
    [150, 45],
    [143, 61],
    [132, 56],
    [137, 72],
    [120, 68],
    [130, 82],
    [116, 88],
    [140, 92],
    [136, 111],
    [147, 105],
    [147, 125],
    [153, 125],
    [153, 105],
    [164, 111],
    [160, 92],
    [184, 88],
    [170, 82],
    [180, 68],
    [163, 72],
    [168, 56],
    [157, 61],
  ], "#d80621", "emblem", {
    colorRef: "region-1",
    scoringRole: "key-emblem",
    scoringGroup: "ca-maple-leaf",
  }),
] as const;

const INDIA_BLUE = "#000080";
const indiaSymbols = [
  fixedGroup([
    fixedEllipse(150, 90, 20, 20, INDIA_BLUE, "emblem", { scoringRole: "key-emblem" }),
    fixedEllipse(150, 90, 16, 16, "#ffffff", "emblem", { scoringRole: "key-emblem" }),
    fixedRepeat(
      fixedPolyline([[135, 90], [165, 90]], 1.25, INDIA_BLUE, "emblem", {
        scoringRole: "key-emblem",
      }),
      Array.from({ length: 12 }, (_, index) => ({
        rotate: index * 15,
        originX: 150,
        originY: 90,
      })),
    ),
    fixedEllipse(150, 90, 2.6, 2.6, INDIA_BLUE, "emblem", { scoringRole: "key-emblem" }),
  ], { id: "in-ashoka-chakra" }),
] as const;

const argentinaSymbols = [
  fixedStar(150, 90, 18, "#f6b40e", {
    innerRadius: 10,
    points: 16,
    rotation: -90,
    scoringRole: "key-emblem",
    scoringGroup: "ar-sun",
  }),
  fixedEllipse(150, 90, 7, 7, "#f6b40e", "emblem", {
    scoringRole: "key-emblem",
    scoringGroup: "ar-sun",
  }),
] as const;

const spainSymbols = [
  fixedRect(86, 70, 17, 31, "#aa151b", "emblem", {
    colorRef: "region-1",
    scoringRole: "decorative",
    scoringGroup: "es-crest",
  }),
  fixedRect(90, 75, 9, 14, "#f1bf00", "emblem", {
    colorRef: "region-2",
    scoringRole: "decorative",
    scoringGroup: "es-crest",
  }),
  fixedPolygon([[86, 101], [103, 101], [99, 111], [90, 111]], "#aa151b", "emblem", {
    colorRef: "region-1",
    scoringRole: "decorative",
    scoringGroup: "es-crest",
  }),
  fixedStar(94.5, 67, 7, "#aa151b", {
    innerRadius: 4.5,
    points: 6,
    rotation: -90,
    colorRef: "region-1",
    scoringRole: "decorative",
    scoringGroup: "es-crest",
  }),
] as const;

const israelSymbols = [
  fixedPolyline([[150, 62], [126, 105], [174, 105], [150, 62]], 4.5, "#0038b8", "emblem", {
    colorRef: "region-2",
    scoringRole: "key-emblem",
    scoringGroup: "il-star-of-david",
  }),
  fixedPolyline([[150, 118], [126, 75], [174, 75], [150, 118]], 4.5, "#0038b8", "emblem", {
    colorRef: "region-2",
    scoringRole: "key-emblem",
    scoringGroup: "il-star-of-david",
  }),
] as const;

const singaporeSymbols = [
  fixedEllipse(72, 54, 25, 25, "#ffffff", "emblem", {
    colorRef: "region-2",
    scoringRole: "key-emblem",
    scoringGroup: "sg-crescent-stars",
  }),
  fixedEllipse(82, 50, 22, 22, "#ef3340", "emblem", {
    colorRef: "region-1",
    scoringRole: "key-emblem",
    scoringGroup: "sg-crescent-stars",
  }),
  fixedStar(104, 34, 6, "#ffffff", { colorRef: "region-2", scoringRole: "key-emblem", scoringGroup: "sg-crescent-stars" }),
  fixedStar(118, 46, 6, "#ffffff", { colorRef: "region-2", scoringRole: "key-emblem", scoringGroup: "sg-crescent-stars" }),
  fixedStar(114, 64, 6, "#ffffff", { colorRef: "region-2", scoringRole: "key-emblem", scoringGroup: "sg-crescent-stars" }),
  fixedStar(96, 69, 6, "#ffffff", { colorRef: "region-2", scoringRole: "key-emblem", scoringGroup: "sg-crescent-stars" }),
  fixedStar(88, 52, 6, "#ffffff", { colorRef: "region-2", scoringRole: "key-emblem", scoringGroup: "sg-crescent-stars" }),
] as const;

const philippinesSymbols = [
  fixedStar(52, 90, 19, "#fcd116", { innerRadius: 9, points: 8, rotation: -90, scoringRole: "key-emblem", scoringGroup: "ph-sun-stars" }),
  fixedEllipse(52, 90, 7, 7, "#fcd116", "emblem", { scoringRole: "key-emblem", scoringGroup: "ph-sun-stars" }),
  fixedStar(20, 25, 8, "#fcd116", { rotation: -90, scoringRole: "key-emblem", scoringGroup: "ph-sun-stars" }),
  fixedStar(20, 155, 8, "#fcd116", { rotation: -90, scoringRole: "key-emblem", scoringGroup: "ph-sun-stars" }),
  fixedStar(116, 90, 8, "#fcd116", { rotation: 90, scoringRole: "key-emblem", scoringGroup: "ph-sun-stars" }),
] as const;

const dominicanRepublicSymbols = [
  fixedRect(132, 0, 36, 180, "#ffffff", "geometry", {
    scoringRole: "structural",
    scoringGroup: "do-white-cross",
  }),
  fixedRect(0, 72, 300, 36, "#ffffff", "geometry", {
    scoringRole: "structural",
    scoringGroup: "do-white-cross",
  }),
  fixedEllipse(150, 90, 17, 17, "#ffffff", "emblem", {
    scoringRole: "decorative",
    scoringGroup: "do-crest",
  }),
  fixedPolygon([[141, 79], [159, 79], [157, 98], [150, 104], [143, 98]], "#002d62", "emblem", {
    colorRef: "region-1",
    scoringRole: "decorative",
    scoringGroup: "do-crest",
  }),
  fixedRect(145, 82, 10, 7, "#ce1126", "emblem", {
    colorRef: "region-2",
    scoringRole: "decorative",
    scoringGroup: "do-crest",
  }),
  fixedRect(148, 89, 4, 10, "#ffffff", "emblem", {
    scoringRole: "decorative",
    scoringGroup: "do-crest",
  }),
] as const;

export const flagCatalog: FlagCatalogEntry[] = [
  { code: "fr", country: "France", pattern: { kind: "vertical", colors: ["#002395", "#ffffff", "#ed2939"] } },
  { code: "gr", country: "Greece", modelDetail: "complete", pattern: { kind: "template", templateId: "canton-stripes-9", colors: ["#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf", "#0d5eaf", "#ffffff"] } },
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
  { code: "no", country: "Norway", pattern: { kind: "template", templateId: "nordic", colors: ["#ba0c2f", "#ffffff", "#00205b"] } },
  { code: "is", country: "Iceland", pattern: { kind: "template", templateId: "nordic", colors: ["#02529c", "#ffffff", "#dc1e35"] } },
  { code: "ch", country: "Switzerland", pattern: { kind: "template", templateId: "cross", colors: ["#d52b1e", "#ffffff"] } },
  { code: "jm", country: "Jamaica", pattern: { kind: "template", templateId: "saltire", colors: ["#009b3a", "#000000", "#fed100"] } },
  { code: "gb", country: "United Kingdom", pattern: { kind: "template", templateId: "bordered-saltire", colors: ["#012169", "#012169", "#ffffff", "#c8102e"], fixedSymbols: unitedKingdomSymbols } },
  { code: "bs", country: "The Bahamas", pattern: { kind: "template", templateId: "triangle-bands-3", colors: ["#00abc9", "#fcd116", "#00abc9", "#111111"] } },
  { code: "ps", country: "Palestine", pattern: { kind: "template", templateId: "triangle-bands-3", colors: ["#111111", "#ffffff", "#009736", "#d7141a"] } },
  { code: "sd", country: "Sudan", pattern: { kind: "template", templateId: "triangle-bands-3", colors: ["#d7141a", "#ffffff", "#111111", "#0a8a3e"] } },
  { code: "mg", country: "Madagascar", pattern: { kind: "template", templateId: "hoist-band-2", colors: ["#ffffff", "#fc3d32", "#007e3a"] } },
  { code: "bj", country: "Benin", pattern: { kind: "template", templateId: "hoist-band-2", colors: ["#008751", "#fcd116", "#e8112d"] } },
  { code: "ae", country: "United Arab Emirates", pattern: { kind: "template", templateId: "hoist-band-3", colors: ["#ff0000", "#00732f", "#ffffff", "#111111"] } },
  { code: "kw", country: "Kuwait", pattern: { kind: "template", templateId: "hoist-band-3", colors: ["#111111", "#007a3d", "#ffffff", "#ce1126"], fixedSymbols: kuwaitSymbols } },
  { code: "cl", country: "Chile", pattern: { kind: "template", templateId: "canton-bands", colors: ["#ffffff", "#d52b1e", "#0039a6"], fixedSymbols: [fixedStar(60, 45, 21, "#ffffff", { colorRef: "region-1", scoringRole: "key-emblem", scoringGroup: "cl-lone-star" })] } },
  { code: "tt", country: "Trinidad and Tobago", pattern: { kind: "template", templateId: "diagonal-band", colors: ["#da1a35", "#da1a35", "#ffffff", "#111111"] } },
  { code: "tz", country: "Tanzania", pattern: { kind: "template", templateId: "diagonal-band", colors: ["#1eb53a", "#00a3dd", "#fcd116", "#111111"] } },
  { code: "cg", country: "Republic of the Congo", pattern: { kind: "template", templateId: "diagonal-band", colors: ["#009543", "#dc241f", "#fbde4a", "#fbde4a"] } },
  { code: "pg", country: "Papua New Guinea", pattern: { kind: "template", templateId: "diagonal-2", colors: ["#ce1126", "#111111"], flipX: true, fixedSymbols: papuaNewGuineaSymbols } },
  { code: "pa", country: "Panama", pattern: { kind: "template", templateId: "quartered", colors: ["#ffffff", "#da121a", "#072357", "#ffffff"], fixedSymbols: [fixedStar(75, 45, 20, "#072357", { colorRef: "region-3", scoringRole: "key-emblem", scoringGroup: "pa-stars" }), fixedStar(225, 135, 20, "#da121a", { colorRef: "region-2", scoringRole: "key-emblem", scoringGroup: "pa-stars" })] } },
  { code: "br", country: "Brazil", pattern: { kind: "template", templateId: "diamond", colors: ["#009b3a", "#ffdf00", "#002776"], fixedSymbols: brazilSymbols } },
  { code: "ro", country: "Romania", pattern: { kind: "template", templateId: "vertical-3", colors: ["#002b7f", "#fcd116", "#ce1126"] } },
  { code: "td", country: "Chad", pattern: { kind: "template", templateId: "vertical-3", colors: ["#002664", "#fecb00", "#c60c30"] } },
  { code: "ml", country: "Mali", pattern: { kind: "template", templateId: "vertical-3", colors: ["#14b53a", "#fcd116", "#ce1126"] } },
  { code: "gn", country: "Guinea", pattern: { kind: "template", templateId: "vertical-3", colors: ["#ce1126", "#fcd116", "#009460"] } },
  { code: "ci", country: "Côte d’Ivoire", pattern: { kind: "template", templateId: "vertical-3", colors: ["#f77f00", "#ffffff", "#009e60"] } },
  { code: "hu", country: "Hungary", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ce2939", "#ffffff", "#477050"] } },
  { code: "ru", country: "Russia", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ffffff", "#0039a6", "#d52b1e"] } },
  { code: "bg", country: "Bulgaria", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ffffff", "#00966e", "#d62612"] } },
  { code: "ee", country: "Estonia", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#4891d9", "#111111", "#ffffff"] } },
  { code: "lt", country: "Lithuania", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#fdb913", "#006a44", "#c1272d"] } },
  { code: "lv", country: "Latvia", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#9e3039", "#ffffff", "#9e3039"], regionWeights: [2, 1, 2] } },
  { code: "lu", country: "Luxembourg", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ed2939", "#ffffff", "#00a1de"] } },
  { code: "sl", country: "Sierra Leone", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#1eb53a", "#ffffff", "#0072c6"] } },
  { code: "ga", country: "Gabon", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#009e60", "#fcd116", "#3a75c4"] } },
  { code: "am", country: "Armenia", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#d90012", "#0033a0", "#f2a800"] } },
  { code: "id", country: "Indonesia", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ff0000", "#ffffff"] } },
  { code: "mc", country: "Monaco", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ce1126", "#ffffff"] } },
  { code: "mu", country: "Mauritius", pattern: { kind: "template", templateId: "horizontal-4", colors: ["#ea2839", "#1a206d", "#ffd500", "#00a551"] } },
  { code: "th", country: "Thailand", pattern: { kind: "template", templateId: "horizontal-5", colors: ["#a51931", "#ffffff", "#2d2a4a", "#ffffff", "#a51931"] } },
  { code: "cr", country: "Costa Rica", pattern: { kind: "template", templateId: "horizontal-5", colors: ["#002b7f", "#ffffff", "#ce1126", "#ffffff", "#002b7f"] } },
  { code: "bw", country: "Botswana", pattern: { kind: "template", templateId: "horizontal-5", colors: ["#75aadb", "#ffffff", "#111111", "#ffffff", "#75aadb"], regionWeights: [4, 0.5, 1, 0.5, 4] } },
  { code: "gm", country: "The Gambia", pattern: { kind: "template", templateId: "horizontal-5", colors: ["#ce1126", "#ffffff", "#0c1c8c", "#ffffff", "#3a7728"], regionWeights: [6, 1, 4, 1, 6] } },
  { code: "pw", country: "Palau", pattern: { kind: "disc", field: "#4aadd6", dot: "#ffde00", radius: 0.24, offsetX: -0.08 } },
  { code: "ca", country: "Canada", pattern: { kind: "template", templateId: "vertical-3", colors: ["#d80621", "#ffffff", "#d80621"], regionWeights: [1, 2, 1], fixedSymbols: canadaSymbols } },
  { code: "in", country: "India", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ff9933", "#ffffff", "#138808"], fixedSymbols: indiaSymbols } },
  { code: "ar", country: "Argentina", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#74acdf", "#ffffff", "#74acdf"], fixedSymbols: argentinaSymbols } },
  { code: "es", country: "Spain", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#aa151b", "#f1bf00", "#aa151b"], regionWeights: [1, 2, 1], fixedSymbols: spainSymbols } },
  { code: "co", country: "Colombia", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#fcd116", "#003893", "#ce1126"], regionWeights: [2, 1, 1] } },
  { code: "gh", country: "Ghana", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ce1126", "#fcd116", "#006b3f"], fixedSymbols: [fixedStar(150, 90, 21, "#111111", { scoringRole: "key-emblem", scoringGroup: "gh-black-star" })] } },
  { code: "sn", country: "Senegal", pattern: { kind: "template", templateId: "vertical-3", colors: ["#00853f", "#fdef42", "#e31b23"], fixedSymbols: [fixedStar(150, 90, 21, "#00853f", { colorRef: "region-1", scoringRole: "key-emblem", scoringGroup: "sn-green-star" })] } },
  { code: "cm", country: "Cameroon", pattern: { kind: "template", templateId: "vertical-3", colors: ["#007a5e", "#ce1126", "#fcd116"], fixedSymbols: [fixedStar(150, 90, 21, "#fcd116", { colorRef: "region-3", scoringRole: "key-emblem", scoringGroup: "cm-yellow-star" })] } },
  { code: "il", country: "Israel", pattern: { kind: "template", templateId: "horizontal-5", colors: ["#ffffff", "#0038b8", "#ffffff", "#0038b8", "#ffffff"], regionWeights: [3, 1, 4, 1, 3], fixedSymbols: israelSymbols } },
  { code: "sg", country: "Singapore", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ef3340", "#ffffff"], fixedSymbols: singaporeSymbols } },
  { code: "ph", country: "Philippines", pattern: { kind: "template", templateId: "triangle-bands-2", colors: ["#0038a8", "#ce1126", "#ffffff"], fixedSymbols: philippinesSymbols } },
  { code: "do", country: "Dominican Republic", pattern: { kind: "template", templateId: "quartered", colors: ["#002d62", "#ce1126", "#ce1126", "#002d62"], fixedSymbols: dominicanRepublicSymbols } },
  { code: "ye", country: "Yemen", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ce1126", "#ffffff", "#000000"] } },
  { code: "bo", country: "Bolivia", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#d52b1e", "#f9e300", "#007934"] } },
  { code: "pe", country: "Peru", modelDetail: "complete", pattern: { kind: "template", templateId: "vertical-3", colors: ["#d91023", "#ffffff", "#d91023"] } },
  { code: "bf", country: "Burkina Faso", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ef2b2d", "#009e49"], fixedSymbols: [fixedStar(150, 90, 30, "#fcd116", { scoringRole: "key-emblem", scoringGroup: "bf-yellow-star" })] } },
  { code: "jo", country: "Jordan", modelDetail: "complete", pattern: { kind: "template", templateId: "triangle-bands-3", colors: ["#000000", "#ffffff", "#007a3d", "#ce1126"], fixedSymbols: [fixedStar(50, 90, 11, "#ffffff", { innerRadius: 4.75, points: 7, rotation: -90, colorRef: "region-2", scoringRole: "key-emblem", scoringGroup: "jo-seven-point-star" })] } },
  { code: "ne", country: "Niger", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#e05206", "#ffffff", "#0db02b"], fixedSymbols: [fixedEllipse(150, 90, 22, 22, "#e05206", "emblem", { colorRef: "region-1", scoringRole: "key-emblem", scoringGroup: "ne-orange-disc" })] } },
  { code: "la", country: "Laos", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ce1126", "#002868", "#ce1126"], regionWeights: [1, 2, 1], fixedSymbols: [fixedEllipse(150, 90, 36, 36, "#ffffff", "emblem", { scoringRole: "key-emblem", scoringGroup: "la-white-disc" })] } },
  { code: "mm", country: "Myanmar", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#fecb00", "#34b233", "#ea2839"], fixedSymbols: [fixedStar(150, 90, 54, "#ffffff", { scoringRole: "structural", scoringGroup: "mm-central-star" })] } },
  { code: "cn", country: "China", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ee1c25", "#ee1c25"], fixedSymbols: chinaSymbols } },
  { code: "us", country: "United States", modelDetail: "complete", pattern: { kind: "template", templateId: "canton-bands", colors: ["#b22234", "#b22234", "#3c3b6e"], fixedSymbols: unitedStatesSymbols } },
  { code: "tr", country: "Türkiye", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#e30a17", "#e30a17"], fixedSymbols: turkiyeSymbols } },
  { code: "pk", country: "Pakistan", modelDetail: "complete", pattern: { kind: "template", templateId: "vertical-3", colors: ["#ffffff", "#01411c", "#01411c"], regionWeights: [1, 1.5, 1.5], fixedSymbols: pakistanSymbols } },
  { code: "ma", country: "Morocco", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#c1272d", "#c1272d"], fixedSymbols: moroccoSymbols } },
  { code: "dz", country: "Algeria", modelDetail: "complete", pattern: { kind: "template", templateId: "vertical-3", colors: ["#006233", "#ffffff", "#ffffff"], regionWeights: [1, 0.5, 0.5], fixedSymbols: algeriaSymbols } },
  { code: "za", country: "South Africa", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#e03c31", "#001489"], fixedSymbols: southAfricaSymbols } },
  { code: "kr", country: "South Korea", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ffffff", "#ffffff"], fixedSymbols: southKoreaSymbols } },
  { code: "pt", country: "Portugal", modelDetail: "complete", pattern: { kind: "template", templateId: "vertical-3", colors: ["#006035", "#ed1c24", "#ed1c24"], regionWeights: [2, 1.5, 1.5], fixedSymbols: portugalSymbols } },
  { code: "hr", country: "Croatia", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#ff0000", "#ffffff", "#171796"], fixedSymbols: croatiaSymbols } },
  { code: "np", country: "Nepal", modelDetail: "complete", pattern: withFlagValidMask({ kind: "template", templateId: "horizontal-2", colors: [NEPAL_CRIMSON, NEPAL_CRIMSON], fixedSymbols: nepalSymbols }, nepalValidMask) },
  { code: "vn", country: "Vietnam", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#da251d", "#da251d"], fixedSymbols: vietnamSymbols } },
  { code: "so", country: "Somalia", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#4189dd", "#4189dd"], fixedSymbols: somaliaSymbols } },
  { code: "cu", country: "Cuba", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-5", colors: ["#002a8f", "#ffffff", "#002a8f", "#ffffff", "#002a8f"], fixedSymbols: cubaSymbols } },
  { code: "tg", country: "Togo", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-5", colors: ["#006a4e", "#ffce00", "#006a4e", "#ffce00", "#006a4e"], fixedSymbols: togoSymbols } },
  { code: "mv", country: "Maldives", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#d21034", "#d21034"], fixedSymbols: maldivesSymbols } },
  { code: "hn", country: "Honduras", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#00bce4", "#ffffff", "#00bce4"], fixedSymbols: hondurasSymbols } },
  { code: "sr", country: "Suriname", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-5", colors: ["#377e3f", "#ffffff", "#b40a2d", "#ffffff", "#377e3f"], regionWeights: [2, 1, 4, 1, 2], fixedSymbols: surinameSymbols } },
  { code: "cd", country: "Democratic Republic of the Congo", modelDetail: "complete", pattern: { kind: "template", templateId: "diagonal-band", colors: ["#00a3e0", "#00a3e0", "#f7d618", "#ce1021"], fixedSymbols: drCongoSymbols } },
  { code: "tl", country: "Timor-Leste", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#da291c", "#da291c"], fixedSymbols: timorLesteSymbols } },
  { code: "sc", country: "Seychelles", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#007a3d", "#007a3d"], fixedSymbols: seychellesSymbols } },
  { code: "az", country: "Azerbaijan", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#00b5e2", "#ed2939", "#509e2f"], fixedSymbols: azerbaijanSymbols } },
  { code: "ba", country: "Bosnia and Herzegovina", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#002395", "#002395"], fixedSymbols: bosniaAndHerzegovinaSymbols } },
  { code: "ge", country: "Georgia", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ffffff", "#ffffff"], fixedSymbols: georgiaSymbols } },
  { code: "gy", country: "Guyana", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#009e49", "#009e49"], fixedSymbols: guyanaSymbols } },
  { code: "lr", country: "Liberia", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#bf0a30", "#bf0a30"], fixedSymbols: liberiaSymbols } },
  { code: "li", country: "Liechtenstein", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#002b7f", "#ce1126"], fixedSymbols: liechtensteinSymbols } },
  { code: "nr", country: "Nauru", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#002b7f", "#002b7f"], fixedSymbols: nauruSymbols } },
  { code: "qa", country: "Qatar", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#8a1538", "#8a1538"], fixedSymbols: qatarSymbols } },
  { code: "lc", country: "Saint Lucia", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#66ccff", "#66ccff"], fixedSymbols: saintLuciaSymbols } },
  { code: "ws", country: "Samoa", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ce1126", "#ce1126"], fixedSymbols: samoaSymbols } },
  { code: "bh", country: "Bahrain", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ce1126", "#ce1126"], fixedSymbols: bahrainSymbols } },
  { code: "mk", country: "North Macedonia", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#d20000", "#d20000"], fixedSymbols: northMacedoniaSymbols } },
  { code: "rw", country: "Rwanda", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#00a1de", "#fad201", "#20603d"], regionWeights: [2, 1, 1], fixedSymbols: rwandaSymbols } },
  { code: "na", country: "Namibia", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#003580", "#003580"], fixedSymbols: namibiaSymbols } },
  { code: "mw", country: "Malawi", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#000000", "#ce1126", "#339e35"], fixedSymbols: malawiSymbols } },
  { code: "bi", country: "Burundi", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-2", colors: ["#ffffff", "#ffffff"], fixedSymbols: burundiSymbols } },
  { code: "dj", country: "Djibouti", modelDetail: "complete", pattern: { kind: "template", templateId: "triangle-bands-2", colors: ["#6ab2e7", "#12ad2b", "#ffffff"], fixedSymbols: djiboutiSymbols } },
  { code: "gw", country: "Guinea-Bissau", modelDetail: "complete", pattern: { kind: "template", templateId: "hoist-band-2", colors: ["#ce1126", "#fcd116", "#009e49"], fixedSymbols: guineaBissauSymbols } },
  { code: "cf", country: "Central African Republic", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-4", colors: ["#003082", "#ffffff", "#289728", "#ffce00"], fixedSymbols: centralAfricanRepublicSymbols } },
  { code: "st", country: "São Tomé and Príncipe", modelDetail: "complete", pattern: { kind: "template", templateId: "horizontal-3", colors: ["#12ad2b", "#ffce00", "#12ad2b"], regionWeights: [1, 1.5, 1], fixedSymbols: saoTomeAndPrincipeSymbols } },
];

// Fail at module load if a legally restricted emblem is accidentally exposed.
assertPublicFlagCatalogAuthorization(flagCatalog.map(({ code }) => code));

const flagsByCountrySlug = new Map(
  flagCatalog.map((flag) => [flagCountrySlug(flag.country), flag] as const),
);
if (flagsByCountrySlug.size !== flagCatalog.length) {
  throw new TypeError("Flag country URL slugs must be unique.");
}

export function findFlag(code: string) {
  return flagCatalog.find((flag) => flag.code === code);
}

export function findFlagByCountrySlug(slug: string) {
  return flagsByCountrySlug.get(slug);
}

export function flagCountryPath(code: string) {
  const flag = findFlag(code.trim().toLowerCase());
  return flag ? `/flags/${flagCountrySlug(flag.country)}` : null;
}

export function flagModelDetail(flag: FlagCatalogEntry): FlagModelDetail {
  return flag.modelDetail ?? "complete";
}

export function flagPatternTemplateId(pattern: FlagPattern): FlagTemplateId {
  if (pattern.kind === "template") return pattern.templateId;
  if (pattern.kind === "horizontal") {
    if (pattern.colors.length === 2) return "horizontal-2";
    if (pattern.colors.length === 4) return "horizontal-4";
    if (pattern.colors.length === 5) return "horizontal-5";
    return "horizontal-3";
  }
  if (pattern.kind === "vertical") return "vertical-3";
  if (pattern.kind === "disc") return "disc";
  if (pattern.kind === "nordic") return "nordic";
  return "triangle-bands-2";
}

export function flagPatternColors(pattern: FlagPattern) {
  if (pattern.kind === "template" || pattern.kind === "horizontal" || pattern.kind === "vertical") {
    return [...pattern.colors];
  }
  if (pattern.kind === "disc") return [pattern.field, pattern.dot];
  if (pattern.kind === "nordic") return [pattern.field, pattern.cross, pattern.cross];
  return ["#ffffff", "#d7141a", "#11457e"];
}

export function flagPatternRegionColors(pattern: FlagPattern) {
  const colors = flagPatternColors(pattern);
  const template = getFlagTemplate(flagPatternTemplateId(pattern));
  return Object.fromEntries(
    template.regions.map((region, index) => [region.id, colors[index] ?? "#ffffff"]),
  ) as Readonly<Record<string, string>>;
}

export function flagPatternPaletteColors(pattern: FlagPattern) {
  const fixedColors = compileFixedSymbols(
    pattern.fixedSymbols,
    flagPatternRegionColors(pattern),
  )
    .map((symbol) => symbol.color);
  return [
    ...flagPatternColors(pattern),
    ...fixedColors,
  ];
}

export function flagPatternHasEmblem(pattern: FlagPattern) {
  return compileFixedSymbols(
    pattern.fixedSymbols,
    flagPatternRegionColors(pattern),
  ).some((symbol) => symbol.role === "emblem");
}

function weightedRegionIndex(weights: readonly number[], ratio: number) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const target = Math.max(0, Math.min(1, ratio)) * total;
  let boundary = 0;
  for (let index = 0; index < weights.length; index += 1) {
    boundary += weights[index]!;
    if (target < boundary || index === weights.length - 1) return index;
  }
  return weights.length - 1;
}

export function flagPatternRegionIndexAt(
  pattern: FlagPattern,
  xRatio: number,
  yRatio: number,
) {
  const x = pattern.flipX ? 1 - xRatio : xRatio;
  const regionColors = flagPatternColors(pattern);
  const validWeights = pattern.regionWeights?.length === regionColors.length &&
    pattern.regionWeights.every((weight) => Number.isFinite(weight) && weight > 0)
    ? pattern.regionWeights
    : null;
  if (pattern.kind === "horizontal") {
    return validWeights
      ? weightedRegionIndex(validWeights, yRatio)
      : Math.min(pattern.colors.length - 1, Math.floor(Math.max(0, Math.min(0.999999, yRatio)) * pattern.colors.length));
  }
  if (pattern.kind === "vertical") {
    return validWeights
      ? weightedRegionIndex(validWeights, x)
      : Math.min(pattern.colors.length - 1, Math.floor(Math.max(0, Math.min(0.999999, x)) * pattern.colors.length));
  }
  if (
    pattern.kind === "template" &&
    pattern.templateId.startsWith("horizontal-") &&
    validWeights
  ) {
    return weightedRegionIndex(validWeights, yRatio);
  }
  if (
    pattern.kind === "template" &&
    pattern.templateId === "vertical-3" &&
    validWeights
  ) {
    return weightedRegionIndex(validWeights, x);
  }
  if (pattern.kind === "template") return templateRegionIndexAt(pattern.templateId, x, yRatio);
  return 0;
}

export function flagPatternFixedSymbolColorAt(
  pattern: FlagPattern,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  return fixedSymbolColorAt(
    pattern.fixedSymbols,
    x / width,
    y / height,
    flagPatternRegionColors(pattern),
  );
}

export function flagPatternBaseColorAt(
  pattern: FlagPattern,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  if (pattern.kind === "horizontal") {
    const index = flagPatternRegionIndexAt(pattern, x / width, y / height);
    return pattern.colors[index];
  }
  if (pattern.kind === "vertical") {
    const index = flagPatternRegionIndexAt(pattern, x / width, y / height);
    return pattern.colors[index];
  }
  if (pattern.kind === "disc") {
    const centerX = width * (0.5 + (pattern.offsetX ?? 0));
    const radius = Math.min(width, height) * pattern.radius;
    return Math.hypot(x - centerX, y - height / 2) <= radius ? pattern.dot : pattern.field;
  }
  if (pattern.kind === "nordic") {
    const inCross =
      (x >= width * 0.28 && x < width * 0.4) ||
      (y >= height * 0.42 && y < height * 0.58);
    return inCross ? pattern.cross : pattern.field;
  }
  if (pattern.kind === "czechia") {
    const triangleLimit = width * 0.5 * (1 - Math.abs((2 * y) / height - 1));
    if (x <= triangleLimit) return "#11457e";
    return y < height / 2 ? "#ffffff" : "#d7141a";
  }
  const region = flagPatternRegionIndexAt(pattern, x / width, y / height);
  return pattern.colors[region] ?? pattern.colors[0] ?? "#ffffff";
}

export function flagPatternColorAt(
  pattern: FlagPattern,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  return flagPatternFixedSymbolColorAt(pattern, x, y, width, height) ??
    flagPatternBaseColorAt(pattern, x, y, width, height);
}

export function validateFlagCatalog() {
  const codes = new Set<string>();
  for (const flag of flagCatalog) {
    if (!/^[a-z]{2}$/.test(flag.code) || codes.has(flag.code)) {
      throw new Error(`Flag code ${flag.code} is invalid or duplicated.`);
    }
    codes.add(flag.code);
    const template = getFlagTemplate(flagPatternTemplateId(flag.pattern));
    const regionColors = flagPatternColors(flag.pattern);
    if (regionColors.length !== template.regions.length) {
      throw new Error(`Flag ${flag.code} does not fill every region in ${template.id}.`);
    }
    if (
      flag.pattern.regionWeights &&
      (flag.pattern.regionWeights.length !== regionColors.length ||
        flag.pattern.regionWeights.some((weight) => !Number.isFinite(weight) || weight <= 0))
    ) {
      throw new Error(`Flag ${flag.code} has invalid region weights.`);
    }
    if (!validateFixedSymbols(flag.pattern.fixedSymbols)) {
      throw new Error(`Flag ${flag.code} has an invalid fixed-symbol layer.`);
    }
    const knownRegionColors = flagPatternRegionColors(flag.pattern);
    const invalidColorRef = compileFixedSymbols(flag.pattern.fixedSymbols).find(
      ({ symbol }) => symbol.colorRef !== undefined &&
        !Object.prototype.hasOwnProperty.call(knownRegionColors, symbol.colorRef),
    )?.symbol.colorRef;
    if (invalidColorRef) {
      throw new Error(`Flag ${flag.code} references missing region colour ${invalidColorRef}.`);
    }
  }
  return true;
}

export function utcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export const DAILY_FLAG_CODES_V1 = [
  "fr",
  "de",
  "it",
  "be",
  "ie",
  "nl",
  "at",
  "ua",
  "pl",
  "jp",
  "bd",
  "se",
  "fi",
  "dk",
  "cz",
  "ng",
] as const;

/**
 * Frozen random-Practice v1 pool. Explicit country pages may request newer
 * catalog entries, but random Practice must retain the published 89-flag set.
 */
export const PRACTICE_FLAG_CODES_V1 = Object.freeze(
  Object.keys(FLAG_MODEL_V3_MANIFEST) as Array<keyof typeof FLAG_MODEL_V3_MANIFEST>,
);

export function dailyFlagEntry(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const start = Date.UTC(2026, 0, 1);
  const now = Date.UTC(year, month - 1, day);
  const index = Math.floor((now - start) / 86_400_000) % DAILY_FLAG_CODES_V1.length;
  const code = DAILY_FLAG_CODES_V1[(index + DAILY_FLAG_CODES_V1.length) % DAILY_FLAG_CODES_V1.length];
  const flag = findFlag(code);
  if (!flag) throw new Error(`Daily flag ${code} is unavailable.`);
  return flag;
}
