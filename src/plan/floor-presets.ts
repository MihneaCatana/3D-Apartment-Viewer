import type { Flooring } from "./model.ts";

export const floorPresets: { id: string; name: string; floor: Flooring }[] = [
  {
    id: "oak",
    name: "Natural oak",
    floor: {
      material: "wood",
      color: "#d8c09c",
      secondaryColor: "#ad9577",
      rotation: 0,
      scale: 1,
    },
  },
  {
    id: "herringbone",
    name: "Herringbone",
    floor: {
      material: "herringbone",
      color: "#d5c3a7",
      secondaryColor: "#b6a185",
      rotation: 45,
      scale: 1,
    },
  },
  {
    id: "tile",
    name: "Porcelain tile",
    floor: {
      material: "tile",
      color: "#dfdfd7",
      secondaryColor: "#f7f5ee",
      rotation: 0,
      scale: 1,
    },
  },
  {
    id: "stone",
    name: "Light stone",
    floor: {
      material: "stone",
      color: "#ddd9ce",
      secondaryColor: "#aaa79e",
      rotation: 0,
      scale: 1,
    },
  },
  {
    id: "carpet",
    name: "Soft carpet",
    floor: {
      material: "carpet",
      color: "#b9c1b2",
      secondaryColor: "#8f9d88",
      rotation: 0,
      scale: 1,
    },
  },
  {
    id: "concrete",
    name: "Concrete",
    floor: {
      material: "concrete",
      color: "#c8c8bf",
      secondaryColor: "#a6a69f",
      rotation: 0,
      scale: 1,
    },
  },
];
