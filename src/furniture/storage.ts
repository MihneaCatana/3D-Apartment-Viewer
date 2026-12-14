import * as T from "three";
import type { Builder } from "./parts.ts";
export const cabinet: Builder = ({
  i,
  g,
  w,
  d,
  rb,
  body,
  ceramic,
  dark,
  rod,
  chrome,
  material,
  oval,
  top,
  bowl,
  tap,
  add,
}) => {
  const tall = i.typeId === "wardrobe" || i.shape === "fridge";
  const h = tall ? (i.typeId === "wardrobe" ? 2.1 : 1.85) : 0.88;
  rb(w * 0.94, 0.12, d * 0.83, 0, 0.06, -d * 0.04, dark, 0.006);
  rb(w, h - 0.12, d - 0.067, 0, (h + 0.12) / 2, -0.0335, body, 0.006);
  const face = d / 2 - 0.055;
  const pull = (x: number, y: number, length: number, vertical = false) => {
    const dx = vertical ? 0 : length / 2,
      dy = vertical ? length / 2 : 0;
    for (const sign of [-1, 1])
      rb(
        0.012,
        0.012,
        0.033,
        x + sign * dx,
        y + sign * dy,
        face + 0.026,
        chrome,
        0.003,
      );
    rod(
      g,
      new T.Vector3(x - dx, y - dy, face + 0.042),
      new T.Vector3(x + dx, y + dy, face + 0.042),
      0.008,
      chrome,
    );
  };
  const n =
    i.appearance?.detailCount || Math.max(1, Math.min(32, Math.round(w / 0.6)));
  if (i.shape === "fridge") {
    for (const [height, y] of [
      [0.55, 0.397],
      [h - 0.69, (h + 0.68) / 2],
    ]) {
      rb(w - 0.006, height, 0.026, 0, y, face, body, 0.012);
      pull(-w * 0.39, y, 0.32, true);
    }
  } else if (i.shape === "oven" || i.shape === "dishwasher") {
    rb(w - 0.005, h - 0.13, 0.024, 0, (h + 0.12) / 2, face, body, 0.006);
  } else {
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.5) / n - 0.5) * w;
      rb(w / n - 0.005, h - 0.13, 0.024, x, (h + 0.12) / 2, face, body, 0.003);
      if (tall) pull(x + (((k % 2 ? -1 : 1) * w) / n) * 0.36, 1.04, 0.36, true);
      else pull(x, h - 0.087, Math.min((w / n) * 0.45, 0.165));
    }
  }
  if (i.shape === "oven") {
    rb(w * 0.9, 0.48, 0.03, 0, 0.4, face + 0.025, dark, 0.02);
    rb(
      w * 0.73,
      0.32,
      0.015,
      0,
      0.4,
      face + 0.045,
      material("#141d20", "metal"),
      0.012,
    );
    rb(w * 0.66, 0.025, 0.04, 0, 0.65, face + 0.056, chrome);
    for (const x of [-w * 0.25, w * 0.25])
      oval(g, 0.05, 0.05, 0.03, x, 0.77, face + 0.04, chrome);
  } else if (i.shape === "dishwasher") {
    rb(w * 0.95, 0.11, 0.025, 0, 0.79, face + 0.025, chrome);
    rb(0.12, 0.025, 0.01, w * 0.2, 0.81, face + 0.045, dark);
  } else if (!tall) rb(w, 0.04, d, 0, h + 0.02, 0, top, 0.008);
  const fixture =
    i.shape === "hob"
      ? "hob"
      : i.typeId === "kitchen-sink"
        ? "sink"
        : i.appearance?.fixture;
  if (fixture === "sink" || fixture === "basin") {
    bowl(
      g,
      w * 0.72,
      d * 0.68,
      h + 0.041,
      fixture === "sink" ? chrome : ceramic,
    );
    const drainHeight = h + 0.042 + Math.min(w * 0.72, d * 0.68) * 0.011;
    add(
      g,
      new T.CylinderGeometry(0.026, 0.026, 0.003, 24),
      dark,
      0,
      drainHeight,
      0,
    );
    add(
      g,
      new T.CylinderGeometry(0.021, 0.021, 0.003, 24),
      chrome,
      0,
      drainHeight + 0.001,
      0,
    );
    tap(h + 0.04, -d * 0.4);
  }
  if (fixture === "hob") {
    rb(w * 0.87, 0.018, d * 0.8, 0, h + 0.055, 0, dark, 0.012);
    for (const x of [-w * 0.22, w * 0.22])
      for (const z of [-d * 0.2, d * 0.2]) {
        const ring = add(
          g,
          new T.TorusGeometry(Math.min(w, d) * 0.115, 0.004, 8, 40),
          chrome,
          x,
          h + 0.069,
          z,
        );
        ring.rotation.x = -Math.PI / 2;
      }
  }
};
