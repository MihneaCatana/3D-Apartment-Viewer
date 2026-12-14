import * as T from "three";
import type { Builder, Parts } from "./parts.ts";

// Crown both faces and pinch the perimeter where the two fabric panels meet.
// Work in normalized coordinates so the same panel can be a seat or a pillow.
export function cushion(
  { g, add }: Parts,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  m: T.Material,
  soft = false,
) {
  w = Math.max(0.005, w);
  const segments = soft ? 32 : 22;
  const geo = new T.BoxGeometry(2, 2, 2, segments, 10, segments);
  const uv = geo.attributes.uv;
  const phase = x * 11 + z * 13;
  const crease = (u: number, t: number) =>
    Math.sin(33 * u + phase + 5 * t) * Math.sin(12 * u - t * 5 + phase);

  const pos = geo.attributes.position;
  const p = soft ? 4 : 8;
  function surface(u: number, v: number, t: number) {
    const r = (u ** p + v ** p + t ** p) ** (-1 / p);
    const edge = 1 - 0.032 * Math.abs(v * r);
    return new T.Vector3(
      (u * r * w * edge) / 2,
      (v * r * h) / 2,
      (t * r * d * edge) / 2,
    );
  }
  for (let k = 0; k < pos.count; k++) {
    const u = pos.getX(k),
      v = pos.getY(k),
      t = pos.getZ(k);
    const a = surface(u, v, t);
    const edge = Math.max(Math.abs((a.x * 2) / w), Math.abs((a.z * 2) / d));
    const ripple =
      (soft ? 0.006 : 0.002) *
      edge ** 4 *
      (crease((a.x * 2) / w, (a.z * 2) / d) +
        crease((a.z * 2) / d, (-a.x * 2) / w));
    a.y += ripple * v;
    if (soft) a.y -= Math.sign(v) * 0.009 * Math.exp(-17 * (u * u + t * t));
    const normal = geo.attributes.normal;
    const side = Math.abs(normal.getX(k)) > 0.5;
    const top = Math.abs(normal.getY(k)) > 0.5;
    uv.setXY(
      k,
      uv.getX(k) * (side ? d : w) + x,
      uv.getY(k) * (top ? d : h) + z,
    );
    pos.setXYZ(k, a.x, a.y, a.z);
    // Smooth normals from the implicit superellipsoid across box face boundaries.
    const n = new T.Vector3(
      ((2 * a.x) / w) ** (p - 1) / w,
      ((2 * a.y) / h) ** (p - 1) / h,
      ((2 * a.z) / d) ** (p - 1) / d,
    ).normalize();
    geo.attributes.normal.setXYZ(k, n.x, n.y, n.z);
  }
  // Preserve smooth corner normals while adding wrinkles on the broad panels.
  const smooth = geo.attributes.normal.clone();
  geo.computeVertexNormals();
  for (let k = 0; k < pos.count; k++) {
    if (Math.abs(smooth.getY(k)) < 0.96)
      geo.attributes.normal.setXYZ(
        k,
        smooth.getX(k),
        smooth.getY(k),
        smooth.getZ(k),
      );
  }
  const mesh = add(g, geo, m, x, y, z);
  const loop = Array.from({ length: 64 }, (_, k) => {
    const angle = (k * Math.PI) / 32;
    return surface(Math.cos(angle), 0, Math.sin(angle));
  });
  const seam = new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(loop, true), 80, 0.003, 5, true),
    m,
  );
  mesh.add(seam);
  return mesh;
}

export const sofa: Builder = (ctx) => {
  const { i, w, d, rb, accent, fabric, leg } = ctx;
  const chaise = i.appearance?.form?.startsWith("chaise");
  const left = i.appearance?.form === "chaise-left";
  const n = i.appearance?.detailCount || 3;
  const arm = Math.min(0.16, w * 0.09),
    span = (w - 2 * arm) / n;
  const front = chaise ? 0.25 : 0.47;
  const center = ((front - 0.48) * d) / 2;
  const depth = (front + 0.48) * d;
  for (const x of [-w * 0.4, w * 0.4]) {
    leg(x, -d * 0.36, 0.16);
    leg(x, (front - 0.09) * d, 0.16);
    rb(
      arm,
      0.44,
      depth,
      (Math.sign(x) * (w - arm)) / 2,
      0.45,
      center,
      fabric,
      0.065,
    );
  }
  rb(w * 0.98, 0.18, depth, 0, 0.235, center, fabric, 0.05);
  rb(w * 0.97, 0.53, d * 0.15, 0, 0.57, -d * 0.41, fabric, 0.065);
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * span;
    const long = chaise && k === (left ? 0 : n - 1);
    if (long) {
      rb(span, 0.18, d * 0.36, x, 0.235, d * 0.3, fabric, 0.045);
      leg(x, d * 0.4, 0.16);
    }
    const end = long ? 0.48 : front;
    cushion(
      ctx,
      span - 0.006,
      0.18,
      (end + 0.31) * d,
      x,
      0.405,
      ((end - 0.31) * d) / 2,
      fabric,
    );
    const back = cushion(
      ctx,
      span - 0.004,
      0.22,
      0.435,
      x,
      0.668,
      -d * 0.225,
      accent,
      true,
    );
    back.rotation.x = Math.PI / 2 - 0.16;
  }
  for (const side of [-1, 1]) {
    const pillow = cushion(
      ctx,
      Math.min(w * 0.2, 0.39),
      0.16,
      0.33,
      side * (w / 2 - arm - Math.min(w * 0.11, 0.21)),
      0.625,
      -d * 0.012,
      fabric,
      true,
    );
    pillow.rotation.set(1.17 + side * 0.095, side * 0.31, side * 0.23);
  }
};

export const bed: Builder = (ctx) => {
  const { i, w, d, legs, rb, accent, fabric, body, material, oval, g, add } =
    ctx;
  legs(0.15);
  rb(w, 0.24, d * 0.98, 0, 0.255, 0, body, 0.038);
  const style = i.appearance?.headboard || "channel";
  rb(w, 1, 0.1, 0, 0.55, -d * 0.5 + 0.05, fabric, 0.045);
  if (style === "channel") {
    const count = Math.max(2, Math.min(32, Math.round(w / 0.29)));
    for (let k = 0; k < count; k++)
      rb(
        w / count - 0.003,
        0.69,
        0.095,
        ((k + 0.5) / count - 0.5) * w,
        0.705,
        -d * 0.5 + 0.1,
        fabric,
        0.046,
      );
  } else if (style === "tufted") {
    const count = Math.max(3, Math.min(32, Math.floor(w / 0.22)));
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < count - (row % 2); k++) {
        oval(
          g,
          0.032,
          0.032,
          0.016,
          ((k - (count - 1 - (row % 2)) / 2) * w) / count,
          0.64 + row * 0.153,
          -d * 0.5 + 0.102,
          accent,
        );
      }
  }
  const linen = material("#f4eee5", "linen");
  rb(w * 0.9, 0.224, d * 0.84, 0, 0.48, d * 0.024, linen, 0.065);
  // Continuous duvet surface with a rolled edge down each side and at the foot.
  const quilt = new T.PlaneGeometry(2, 1, 128, 96);
  const pos = quilt.attributes.position;
  function drape(u: number, v: number) {
    const seam = (x: number) => Math.exp(-75 * Math.sin(x * Math.PI) ** 2);
    const warp =
      0.025 * Math.sin(u * 6 + v * 8) + 0.014 * Math.sin(16 * u - v * 3);
    const folds =
      0.009 * Math.sin(18 * u + 6 * v + 2 * Math.sin(9 * v + u * 5)) +
      0.006 * Math.sin(36 * u - 11 * v + Math.cos(u * 11 + v * 7)) +
      0.003 * Math.cos(45 * v + u * 17) +
      0.005 * Math.sin(19 * v + 8 * u);
    return folds - 0.009 * (seam(3 * u + warp) + seam(5 * v + warp));
  }
  for (let k = 0; k < pos.count; k++) {
    const u = pos.getX(k),
      v = 0.5 - pos.getY(k);
    quilt.attributes.uv.setXY(k, ((u + 1) * w) / 2, (1 - v) * d * 0.66);
    const side = Math.max(0, (Math.abs(u) - 0.9) * 10);
    const foot = Math.max(0, (v - 0.9) * 10);
    const fold = drape(u, v);
    pos.setXYZ(
      k,
      w * 0.497 * (u - Math.sign(u) * 0.017 * side ** 2),
      0.649 - 0.23 * Math.max(side, foot) ** 2 + fold,
      d * (-0.17 + 0.66 * v - 0.009 * foot ** 2),
    );
  }
  quilt.computeVertexNormals();
  add(g, quilt, fabric, 0, 0, 0);
  // Fold the contrasting cover back over the quilt, following the same creases.
  const cuff = new T.PlaneGeometry(2, 1, 112, 32);
  const points = cuff.attributes.position;
  for (let k = 0; k < points.count; k++) {
    const u = points.getX(k),
      t = 0.5 - points.getY(k);
    const v = 0.23 * t + 0.012 * Math.sin(4 * u + t) + 0.008 * Math.cos(11 * u);
    const drop = Math.max(0, (Math.abs(u) - 0.89) * 9);
    const roll = 0.038 * Math.sqrt(Math.max(0, Math.sin(t * Math.PI)));
    points.setXYZ(
      k,
      w * 0.498 * u,
      0.657 + roll + drape(u, v) * 0.62 - 0.21 * drop ** 2,
      d * (-0.17 + v * 0.66),
    );
    cuff.attributes.uv.setXY(k, u * w * 0.5, v * d * 0.66);
  }
  cuff.computeVertexNormals();
  add(g, cuff, accent, 0, 0, 0);
  const n = i.appearance?.detailCount || 2;
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) / n - 0.5) * w * 0.9;
    const pillow = cushion(
      ctx,
      (w * 0.88) / n,
      0.165,
      d * 0.22,
      x,
      0.666,
      -d * 0.289,
      linen,
      true,
    );
    pillow.rotation.set(0.13, x < 0 ? 0.045 : -0.045, 0);
  }
};
