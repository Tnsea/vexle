import {
  fixedEllipse,
  fixedPolygon,
  fixedRect,
  fixedStar,
} from "@/lib/flag-symbols";

const structural = (scoringGroup: string) => ({
  scoringRole: "structural" as const,
  scoringGroup,
});

const emblem = (scoringGroup: string) => ({
  scoringRole: "key-emblem" as const,
  scoringGroup,
});

const decorative = (scoringGroup: string) => ({
  scoringRole: "decorative" as const,
  scoringGroup,
});

export const bahrainSymbols = [
  fixedPolygon([
    [0, 0],
    [78, 0],
    [108, 18],
    [78, 36],
    [108, 54],
    [78, 72],
    [108, 90],
    [78, 108],
    [108, 126],
    [78, 144],
    [108, 162],
    [78, 180],
    [0, 180],
  ], "#ffffff", "geometry", structural("bh-five-serrations")),
] as const;

export const northMacedoniaSymbols = [
  fixedPolygon([[139, 68], [125, 0], [175, 0], [161, 68]], "#ffe600", "geometry", structural("mk-eight-rays")),
  fixedPolygon([[129, 70], [0, 0], [45, 0], [137, 64]], "#ffe600", "geometry", structural("mk-eight-rays")),
  fixedPolygon([[124, 78], [0, 65], [0, 115], [124, 102]], "#ffe600", "geometry", structural("mk-eight-rays")),
  fixedPolygon([[129, 110], [0, 180], [45, 180], [137, 116]], "#ffe600", "geometry", structural("mk-eight-rays")),
  fixedPolygon([[139, 112], [125, 180], [175, 180], [161, 112]], "#ffe600", "geometry", structural("mk-eight-rays")),
  fixedPolygon([[163, 116], [255, 180], [300, 180], [171, 110]], "#ffe600", "geometry", structural("mk-eight-rays")),
  fixedPolygon([[176, 102], [300, 115], [300, 65], [176, 78]], "#ffe600", "geometry", structural("mk-eight-rays")),
  fixedPolygon([[163, 64], [255, 0], [300, 0], [171, 70]], "#ffe600", "geometry", structural("mk-eight-rays")),
  fixedEllipse(150, 90, 31, 31, "#ffe600", "emblem", emblem("mk-sun-disc")),
] as const;

export const rwandaSymbols = [
  fixedStar(244, 42, 27, "#fad201", {
    ...emblem("rw-sun"),
    innerRadius: 17,
    points: 24,
  }),
  fixedEllipse(244, 42, 15, 15, "#00a1de", "emblem", emblem("rw-sun")),
  fixedEllipse(244, 42, 10, 10, "#fad201", "emblem", emblem("rw-sun")),
] as const;

export const namibiaSymbols = [
  fixedPolygon([[0, 180], [300, 45], [300, 180]], "#009543", "geometry", structural("na-diagonal-fields")),
  fixedPolygon([[0, 135], [300, 0], [300, 45], [0, 180]], "#ffffff", "geometry", structural("na-white-borders")),
  fixedPolygon([[0, 147], [300, 12], [300, 33], [0, 168]], "#d21034", "geometry", structural("na-red-band")),
  fixedStar(55, 44, 28, "#ffce00", {
    ...emblem("na-twelve-ray-sun"),
    innerRadius: 18,
    points: 12,
  }),
  fixedEllipse(55, 44, 15, 15, "#003580", "emblem", emblem("na-twelve-ray-sun")),
  fixedEllipse(55, 44, 11, 11, "#ffce00", "emblem", emblem("na-twelve-ray-sun")),
] as const;

export const malawiSymbols = [
  fixedStar(150, 60, 41, "#ce1126", {
    ...emblem("mw-rising-sun"),
    innerRadius: 29,
    points: 31,
  }),
  fixedEllipse(150, 60, 27, 27, "#ce1126", "emblem", emblem("mw-rising-sun")),
  fixedRect(0, 60, 300, 60, "#ce1126", "geometry", decorative("mw-sun-mask")),
  fixedRect(0, 120, 300, 60, "#339e35", "geometry", decorative("mw-sun-mask")),
] as const;

export const burundiSymbols = [
  fixedPolygon([[15, 0], [285, 0], [150, 76]], "#ce1126", "geometry", structural("bi-saltire-fields")),
  fixedPolygon([[150, 104], [285, 180], [15, 180]], "#ce1126", "geometry", structural("bi-saltire-fields")),
  fixedPolygon([[0, 10], [0, 170], [135, 90]], "#1eb53a", "geometry", structural("bi-saltire-fields")),
  fixedPolygon([[300, 10], [300, 170], [165, 90]], "#1eb53a", "geometry", structural("bi-saltire-fields")),
  fixedEllipse(150, 90, 49, 49, "#ffffff", "geometry", structural("bi-central-disc")),
  fixedStar(150, 65, 13, "#1eb53a", { ...emblem("bi-three-stars"), innerRadius: 6.5, points: 6 }),
  fixedStar(150, 65, 9, "#ce1126", { ...emblem("bi-three-stars"), innerRadius: 4.5, points: 6 }),
  fixedStar(128, 105, 13, "#1eb53a", { ...emblem("bi-three-stars"), innerRadius: 6.5, points: 6 }),
  fixedStar(128, 105, 9, "#ce1126", { ...emblem("bi-three-stars"), innerRadius: 4.5, points: 6 }),
  fixedStar(172, 105, 13, "#1eb53a", { ...emblem("bi-three-stars"), innerRadius: 6.5, points: 6 }),
  fixedStar(172, 105, 9, "#ce1126", { ...emblem("bi-three-stars"), innerRadius: 4.5, points: 6 }),
] as const;

export const djiboutiSymbols = [
  fixedStar(50, 90, 20, "#d7141a", emblem("dj-red-star")),
] as const;

export const guineaBissauSymbols = [
  fixedStar(50, 90, 22, "#000000", emblem("gw-black-star")),
] as const;

export const centralAfricanRepublicSymbols = [
  fixedRect(135, 0, 30, 180, "#d21034", "geometry", structural("cf-central-red-band")),
  fixedStar(30, 23, 12, "#ffce00", emblem("cf-yellow-star")),
] as const;

export const saoTomeAndPrincipeSymbols = [
  fixedPolygon([[0, 0], [95, 90], [0, 180]], "#d21034", "geometry", structural("st-hoist-triangle")),
  fixedStar(145, 90, 16, "#000000", emblem("st-two-stars")),
  fixedStar(220, 90, 16, "#000000", emblem("st-two-stars")),
] as const;
