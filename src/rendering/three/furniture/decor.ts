import * as T from "three";
import type { Builder } from "./parts.ts";

export const rug: Builder = ({ i, g, w, d, rb, add, fabric, accent }) => {
  const round = i.shape === "round-rug";
  const count = i.appearance?.detailCount ?? 3;
  if (round) {
    add(
      g,
      new T.CylinderGeometry(0.5, 0.5, 0.012, 80),
      fabric,
      0,
      0.012,
      0,
    ).scale.set(w, 1, d);
    for (let j = 0; j < count; j++) {
      const radius = 0.46 - (0.16 * j) / count;
      const band = add(
        g,
        new T.RingGeometry(radius - 0.045 / count, radius, 80),
        accent,
        0,
        0.0195,
        0,
      );
      band.scale.set(w, d, 1);
      band.rotation.x = -Math.PI / 2;
    }
  } else {
    rb(w, 0.012, d, 0, 0.012, 0, fabric, 0.005);
    // Cut out the centre of each motif, keeping the woven ground visible.
    const motifs: T.Shape[] = [];
    const border = (
      x: number,
      y: number,
      rx: number,
      ry: number,
      diamond = false,
    ) => {
      const loop = (scale: number) =>
        (diamond
          ? [
              [0, 1],
              [1, 0],
              [0, -1],
              [-1, 0],
            ]
          : [
              [1, 1],
              [1, -1],
              [-1, -1],
              [-1, 1],
            ]
        ).map(
          ([a, b]) =>
            new T.Vector2(w * (x + a * rx * scale), d * (y + b * ry * scale)),
        );
      const shape = new T.Shape(loop(1));
      shape.holes.push(new T.Path(loop(diamond ? 0.83 : 0.97).reverse()));
      motifs.push(shape);
    };
    border(0, 0, 0.47, 0.46);
    border(0, 0, 0.433, 0.404);
    for (let k = 0; k < count; k++) {
      const x = 0.816 * ((k + 0.5) / count - 0.5);
      border(x, 0, 0.4 / count, 0.32, true);
      border(x, 0, 0.19 / count, 0.152, true);
    }
    add(g, new T.ShapeGeometry(motifs), accent, 0, 0.0195, 0).rotation.x =
      -Math.PI / 2;
  }
  g.children.forEach((o) => (o.castShadow = false));
};

export const landscape: Builder = ({
  g,
  w,
  d,
  rb,
  add,
  body,
  wood,
  accent,
  material,
}) => {
  const h = Math.min(0.96, w * 0.64),
    y = 1.56,
    edge = Math.min(0.024, w * 0.04);
  rb(w, h, d * 0.68, 0, y, -0.16 * d, wood, 0.004);
  rb(w - edge * 2, h - edge * 2, d * 0.15, 0, y, 0.19 * d, accent, 0.002);
  const width = w * 0.84,
    height = h * 0.76;
  const panel = (geo: T.BufferGeometry, m: T.Material, z: number) =>
    add(g, geo, m, 0, y, d * z).scale.set(width, height, 1);
  panel(new T.PlaneGeometry(), material("#e4c5a4"), 0.3);
  add(
    g,
    new T.CircleGeometry(height * 0.146, 56),
    material("#c56038"),
    w * 0.15,
    y + h * 0.118,
    d * 0.34,
  );
  const hill = (
    a: number,
    b: number,
    c: number,
    end: number,
    m: T.Material,
    z: number,
  ) => {
    const shape = new T.Shape();
    shape.moveTo(-0.5, a);
    shape.bezierCurveTo(-0.12, b, 0.15, c, 0.5, end);
    shape.lineTo(0.5, -0.5);
    shape.lineTo(-0.5, -0.5);
    panel(new T.ShapeGeometry(shape), m, z);
  };
  hill(0.21, 0.42, -0.45, 0.07, material("#b98562"), 0.38);
  hill(-0.18, -0.34, 0.27, 0.12, material("#919477"), 0.42);
  hill(-0.08, 0.04, -0.48, -0.22, body, 0.47);
};

export const clock: Builder = ({ g, w, d, add, rb, body, accent, wood }) => {
  const r = Math.min(w / 2, 0.45),
    y = 1.64;
  add(
    g,
    new T.CylinderGeometry(r, r, 0.64 * d, 64),
    body,
    0,
    y,
    -0.18 * d,
  ).rotation.x = Math.PI / 2;
  add(g, new T.CircleGeometry(r * 0.9, 64), accent, 0, y, 0.17 * d);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    rb(
      r * 0.026,
      r * (k % 3 ? 0.08 : 0.14),
      0.006,
      r * 0.76 * Math.sin(a),
      y + r * 0.76 * Math.cos(a),
      d * 0.22,
      body,
      0.002,
    ).rotation.z = -a;
  }
  for (const [a, len, z] of [
    [-1.08, 0.49, 0.3],
    [1.04, 0.68, 0.39],
  ]) {
    rb(
      0.034 * r,
      r * len,
      0.006,
      (r * len * Math.sin(a)) / 2,
      y + (r * len * Math.cos(a)) / 2,
      d * z,
      body,
      0.002,
    ).rotation.z = -a;
  }
  add(g, new T.CircleGeometry(0.06 * r, 24), wood, 0, y, d * 0.49);
};

export const lamp: Builder = ({ g, w, d, add, material, fabric, accent }) => {
  const r = Math.min(w, d) / 2,
    brass = material("#ba935a", "metal");
  const cylinder = (
    top: number,
    bottom: number,
    h: number,
    y: number,
    m: T.Material,
    open = false,
  ) => add(g, new T.CylinderGeometry(top, bottom, h, 56, 1, open), m, 0, y, 0);
  cylinder(r * 0.64, r * 0.7, 0.042, 0.021, brass);
  cylinder(0.013, 0.013, 1.42, 0.74, brass);
  cylinder(0.036, 0.024, 0.094, 1.375, brass);
  cylinder(r * 0.76, r, 0.32, 1.48, fabric, true);

  cylinder(r * 0.98, r * 0.99, 0.012, 1.325, accent);
  cylinder(r * 0.765, r * 0.77, 0.012, 1.636, accent);
  for (const [radius, y] of [
    [r, 1.32],
    [r * 0.76, 1.64],
  ])
    add(
      g,
      new T.TorusGeometry(radius, 0.004, 6, 56),
      brass,
      0,
      y,
      0,
    ).rotation.x = Math.PI / 2;
};

export const plant: Builder = ({ g, w, d, i, add, rod, material }) => {
  const size = Math.min(w, d),
    r = size * 0.236;
  const pot = material(i.appearance?.accentColor ?? "#e8e1d4", "ceramic");
  add(g, new T.CylinderGeometry(r, r * 0.74, 0.36, 48), pot, 0, 0.18, 0);
  add(g, new T.TorusGeometry(r, 0.01, 8, 56), pot, 0, 0.36, 0).rotation.x =
    Math.PI / 2;
  add(
    g,
    new T.CircleGeometry(0.96 * r, 48),
    material("#48362b"),
    0,
    0.364,
    0,
  ).rotation.x = -Math.PI / 2;
  const n = i.appearance?.detailCount ?? 8;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4,
      t = (k + 0.5) / n;
    const green = material(
      "#" +
        new T.Color(i.variant.color)
          .multiplyScalar(0.64 + (0.72 * (k % 4)) / 3)
          .getHexString(),
      "leaf",
    );
    const origin = new T.Vector3(0, 0.35, 0);
    const base = new T.Vector3(size * (0.22 - 0.18 * t), 0.55 + 0.58 * t, 0);
    rod(
      g,
      origin,
      base.clone().applyAxisAngle(new T.Vector3(0, 1, 0), a),
      0.007,
      green,
      0.004,
    );
    const geo = new T.PlaneGeometry(1, 1, 6, 16),
      pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const u = pos.getY(j) + 0.5,
        v = pos.getX(j) * 2;
      const width = Math.sin(Math.PI * u) ** 0.65;
      pos.setXYZ(
        j,
        size * (0.27 - 0.1 * t) * u,
        0.48 * u - 0.48 * (1 - t) * u * u + 0.04 * width * Math.abs(v),
        size * 0.145 * width * v,
      );
    }
    geo.computeVertexNormals();
    const leaf = add(g, geo, green, 0, base.y, 0);
    leaf.position.x = base.x * Math.cos(a);
    leaf.position.z = -base.x * Math.sin(a);
    leaf.rotation.y = a;
  }
};
