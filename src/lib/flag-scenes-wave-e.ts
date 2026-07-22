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

export const vietnamSymbols = [
  fixedStar(150, 90, 45, "#ffcd00", emblem("vn-central-star")),
] as const;

export const somaliaSymbols = [
  fixedStar(150, 90, 47, "#ffffff", emblem("so-central-star")),
] as const;

export const cubaSymbols = [
  fixedPolygon([[0, 0], [0, 180], [156, 90]], "#cf142b", "geometry", structural("cu-hoist-triangle")),
  fixedStar(52, 90, 29, "#ffffff", emblem("cu-lone-star")),
] as const;

export const togoSymbols = [
  fixedRect(0, 0, 108, 108, "#d21034", "geometry", structural("tg-red-canton")),
  fixedStar(54, 54, 32, "#ffffff", emblem("tg-canton-star")),
] as const;

export const maldivesSymbols = [
  fixedRect(45, 45, 210, 90, "#00843d", "geometry", structural("mv-green-panel")),
  fixedEllipse(163.125, 90, 30, 30, "#ffffff", "emblem", emblem("mv-white-crescent")),
  fixedEllipse(176.25, 90, 30, 30, "#00843d", "emblem", emblem("mv-white-crescent")),
] as const;

export const hondurasSymbols = [
  fixedStar(130, 74, 9, "#00bce4", emblem("hn-five-stars")),
  fixedStar(170, 74, 9, "#00bce4", emblem("hn-five-stars")),
  fixedStar(150, 90, 9, "#00bce4", emblem("hn-five-stars")),
  fixedStar(130, 106, 9, "#00bce4", emblem("hn-five-stars")),
  fixedStar(170, 106, 9, "#00bce4", emblem("hn-five-stars")),
] as const;

export const surinameSymbols = [
  fixedStar(150, 90, 36, "#f7d116", emblem("sr-central-star")),
] as const;

export const drCongoSymbols = [
  fixedStar(49, 43, 27, "#f7d618", emblem("cd-upper-hoist-star")),
] as const;

export const timorLesteSymbols = [
  fixedPolygon([[0, 0], [0, 180], [150, 90]], "#ffc726", "geometry", structural("tl-yellow-triangle")),
  fixedPolygon([[0, 0], [0, 180], [100, 90]], "#000000", "geometry", structural("tl-black-triangle")),
  fixedStar(43, 90, 27, "#ffffff", {
    ...emblem("tl-guiding-star"),
    rotation: -135,
  }),
] as const;

export const seychellesSymbols = [
  fixedPolygon([[0, 0], [100, 0], [0, 180]], "#003d88", "geometry", structural("sc-radiating-bands")),
  fixedPolygon([[100, 0], [200, 0], [0, 180]], "#fcd955", "geometry", structural("sc-radiating-bands")),
  fixedPolygon([[200, 0], [300, 0], [300, 60], [0, 180]], "#d9222a", "geometry", structural("sc-radiating-bands")),
  fixedPolygon([[0, 180], [300, 60], [300, 120]], "#ffffff", "geometry", structural("sc-radiating-bands")),
  fixedPolygon([[0, 180], [300, 120], [300, 180]], "#007a3d", "geometry", structural("sc-radiating-bands")),
] as const;
