import { clone } from "../plan/model.ts";
import type { Plan } from "../plan/model.ts";
import { materialPresets, planningCopy } from "../plan/items/appearance.ts";

export function applyBedEdit(p: Plan, id: string, action: string, value?: string) {
  const i = p.items.find((q) => q.id === id);
  if (!i || i.shape !== "bed") throw Error("Select a bed first.");
  if (i.locked) throw Error("Unlock the bed in 2D before editing it.");
  if (action === "customize") { planningCopy(i); return; }
  if (i.variant.fixed) throw Error("Create a custom copy first.");
  i.appearance ||= {};
  if (action === "preset") {
    const preset = materialPresets.find((q) => q.id === value);
    if (!preset) throw Error("Choose a finish.");
    i.variant.color = preset.color; i.appearance.material = preset.material;
    i.appearance.surfaceFinish = preset.id; i.appearance.accentColor = preset.accentColor;
  } else if (action === "color") i.variant.color = String(value);
  else if (action === "accentColor" || action === "legColor") i.appearance[action] = String(value);
  else if (action === "legMaterial") i.appearance.legMaterial = value as "wood" | "metal";
  else if (action === "headboard") i.appearance.headboard = value as "plain" | "channel" | "tufted";
  else if (action === "pillows") i.appearance.detailCount = Number(value);
  else if (action === "saveA" || action === "saveB") {
    i.bedChoices ||= {};
    i.bedChoices[action === "saveA" ? "A" : "B"] = { color: i.variant.color, appearance: clone(i.appearance) };
  } else if (action === "applyA" || action === "applyB") {
    const choice = i.bedChoices?.[action === "applyA" ? "A" : "B"];
    if (!choice) throw Error("Save this option first.");
    i.variant.color = choice.color; i.appearance = clone(choice.appearance);
  } else throw Error("Unknown bed setting.");
}
