import * as T from "three";
import type { Builder } from "./parts.ts";

export const shelf: Builder = ({ w, d, i, rb, body, material }) => {
  const double = i.typeId === "gondola";
  const levels = i.appearance?.detailCount || 5;
  const depth = double ? d / 2 : d;
  rb(w, 1.8, 0.022, 0, 0.925, double ? 0 : -d / 2 + 0.011, body, 0.003);
  for (const sign of [-1, 1])
    rb(0.026, 1.83, d, sign * (w / 2 - 0.013), 0.915, 0, body, 0.004);
  for (let k = 0; k <= levels; k++) {
    const y = 0.08 + (1.74 * k) / levels;
    rb(w - 0.048, 0.025, d, 0, y, 0, body, 0.003);
    if (k === levels) continue;
    for (const side of double ? [-1, 1] : [1]) {
      const count = 4 + (k % 3);
      const start = (k % 2 ? -0.4 : 0.07) * w;
      for (let j = 0; j < count; j++) {
        const h = Math.min(1.35 / levels, 0.17 + 0.018 * ((j * 3 + k) % 5));
        const cover = material(
          ["#857660", "#b46745", "#e4d7b8", "#48605c", "#a59b80"][(k + j) % 5],
        );
        rb(
          w * 0.047,
          h,
          depth * 0.53,
          start + j * w * 0.05,
          y + 0.012 + h / 2,
          (side * d) / 2 - side * depth * 0.38,
          cover,
          0.004,
        );
      }
    }
  }
};

export const rack: Builder = ({ i, w, d, g, rod, chrome, rb, wood, add }) => {
  for (const x of [-w * 0.455, w * 0.455]) {
    rb(0.046, 0.044, d, x, 0.022, 0, chrome, 0.008);
    rod(g, new T.Vector3(x, 0.04, 0), new T.Vector3(x, 1.61, 0), 0.018, chrome);
  }
  rb(w, 0.035, 0.035, 0, 1.61, 0, chrome);
  const count = i.appearance?.detailCount ?? 6;
  for (let k = 0; k < count; k++) {
    const x = w * 0.72 * ((k + 0.5) / count - 0.5);
    const neck = new T.Vector3(x, 1.52, 0);
    const span = Math.min(0.205, d * 0.43);
    for (const side of [-1, 1])
      rod(g, neck, new T.Vector3(x, 1.435, side * span), 0.014, wood, 0.008);
    rod(
      g,
      new T.Vector3(x, 1.435, -span),
      new T.Vector3(x, 1.435, span),
      0.006,
      wood,
    );
    const hook = add(
      g,
      new T.TorusGeometry(0.032, 0.003, 6, 24, Math.PI * 1.54),
      chrome,
      x,
      1.612,
      0,
    );
    hook.rotation.y = Math.PI / 2;
    rod(g, neck, new T.Vector3(x, 1.58, 0), 0.003, chrome);
  }
  rb(w * 0.89, 0.035, d * 0.85, 0, 0.145, 0, wood, 0.005);
};

export const basket: Builder = ({ w, d, rb, chrome, body }) => {
  rb(w, 0.054, d, 0, 0.027, 0, body);
  for (const side of [-1, 1]) {
    for (let k = 0; k <= 10; k++) {
      const t = (k / 10 - 0.5) * 0.97;
      rb(0.009, 0.645, 0.009, w * t, 0.35, side * d * 0.485, chrome, 0.002);
      rb(0.009, 0.645, 0.009, side * w * 0.485, 0.35, d * t, chrome, 0.002);
    }
    for (const y of [0.26, 0.47, 0.67]) {
      rb(w, 0.016, 0.016, 0, y, side * d * 0.485, chrome, 0.005);
      rb(0.016, 0.016, d, side * w * 0.485, y, 0, chrome, 0.005);
    }
  }
};
