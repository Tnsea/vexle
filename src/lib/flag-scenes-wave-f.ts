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

export const azerbaijanSymbols = [
  fixedEllipse(147, 90, 25, 31, "#ffffff", "emblem", emblem("az-crescent")),
  fixedEllipse(157, 90, 21, 26, "#ed2939", "emblem", emblem("az-crescent")),
  fixedStar(183, 90, 13, "#ffffff", {
    ...emblem("az-eight-point-star"),
    innerRadius: 5.4,
    points: 8,
  }),
] as const;

export const bosniaAndHerzegovinaSymbols = [
  fixedPolygon([[101, 0], [247, 0], [247, 180]], "#f7d116", "geometry", structural("ba-yellow-triangle")),
  ...Array.from({ length: 9 }, (_, index) =>
    fixedStar(82 + index * 20, index * 22.5, 10, "#ffffff", {
      ...emblem("ba-diagonal-stars"),
      innerRadius: 4,
    })),
] as const;

const georgiaCross = (centerX: number, centerY: number, size: number, group: string) => [
  fixedRect(centerX - size * 0.14, centerY - size / 2, size * 0.28, size, "#ff0000", "geometry", structural(group)),
  fixedRect(centerX - size / 2, centerY - size * 0.14, size, size * 0.28, "#ff0000", "geometry", structural(group)),
] as const;

export const georgiaSymbols = [
  fixedRect(133, 0, 34, 180, "#ff0000", "geometry", structural("ge-large-cross")),
  fixedRect(0, 73, 300, 34, "#ff0000", "geometry", structural("ge-large-cross")),
  ...georgiaCross(67, 37, 38, "ge-four-crosses"),
  ...georgiaCross(233, 37, 38, "ge-four-crosses"),
  ...georgiaCross(67, 143, 38, "ge-four-crosses"),
  ...georgiaCross(233, 143, 38, "ge-four-crosses"),
] as const;

export const guyanaSymbols = [
  fixedPolygon([[0, 0], [300, 90], [0, 180]], "#ffffff", "geometry", structural("gy-golden-arrow")),
  fixedPolygon([[0, 7], [281, 90], [0, 173]], "#fcd116", "geometry", structural("gy-golden-arrow")),
  fixedPolygon([[0, 0], [158, 90], [0, 180]], "#000000", "geometry", structural("gy-red-arrow")),
  fixedPolygon([[0, 9], [140, 90], [0, 171]], "#ce1126", "geometry", structural("gy-red-arrow")),
] as const;

export const liberiaSymbols = [
  ...Array.from({ length: 5 }, (_, index) =>
    fixedRect(0, 16.36 + index * 32.73, 300, 16.37, "#ffffff", "geometry", structural("lr-eleven-stripes"))),
  fixedRect(0, 0, 120, 98.18, "#002868", "geometry", structural("lr-blue-canton")),
  fixedStar(60, 49.1, 28, "#ffffff", emblem("lr-lone-star")),
] as const;

export const liechtensteinSymbols = [
  fixedPolygon([[52, 34], [61, 23], [70, 34], [79, 22], [88, 34], [84, 48], [56, 48]], "#ffd100", "emblem", emblem("li-princely-crown")),
  fixedRect(56, 48, 28, 8, "#ffd100", "emblem", emblem("li-princely-crown")),
  fixedEllipse(70, 31, 6, 8, "#ffd100", "emblem", emblem("li-princely-crown")),
] as const;

export const nauruSymbols = [
  fixedRect(0, 83, 300, 14, "#ffc61e", "geometry", structural("nr-equator")),
  fixedStar(75, 127, 29, "#ffffff", {
    ...emblem("nr-twelve-point-star"),
    innerRadius: 12,
    points: 12,
  }),
] as const;

export const qatarSymbols = [
  fixedPolygon([
    [0, 0], [92, 0],
    [112, 10], [92, 20], [112, 30], [92, 40], [112, 50], [92, 60],
    [112, 70], [92, 80], [112, 90], [92, 100], [112, 110], [92, 120],
    [112, 130], [92, 140], [112, 150], [92, 160], [112, 170], [92, 180],
    [0, 180],
  ], "#ffffff", "geometry", structural("qa-nine-serrations")),
] as const;

export const saintLuciaSymbols = [
  fixedPolygon([[150, 22], [88, 154], [212, 154]], "#ffffff", "geometry", structural("lc-layered-triangles")),
  fixedPolygon([[150, 30], [101, 142], [199, 142]], "#000000", "geometry", structural("lc-layered-triangles")),
  fixedPolygon([[150, 82], [109, 154], [191, 154]], "#fcd116", "geometry", structural("lc-layered-triangles")),
] as const;

export const samoaSymbols = [
  fixedRect(0, 0, 126, 92, "#002b7f", "geometry", structural("ws-blue-canton")),
  fixedStar(54, 27, 10, "#ffffff", emblem("ws-southern-cross")),
  fixedStar(83, 43, 8, "#ffffff", emblem("ws-southern-cross")),
  fixedStar(54, 67, 9, "#ffffff", emblem("ws-southern-cross")),
  fixedStar(28, 48, 7, "#ffffff", emblem("ws-southern-cross")),
  fixedStar(86, 71, 5, "#ffffff", emblem("ws-southern-cross")),
] as const;
