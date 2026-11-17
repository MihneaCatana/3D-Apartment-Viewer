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
export const floorId = (id: string) =>
  "floor-" +
  Array.from(id)
    .map((c) => c.codePointAt(0)!.toString(16))
    .join("-");
/** Inline, physical-scale floor finishes stay clipped by their room polygon in every export. */
export function floorPattern(id: string, f: Flooring, origin = { x: 0, y: 0 }) {
  let width = 1200,
    height = 360,
    detail = "";
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    opacity = 1,
  ) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" fill-opacity="${opacity}"/>`;
  if (f.material === "wood") {
    detail = `<path d="M0 0H1200V360H0ZM0 180H1200M360 0V180M950 180V360" fill="none" stroke="${f.secondaryColor}" stroke-width="5" stroke-opacity=".55"/><path d="M0 65C300 45 700 80 1200 55M0 115C350 100 800 140 1200 115M0 245C300 235 800 270 1200 240M0 300C300 280 800 320 1200 300" fill="none" stroke="${f.secondaryColor}" stroke-width="2.5" stroke-opacity=".14"/>`;
  } else if (f.material === "herringbone") {
    width = height = 1280;
    for (let i = -2; i <= 4; i++)
      for (let j = -12; j <= 12; j++) {
        const x = (i * 4 + j) * 160,
          y = (i * 4 - j) * 160;
        for (const [px, py, w, h] of [
          [x, y, 640, 160],
          [x + 640, y, 160, 640],
        ])
          if (px < 1280 && py < 1280 && px + w > 0 && py + h > 0)
            detail += `<rect x="${px}" y="${py}" width="${w}" height="${h}" fill="${f.color}" stroke="${f.secondaryColor}" stroke-opacity=".55" stroke-width="4"/>`;
      }
  } else if (f.material === "tile") {
    width = height = 600;
    detail = `<path d="M0 600V0H600" fill="none" stroke="${f.secondaryColor}" stroke-width="10"/>${rect(12, 12, 576, 576, "#ffffff", 0.035)}`;
  } else if (f.material === "stone") {
    width = height = 1400;
    detail = `<path d="M-100 80C250 270 390 105 600 420S1100 780 1500 1050M-80 900C420 600 600 900 1050 1420M650 -70C470 180 900 240 1000 600" fill="none" stroke="${f.secondaryColor}" stroke-opacity=".16" stroke-width="6"/><path d="M-100 100C250 290 390 125 600 440S1100 800 1500 1070" fill="none" stroke="white" stroke-opacity=".3" stroke-width="10"/>`;
  } else if (f.material === "carpet") {
    width = height = 30;
    detail = `<path d="M0 8H30M0 23H30M8 0V30M23 0V30" stroke="${f.secondaryColor}" stroke-opacity=".1" stroke-width="1.5"/>`;
  } else {
    width = height = 900;
    detail = `<path d="M0 200Q300 50 900 330M0 650Q500 400 900 600" fill="none" stroke="${f.secondaryColor}" stroke-opacity=".1" stroke-width="80"/><circle cx="230" cy="440" r="7" fill="${f.secondaryColor}" opacity=".18"/><circle cx="650" cy="120" r="5" fill="white" opacity=".3"/>`;
  }
  return `<pattern id="${floorId(id)}" x="${origin.x}" y="${origin.y}" width="${width * f.scale}" height="${height * f.scale}" viewBox="0 0 ${width} ${height}" patternUnits="userSpaceOnUse" patternTransform="rotate(${f.rotation} ${origin.x} ${origin.y})">${rect(0, 0, width, height, f.color)}${detail}</pattern>`;
}
export function floorSwatch(id: string, f: Flooring) {
  return `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${floorPattern("swatch-" + id, f)}</defs><rect width="1600" height="1000" fill="url(#${floorId("swatch-" + id)})"/></svg>`;
}
