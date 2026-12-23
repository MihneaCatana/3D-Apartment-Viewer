import * as T from "three";
import type { Builder } from "./parts.ts";
import { cushion } from "./upholstery.ts";

export const chair: Builder = (ctx) => {
  const { w, d, legs, wood, g, add, rod, rb, fabric } = ctx;
  legs(0.42);
  rb(w * 0.94, 0.055, d * 0.85, 0, 0.42, d * 0.03, wood, 0.025);
  cushion(ctx, w * 0.9, 0.09, d * 0.78, 0, 0.48, d * 0.048, fabric);
  for (const side of [-1, 1]) {
    const x = side * w * 0.36;
    rod(
      g,
      new T.Vector3(x, 0.41, -d * 0.366),
      new T.Vector3(x, 0.836, -d * 0.39),
      0.022,
      wood,
      0.017,
    );
  }
  // Bent plywood wraps around the sitter and leans away at the shoulders.
  const path = new T.Shape();
  path.moveTo(-w * 0.46, 0);
  path.quadraticCurveTo(0, d * 0.25, w * 0.46, 0);
  path.lineTo(w * 0.46, 0.018);
  path.quadraticCurveTo(0, d * 0.25 + 0.018, -w * 0.46, 0.018);
  path.closePath();
  const shell = new T.ExtrudeGeometry(path, {
    depth: 0.235,
    bevelSegments: 3,
    bevelSize: 0.006,
    bevelThickness: 0.006,
  });
  const back = add(g, shell, wood, 0, 0.633, -d * 0.29);
  back.rotation.x = -Math.PI / 2 - 0.095;
  const pad = cushion(
    ctx,
    w * 0.76,
    0.066,
    0.207,
    0,
    0.749,
    -d * 0.337,
    fabric,
  );
  pad.rotation.x = Math.PI / 2 - 0.095;
};

export const table: Builder = ({
  i,
  w,
  d,
  g,
  add,
  body,
  wood,
  legs,
  rb,
  chrome,
}) => {
  const round = i.appearance?.form === "ellipse";
  const top = new T.Shape();
  if (round)
    top.absellipse(
      0,
      0,
      w / 2 - 0.006,
      d / 2 - 0.006,
      0,
      Math.PI * 2,
      false,
      0,
    );
  else {
    const r =
      Math.min(w, d) * (i.appearance?.form === "rounded" ? 0.21 : 0.045);
    const x = w / 2 - r - 0.006,
      z = d / 2 - r - 0.006;
    for (const [a, b, t] of [
      [x, z, 0],
      [-x, z, 1],
      [-x, -z, 2],
      [x, -z, 3],
    ])
      top.absarc(a, b, r, (t * Math.PI) / 2, ((t + 1) * Math.PI) / 2, false);
  }
  const slab = add(
    g,
    new T.ExtrudeGeometry(top, {
      depth: 0.032,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 3,
      curveSegments: 18,
    }),
    body,
    0,
    0.715,
    0,
  );
  slab.rotation.x = -Math.PI / 2;
  if (round) {
    const radius = Math.min(w, d);
    const profile = [
      [0, 0],
      [0.34, 0],
      [0.34, 0.018],
      [0.32, 0.031],
      [0.14, 0.055],
      [0.095, 0.09],
      [0.074, 0.61],
      [0.12, 0.68],
      [0.24, 0.69],
      [0.24, 0.715],
      [0, 0.715],
    ];
    add(
      g,
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(radius * r, y)),
        48,
      ),
      wood,
      0,
      0,
      0,
    );
    return;
  }
  legs(0.718);
  for (const side of [-1, 1]) {
    rb(w * 0.76, 0.073, 0.026, 0, 0.675, side * d * 0.37, wood, 0.004);
    rb(0.026, 0.073, d * 0.74, side * w * 0.38, 0.675, 0, wood, 0.004);
  }
  if (i.typeId === "desk") {
    rb(w * 0.33, 0.117, d * 0.72, w * 0.18, 0.65, 0, body, 0.006);
    rb(w * 0.325, 0.105, 0.018, w * 0.18, 0.65, d * 0.38, body, 0.004);
    rb(0.108, 0.015, 0.029, w * 0.18, 0.66, d * 0.38 + 0.02, chrome, 0.005);
  }
};
