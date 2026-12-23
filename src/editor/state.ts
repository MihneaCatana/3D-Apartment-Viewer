import type { ItemType, Plan } from "../plan/model.ts";

export type EditorState = {
  catalog: ItemType[];
  plan: Plan;
  selected: string[];
  tool: string;
  collection: "Shop" | "Home";
  search: string;
  category: string;
  activeType: string;
  activeVariant: string;
  tab: string;
  grid: number;
  snap: boolean;
  labels: boolean;
  canUndo: boolean;
  canRedo: boolean;
  selectionScope: string;
  repeatPlacement: boolean;
  panelOpen: boolean;
  wallThickness: number;
  objectSection: "transform" | "appearance";
  hasCopiedLook: boolean;
};
