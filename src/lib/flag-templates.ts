export const FLAG_TEMPLATE_SET_V1_VERSION = "flag-template-set-v1" as const;
export const FLAG_TEMPLATE_SET_V2_VERSION = "flag-template-set-v2" as const;

/**
 * Published Recall/Build v1 template IDs. Keep this tuple immutable: future
 * template additions belong to a new versioned set so restored runs retain
 * the same distractor pool and template meanings.
 */
export const FLAG_TEMPLATE_SET_V1_IDS = [
  "horizontal-2",
  "horizontal-3",
  "horizontal-4",
  "horizontal-5",
  "vertical-3",
  "disc",
  "nordic",
  "cross",
  "saltire",
  "bordered-saltire",
  "triangle-bands-2",
  "triangle-bands-3",
  "canton-bands",
  "hoist-band-2",
  "hoist-band-3",
  "diagonal-2",
  "diagonal-band",
  "quartered",
  "diamond",
] as const;

export const FLAG_TEMPLATE_SET_V2_IDS = [
  ...FLAG_TEMPLATE_SET_V1_IDS,
  "canton-stripes-9",
] as const;

export const FLAG_TEMPLATE_IDS = FLAG_TEMPLATE_SET_V2_IDS;

export type FlagTemplateSetV1Id = (typeof FLAG_TEMPLATE_SET_V1_IDS)[number];
export type FlagTemplateId = (typeof FLAG_TEMPLATE_IDS)[number];
export type FlagTemplateFamily = "bands" | "crosses" | "focus" | "split";

export interface FlagTemplateRegion {
  id: string;
  label: string;
  marker: { x: number; y: number };
}

export interface FlagTemplateDefinition {
  id: FlagTemplateId;
  label: string;
  family: FlagTemplateFamily;
  regions: FlagTemplateRegion[];
}

const regions = (...items: Array<[label: string, x: number, y: number]>): FlagTemplateRegion[] =>
  items.map(([label, x, y], index) => ({
    id: `region-${index + 1}`,
    label,
    marker: { x, y },
  }));

export const flagTemplates: readonly FlagTemplateDefinition[] = [
  {
    id: "horizontal-2",
    label: "2 stripes across",
    family: "bands",
    regions: regions(["Top", 150, 45], ["Bottom", 150, 135]),
  },
  {
    id: "horizontal-3",
    label: "3 stripes across",
    family: "bands",
    regions: regions(["Top", 150, 30], ["Middle", 150, 90], ["Bottom", 150, 150]),
  },
  {
    id: "horizontal-4",
    label: "4 stripes across",
    family: "bands",
    regions: regions(["Top", 150, 22], ["Upper middle", 150, 67], ["Lower middle", 150, 113], ["Bottom", 150, 158]),
  },
  {
    id: "horizontal-5",
    label: "5 weighted stripes",
    family: "bands",
    regions: regions(["Top", 150, 15], ["Upper inner", 150, 45], ["Centre", 150, 90], ["Lower inner", 150, 135], ["Bottom", 150, 165]),
  },
  {
    id: "vertical-3",
    label: "3 stripes down",
    family: "bands",
    regions: regions(["Left", 50, 90], ["Centre", 150, 90], ["Right", 250, 90]),
  },
  {
    id: "disc",
    label: "Disc on a field",
    family: "focus",
    regions: regions(["Field", 38, 32], ["Disc", 150, 90]),
  },
  {
    id: "nordic",
    label: "Layered Nordic cross",
    family: "crosses",
    regions: regions(["Field", 242, 142], ["Outer cross", 86, 76], ["Inner cross", 102, 90]),
  },
  {
    id: "cross",
    label: "Centred cross",
    family: "crosses",
    regions: regions(["Field", 38, 28], ["Cross", 150, 90]),
  },
  {
    id: "saltire",
    label: "Diagonal cross",
    family: "crosses",
    regions: regions(["Top and bottom", 150, 24], ["Left and right", 35, 90], ["Saltire", 150, 90]),
  },
  {
    id: "bordered-saltire",
    label: "Bordered diagonal cross",
    family: "crosses",
    regions: regions(["Top and bottom", 150, 22], ["Left and right", 32, 90], ["Border", 118, 72], ["Inner saltire", 150, 90]),
  },
  {
    id: "triangle-bands-2",
    label: "2 bands + triangle",
    family: "split",
    regions: regions(["Top", 224, 45], ["Bottom", 224, 135], ["Triangle", 38, 90]),
  },
  {
    id: "triangle-bands-3",
    label: "3 bands + triangle",
    family: "split",
    regions: regions(["Top", 234, 30], ["Middle", 234, 90], ["Bottom", 234, 150], ["Triangle", 38, 90]),
  },
  {
    id: "canton-bands",
    label: "Canton + 2 bands",
    family: "split",
    regions: regions(["Top field", 220, 45], ["Bottom field", 220, 135], ["Canton", 55, 45]),
  },
  {
    id: "hoist-band-2",
    label: "Hoist + 2 bands",
    family: "split",
    regions: regions(["Hoist", 48, 90], ["Upper fly", 200, 45], ["Lower fly", 200, 135]),
  },
  {
    id: "hoist-band-3",
    label: "Hoist + 3 bands",
    family: "split",
    regions: regions(["Hoist", 38, 90], ["Upper fly", 190, 30], ["Middle fly", 190, 90], ["Lower fly", 190, 150]),
  },
  {
    id: "diagonal-2",
    label: "Diagonal split",
    family: "split",
    regions: regions(["Upper field", 224, 34], ["Lower field", 76, 146]),
  },
  {
    id: "diagonal-band",
    label: "Bordered diagonal band",
    family: "split",
    regions: regions(["Upper field", 236, 32], ["Lower field", 64, 148], ["Band border", 134, 102], ["Inner band", 150, 90]),
  },
  {
    id: "quartered",
    label: "4 quarters",
    family: "split",
    regions: regions(["Top left", 75, 45], ["Top right", 225, 45], ["Bottom left", 75, 135], ["Bottom right", 225, 135]),
  },
  {
    id: "diamond",
    label: "Diamond + centre",
    family: "focus",
    regions: regions(["Field", 34, 28], ["Diamond", 150, 42], ["Centre", 150, 90]),
  },
  {
    id: "canton-stripes-9",
    label: "9 stripes + crossed canton",
    family: "split",
    regions: regions(
      ["Stripe 1", 210, 10],
      ["Stripe 2", 210, 30],
      ["Stripe 3", 210, 50],
      ["Stripe 4", 210, 70],
      ["Stripe 5", 210, 90],
      ["Stripe 6", 150, 110],
      ["Stripe 7", 150, 130],
      ["Stripe 8", 150, 150],
      ["Stripe 9", 150, 170],
      ["Canton field", 20, 20],
      ["Canton cross", 50, 50],
    ),
  },
] as const;

export function isFlagTemplateId(value: string): value is FlagTemplateId {
  return (FLAG_TEMPLATE_IDS as readonly string[]).includes(value);
}

export function getFlagTemplate(id: FlagTemplateId) {
  const template = flagTemplates.find((item) => item.id === id);
  if (!template) throw new Error(`Unsupported flag template: ${id}`);
  return template;
}

function saltireFieldIndex(x: number, y: number) {
  return Math.abs(y - 90) >= Math.abs((x - 150) * 0.6) ? 0 : 1;
}

export function templateRegionIndexAt(templateId: FlagTemplateId, xRatio: number, yRatio: number) {
  const x = Math.max(0, Math.min(1, xRatio)) * 300;
  const y = Math.max(0, Math.min(1, yRatio)) * 180;

  if (templateId === "horizontal-2") return y < 90 ? 0 : 1;
  if (templateId === "horizontal-3") return Math.min(2, Math.floor(y / 60));
  if (templateId === "horizontal-4") return Math.min(3, Math.floor(y / 45));
  if (templateId === "horizontal-5") {
    if (y < 30) return 0;
    if (y < 60) return 1;
    if (y < 120) return 2;
    if (y < 150) return 3;
    return 4;
  }
  if (templateId === "vertical-3") return Math.min(2, Math.floor(x / 100));
  if (templateId === "disc") return Math.hypot(x - 150, y - 90) <= 48 ? 1 : 0;
  if (templateId === "nordic") {
    const inOuter = (x >= 84 && x < 120) || (y >= 75 && y < 105);
    const inInner = (x >= 92 && x < 112) || (y >= 83 && y < 97);
    return inInner ? 2 : inOuter ? 1 : 0;
  }
  if (templateId === "cross") {
    return (x >= 128 && x < 172) || (y >= 66 && y < 114) ? 1 : 0;
  }
  if (templateId === "saltire" || templateId === "bordered-saltire") {
    const distance = Math.min(Math.abs(y - x * 0.6), Math.abs(y - (180 - x * 0.6)));
    if (templateId === "saltire" && distance <= 15) return 2;
    if (templateId === "bordered-saltire") {
      if (distance <= 9) return 3;
      if (distance <= 20) return 2;
    }
    return saltireFieldIndex(x, y);
  }
  if (templateId === "triangle-bands-2" || templateId === "triangle-bands-3") {
    const triangleLimit = 145 * (1 - Math.abs((2 * y) / 180 - 1));
    if (x <= triangleLimit) return templateId === "triangle-bands-2" ? 2 : 3;
    return templateId === "triangle-bands-2" ? (y < 90 ? 0 : 1) : Math.min(2, Math.floor(y / 60));
  }
  if (templateId === "canton-bands") {
    if (x < 120 && y < 90) return 2;
    return y < 90 ? 0 : 1;
  }
  if (templateId === "hoist-band-2") {
    if (x < 96) return 0;
    return y < 90 ? 1 : 2;
  }
  if (templateId === "hoist-band-3") {
    if (x < 78) return 0;
    return 1 + Math.min(2, Math.floor(y / 60));
  }
  if (templateId === "diagonal-2" || templateId === "diagonal-band") {
    const lineY = 180 - x * 0.6;
    const distance = Math.abs(y - lineY);
    if (templateId === "diagonal-band") {
      if (distance <= 9) return 3;
      if (distance <= 20) return 2;
    }
    return y < lineY ? 0 : 1;
  }
  if (templateId === "quartered") {
    return y < 90 ? (x < 150 ? 0 : 1) : x < 150 ? 2 : 3;
  }
  if (templateId === "diamond") {
    const inDiamond = Math.abs(x - 150) / 120 + Math.abs(y - 90) / 70 <= 1;
    if (!inDiamond) return 0;
    return Math.hypot(x - 150, y - 90) <= 34 ? 2 : 1;
  }
  if (templateId === "canton-stripes-9") {
    if (x < 100 && y < 100) {
      const inCross = (x >= 40 && x < 60) || (y >= 40 && y < 60);
      return inCross ? 10 : 9;
    }
    return Math.min(8, Math.floor(y / 20));
  }
  return 0;
}
