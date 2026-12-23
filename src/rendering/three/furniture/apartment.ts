import * as T from "three";
import type { ApartmentShape } from "../../../plan/items/apartment-furniture.ts";
import type { Builder, Parts } from "./parts.ts";
import { cushion } from "./upholstery.ts";

const upholstered: Builder = (ctx) => {
  const { w, d, legs, rb, fabric, wood, accent, i } = ctx;
  if (i.shape === "armchair") {
    legs(0.16);
    rb(w, 0.21, d, 0, 0.24, 0, fabric, 0.075);
    rb(w, 0.64, d * 0.22, 0, 0.54, -d * 0.38, fabric, 0.09).rotation.x = -0.1;
    cushion(ctx, w * 0.72, 0.16, d * 0.72, 0, 0.41, d * 0.116, fabric);
    cushion(
      ctx,
      w * 0.74,
      0.19,
      0.48,
      0,
      0.654,
      -d * 0.21,
      fabric,
      true,
    ).rotation.x = Math.PI / 2 - 0.17;
    for (const sign of [-1, 1])
      rb(
        w * 0.15,
        0.39,
        d * 0.86,
        sign * w * 0.425,
        0.44,
        d * 0.048,
        fabric,
        0.063,
      );
    cushion(
      ctx,
      w * 0.48,
      0.18,
      d * 0.18,
      0,
      0.554,
      -d * 0.008,
      accent,
      true,
    ).rotation.z = 0.055;
  } else {
    const bench = i.shape === "bench";
    const base = bench ? 0.325 : 0.135;
    legs(base);
    rb(w * 0.97, 0.075, d * 0.96, 0, base, 0, wood, 0.014);
    if (bench) rb(w * 0.93, 0.027, d * 0.82, 0, 0.125, 0, wood, 0.008);
    else rb(w, 0.155, d, 0, 0.225, 0, fabric, 0.055);
    cushion(
      ctx,
      w,
      bench ? 0.125 : 0.155,
      d,
      0,
      bench ? 0.42 : 0.365,
      0,
      fabric,
    );
  }
};

function disc(
  ctx: Parts,
  width: number,
  depth: number,
  y: number,
  h: number,
  m: T.Material,
  ratio = 1,
) {
  ctx
    .add(ctx.g, new T.CylinderGeometry(1, ratio, h, 48), m, 0, y, 0)
    .scale.set(width / 2, 1, depth / 2);
}
const pedestal: Builder = (ctx) => {
  const { i, w, d, body, wood, chrome, fabric } = ctx;
  const stool = i.shape === "bar-stool";
  const height = stool ? 0.65 : i.shape === "round-dining" ? 0.755 : 0.51;
  if (stool) {
    disc(ctx, w * 0.83, d * 0.83, 0.018, 0.036, chrome);
    disc(ctx, 0.065, 0.065, 0.31, 0.57, chrome);
    const rest = ctx.add(
      ctx.g,
      new T.TorusGeometry(Math.min(w, d) * 0.33, 0.012, 10, 40),
      chrome,
      0,
      0.215,
      0,
    );
    rest.rotation.x = Math.PI / 2;
    ctx.rb(w * 0.66, 0.02, 0.02, 0, 0.215, 0, chrome);
    disc(ctx, w * 0.9, d * 0.9, 0.595, 0.05, wood);
    ctx.oval(ctx.g, w, 0.125, d, 0, height, 0, fabric);
  } else {
    disc(ctx, w * 0.58, d * 0.58, 0.018, 0.036, body);
    disc(
      ctx,
      w * 0.27,
      d * 0.27,
      height / 2 - 0.005,
      height - 0.075,
      body,
      1.48,
    );
    disc(ctx, w * 0.94, d * 0.94, height - 0.054, 0.026, wood);
    disc(ctx, w, d, height - 0.02, 0.04, body);
  }
};
const occasional: Builder = ({ i, w, d, body, wood, legs, rb }) => {
  const hall = i.shape === "console",
    h = hall ? 0.8 : 0.4;
  legs(h - 0.045);
  rb(w, 0.052, d, 0, h - 0.026, 0, body, 0.024);
  rb(w * 0.87, 0.028, d * 0.83, 0, h * 0.36, 0, wood, 0.01);
  if (hall) {
    rb(w * 0.88, 0.12, d * 0.83, 0, h - 0.11, 0, body, 0.012);
    for (const side of [-1, 1])
      rb(
        w * 0.17,
        0.018,
        0.024,
        side * w * 0.22,
        h - 0.11,
        d * 0.43,
        wood,
        0.006,
      );
  }
};

function storage(h: number, rows: number, cols: number): Builder {
  return ({ i, w, d, legs, rb, body, wood, dark, chrome, top, material }) => {
    const island = i.shape === "island",
      tv = i.shape === "tv-unit";
    const base = island ? 0.08 : 0.135;
    if (island) rb(w * 0.86, base, d * 0.72, 0, base / 2, 0, dark);
    else legs(base);
    const height = h - base - 0.04;
    const depth = d * (island ? 0.75 : 0.9);
    rb(w * 0.965, height, depth, 0, base + height / 2, -d * 0.025, body, 0.009);
    rb(w, 0.04, d, 0, h - 0.02, 0, island ? top : body, 0.012);
    const cell = (w * 0.95) / cols,
      row = height / rows,
      z = depth / 2 - d * 0.025;
    for (let x = 0; x < cols; x++)
      for (let y = 0; y < rows; y++) {
        const cx = (x - (cols - 1) / 2) * cell,
          cy = base + (y + 0.5) * row;
        rb(cell - 0.008, row - 0.009, 0.018, cx, cy, z + 0.01, body, 0.005);
        rb(
          Math.min(0.15, cell * 0.4),
          0.014,
          0.024,
          cx,
          cy + row * 0.28,
          z + 0.029,
          chrome,
          0.005,
        );
      }
    if (tv) {
      const screen = Math.min(w * 0.82, 1.62),
        tall = (screen * 9) / 16;
      rb(screen * 0.38, 0.015, d * 0.48, 0, h + 0.008, 0, dark);
      rb(screen * 0.08, 0.14, 0.035, 0, h + 0.07, 0, dark);
      rb(screen, tall, 0.044, 0, h + 0.11 + tall / 2, 0, dark, 0.014);
      rb(
        screen - 0.025,
        tall - 0.025,
        0.006,
        0,
        h + 0.11 + tall / 2,
        0.024,
        material("#192731", "metal"),
        0.003,
      );
    }
    if (i.shape === "sideboard") {
      for (let n = 0; n < cols; n++)
        for (let j = 0; j < 9; j++)
          rb(
            cell * 0.038,
            height * 0.78,
            0.012,
            cell * (n - cols / 2 + (j + 1) / 10),
            base + height * 0.46,
            z + 0.021,
            wood,
            0.005,
          );
    }
  };
}

const bookcase: Builder = ({ w, d, rb, body, material }) => {
  const height = 1.86;
  for (const side of [-1, 1])
    rb(0.03, height, d, (side * (w - 0.03)) / 2, height / 2, 0, body, 0.005);
  rb(w - 0.06, height, 0.016, 0, height / 2, -d * 0.46, body, 0.003);
  const step = (height - 0.09) / 5;
  for (let n = 0; n <= 5; n++)
    rb(w, 0.03, d, 0, 0.075 + n * step, 0, body, 0.004);
  const colors = ["#9c5035", "#bba687", "#46675c", "#eee4ce", "#34464b"];
  for (let shelf = 0; shelf < 5; shelf++) {
    for (let j = 0; j < 5 + (shelf % 3); j++) {
      const h = 0.2 + ((shelf + j * 3) % 5) * 0.022;
      const x = (shelf % 2 ? -1 : 1) * (0.5 * w - 0.07 - j * 0.054);
      if (Math.abs(x) > w / 2 - 0.05) continue;
      rb(
        0.05,
        h,
        d * 0.68,
        x,
        0.09 + shelf * step + h / 2,
        0,
        material(colors[(shelf + j) % 5]),
        0.004,
      );
    }
  }
};
const swivel: Builder = (ctx) => {
  const { g, w, d, rod, rb, fabric, dark, chrome } = ctx;
  for (let n = 0; n < 5; n++) {
    const a = (2 * Math.PI * n) / 5,
      x = Math.sin(a) * w * 0.4,
      z = Math.cos(a) * d * 0.4;
    rod(
      g,
      new T.Vector3(0, 0.14, 0),
      new T.Vector3(x, 0.074, z),
      0.029,
      dark,
      0.017,
    );
    ctx.oval(g, 0.078, 0.082, 0.078, x, 0.041, z, dark);
  }
  disc(ctx, 0.07, 0.07, 0.265, 0.36, chrome);
  rb(w * 0.65, 0.05, d * 0.61, 0, 0.43, 0, dark);
  cushion(ctx, w * 0.82, 0.105, d * 0.76, 0, 0.505, d * 0.045, fabric);
  rb(w * 0.76, 0.62, 0.082, 0, 0.788, -d * 0.37, dark, 0.04).rotation.x = -0.12;
  cushion(ctx, w * 0.73, 0.078, 0.53, 0, 0.796, -d * 0.293, fabric).rotation.x =
    Math.PI / 2 - 0.12;
  for (const sign of [-1, 1]) {
    rb(0.035, 0.255, 0.06, w * 0.433 * sign, 0.56, 0, dark);
    rb(0.07, 0.05, d * 0.54, w * 0.433 * sign, 0.7, 0, dark);
  }
};

export const apartmentModels: Record<ApartmentShape, Builder> = {
  armchair: upholstered,
  ottoman: upholstered,
  bench: upholstered,
  "coffee-table": occasional,
  console: occasional,
  "side-table": pedestal,
  "round-dining": pedestal,
  "bar-stool": pedestal,
  "swivel-chair": swivel,
  bookcase,
  "tv-unit": storage(0.49, 1, 3),
  nightstand: storage(0.55, 2, 1),
  dresser: storage(0.91, 3, 2),
  sideboard: storage(0.81, 1, 3),
  "shoe-cabinet": storage(1.12, 3, 1),
  island: storage(0.92, 3, 3),
};
