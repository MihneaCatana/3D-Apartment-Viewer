import { clone, uid, validatePlan, PlannerError } from "../model.ts";
import type { Appearance, Item, Plan } from "../model.ts";
export const materialPresets = [
  {
    id: "linen",
    name: "Natural linen",
    material: "fabric",
    color: "#c7b9a3",
    accentColor: "#e7dfd0",
  },
  {
    id: "boucle",
    name: "Ivory boucle",
    material: "fabric",
    color: "#d5cdbd",
    accentColor: "#ada491",
  },
  {
    id: "velvet",
    name: "Forest velvet",
    material: "fabric",
    color: "#35594e",
    accentColor: "#9fafa0",
  },
  {
    id: "leather",
    name: "Cognac leather",
    material: "fabric",
    color: "#9e5836",
    accentColor: "#563d30",
  },
  {
    id: "wood",
    name: "Natural oak",
    material: "wood",
    color: "#c5a277",
    accentColor: "#82644b",
  },
  {
    id: "walnut",
    name: "Smoked walnut",
    material: "wood",
    color: "#78553c",
    accentColor: "#b59675",
  },
  {
    id: "fabric",
    name: "Sage weave",
    material: "fabric",
    color: "#8da99d",
    accentColor: "#e6d6c1",
  },
  {
    id: "stone",
    name: "Warm marble",
    material: "stone",
    color: "#ddd8ce",
    accentColor: "#8d968f",
  },
  {
    id: "metal",
    name: "Brushed graphite",
    material: "metal",
    color: "#697b7e",
    accentColor: "#c9d0cc",
  },
  {
    id: "lacquer",
    name: "Ivory lacquer",
    material: "plain",
    color: "#e3dfd3",
    accentColor: "#b2b0a4",
  },
] as const;
export function planningCopy(item: Item) {
  if (item.locked)
    throw new PlannerError("Unlock this object before customizing it.");
  if (item.variant.fixed) {
    item.variant = {
      ...clone(item.variant),
      id: uid(),
      name: item.variant.name + " · custom",
      fixed: false,
    };
    delete item.variant.sku;
    delete item.variant.price;
    delete item.variant.currency;
  }
  item.appearance ||= {};
}
export function customizeItem(p: Plan, id: string) {
  const next = clone(p),
    item = next.items.find((i) => i.id === id);
  if (!item) throw new PlannerError("Select an object first.");
  planningCopy(item);
  return validatePlan(next);
}
export function applyMaterial(p: Plan, id: string, presetId: string) {
  const next = customizeItem(p, id),
    item = next.items.find((i) => i.id === id)!,
    preset = materialPresets.find((p) => p.id === presetId);
  if (!preset) throw new PlannerError("Choose an available material.");
  item.variant.color = preset.color;
  item.appearance = {
    ...item.appearance,
    material: preset.material,
    surfaceFinish: preset.id,
    accentColor: preset.accentColor,
  };
  return validatePlan(next);
}
export type CopiedLook = {
  color: string;
  material?: Appearance["material"];
  accentColor?: string;
  outlineColor?: string;
  surfaceFinish?: Appearance["surfaceFinish"];
  legColor?: string;
  legMaterial?: Appearance["legMaterial"];
  frontColor?: string;
  topColor?: string;
  hardwareColor?: string;
};
export function copyLook(item: Item): CopiedLook {
  return {
    color: item.variant.color,
    material: item.appearance?.material,
    accentColor: item.appearance?.accentColor,
    outlineColor: item.appearance?.outlineColor,
    surfaceFinish: item.appearance?.surfaceFinish,
    legColor: item.appearance?.legColor,
    legMaterial: item.appearance?.legMaterial,
    frontColor: item.appearance?.frontColor,
    topColor: item.appearance?.topColor,
    hardwareColor: item.appearance?.hardwareColor,
  };
}
export function pasteLook(p: Plan, ids: string[], look: CopiedLook) {
  const next = clone(p),
    items = next.items.filter((i) => ids.includes(i.id) && !i.locked);
  if (!items.length)
    throw new PlannerError(
      "Select an unlocked object to apply this appearance.",
    );
  for (const item of items) {
    planningCopy(item);
    item.variant.color = look.color;
    item.appearance = {
      ...item.appearance,
      material: look.material,
      accentColor: look.accentColor,
      outlineColor: look.outlineColor,
      surfaceFinish: look.surfaceFinish,
      legColor: look.legColor,
      legMaterial: look.legMaterial,
      frontColor: look.frontColor,
      topColor: look.topColor,
      hardwareColor: look.hardwareColor,
    };
  }
  return validatePlan(next);
}
export function appearanceSummary(item: Item) {
  if (!item.appearance) return "";
  return [
    item.appearance.surfaceFinish || item.appearance.material || "plain",
    item.variant.color,
    item.appearance.accentColor ? `accent ${item.appearance.accentColor}` : "",
    item.appearance.form && item.appearance.form !== "default"
      ? item.appearance.form
      : "",
    item.appearance.detailCount ? `details ${item.appearance.detailCount}` : "",
    item.appearance.headboard ? `headboard ${item.appearance.headboard}` : "",
    item.appearance.mirrored ? "mirrored" : "",
    item.appearance.legColor
      ? `legs ${item.appearance.legMaterial || "wood"} ${item.appearance.legColor}`
      : "",
    item.appearance.fixture ? `integrated ${item.appearance.fixture}` : "",
    item.appearance.topColor ? `top ${item.appearance.topColor}` : "",
    item.appearance.frontColor ? `front ${item.appearance.frontColor}` : "",
    item.appearance.hardwareColor
      ? `hardware ${item.appearance.hardwareColor}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
