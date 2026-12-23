import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Item } from "../../../plan/model.ts";
import type { createMaterials } from "./materials.ts";
// UV coordinates are metres, so changing a panel size never enlarges its weave.
function panelUV(
  geo: T.BoxGeometry,
  w: number,
  h: number,
  d: number,
  x: number,
  z: number,
) {
  const uv = geo.attributes.uv;
  for (const group of geo.groups) {
    const face = Math.floor((group.materialIndex ?? 0) / 2);
    const start = group.start;
    for (let j = start; j < start + group.count; j++) {
      const k = j; // RoundedBoxGeometry has separate vertices on each face.
      const u = uv.getX(k),
        v = uv.getY(k);
      uv.setXY(k, u * (face === 0 ? d : w) + x, v * (face === 1 ? d : h) + z);
    }
  }
}
const add = (
  g: T.Group,
  geometry: T.BufferGeometry,
  m: T.Material,
  x: number,
  y: number,
  z: number,
) => {
  if (geometry instanceof RoundedBoxGeometry) {
    const { width, height, depth } = geometry.parameters;
    panelUV(geometry, width, height, depth, x, z);
  } else if (geometry instanceof T.CylinderGeometry) {
    const { radiusTop, radiusBottom, height } = geometry.parameters;
    const uv = geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++)
      uv.setXY(
        k,
        uv.getX(k) * Math.PI * (radiusTop + radiusBottom),
        uv.getY(k) * height,
      );
  }
  const o = new T.Mesh(geometry, m);
  o.position.set(x, y, z);
  o.castShadow = !m.transparent;
  o.receiveShadow = !m.transparent;
  g.add(o);
  return o;
};
const rounded = (
  g: T.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  m: T.Material,
  r = 0.025,
) =>
  add(
    g,
    new RoundedBoxGeometry(
      Math.max(w, 0.005),
      Math.max(h, 0.005),
      Math.max(d, 0.005),
      r < 0.015 ? 1 : 2,
      Math.max(0.001, Math.min(r, w / 2, h / 2, d / 2)),
    ),
    m,
    x,
    y,
    z,
  );
const rod = (
  g: T.Group,
  a: T.Vector3,
  b: T.Vector3,
  r: number,
  m: T.Material,
  rTop = r,
) => {
  const dir = b.clone().sub(a);
  const o = add(
    g,
    new T.CylinderGeometry(rTop, r, dir.length(), 20),
    m,
    ...(a.clone().add(b).multiplyScalar(0.5).toArray() as [
      number,
      number,
      number,
    ]),
  );
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  return o;
};
const oval = (
  g: T.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  m: T.Material,
) => {
  const o = add(g, new T.SphereGeometry(1, 32, 20), m, x, y, z);
  o.scale.set(w / 2, h / 2, d / 2);
  return o;
};
const bowl = (g: T.Group, w: number, d: number, y: number, m: T.Material) => {
  const profile = [
    [0, 0.015],
    [0.12, 0.016],
    [0.28, 0.04],
    [0.39, 0.11],
    [0.46, 0.2],
    [0.5, 0.22],
    [0.51, 0.205],
    [0.475, 0.18],
    [0.42, 0.09],
    [0.32, 0],
    [0.1, -0.025],
    [0, -0.025],
  ].map(([x, y]) => new T.Vector2(x, y));
  const o = add(g, new T.LatheGeometry(profile.reverse(), 48), m, 0, y, 0);
  o.scale.set(w, Math.min(w, d) * 0.65, d);
  return o;
};
export function parts(
  i: Item,
  material: ReturnType<typeof createMaterials>["material"],
) {
  const g = new T.Group();
  g.name = "furniture-" + i.typeId;
  const w = i.variant.width / 1000,
    d = i.variant.depth / 1000,
    c = i.variant.color,
    a = i.appearance?.accentColor || "#e8e1d4",
    body = material(
      i.appearance?.frontColor || c,
      i.appearance?.surfaceFinish ||
        i.appearance?.material ||
        ([
          "counter",
          "oven",
          "dishwasher",
          "fridge",
          "hob",
          "corner",
          "basin",
        ].includes(i.shape)
          ? "plain"
          : "wood"),
    ),
    fabric = material(
      c,
      i.appearance?.surfaceFinish || i.appearance?.material || "fabric",
    ),
    accent = material(
      a,
      i.appearance?.surfaceFinish || i.appearance?.material || "fabric",
    ),
    wood = material(
      i.appearance?.legColor || "#937454",
      i.appearance?.legMaterial || "wood",
    ),
    chrome = material(i.appearance?.hardwareColor || "#a6ada9", "metal"),
    ceramic = material("#f4f1e9", "ceramic"),
    dark = material("#303738"),
    top = material(i.appearance?.topColor || "#e0ddd2", "stone");
  const rb = (
    ww: number,
    h: number,
    dd: number,
    x: number,
    y: number,
    z: number,
    m: T.Material = body,
    r = 0.02,
  ) => rounded(g, ww, h, dd, x, y, z, m, r);
  const leg = (x: number, z: number, h: number) =>
    rod(
      g,
      new T.Vector3(x * 1.06, 0, z * 1.06),
      new T.Vector3(x, h, z),
      0.023,
      wood,
      0.032,
    );
  const legs = (h: number) => {
    for (const x of [-w * 0.38, w * 0.38])
      for (const z of [-d * 0.37, d * 0.37]) leg(x, z, h);
  };
  const tap = (y: number, z = -d * 0.32) => {
    const points = [
      new T.Vector3(0, y, z),
      new T.Vector3(0, y + 0.22, z),
      new T.Vector3(0, y + 0.27, z + 0.07),
      new T.Vector3(0, y + 0.25, z + 0.15),
    ];
    add(
      g,
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 20, 0.013, 10, false),
      chrome,
      0,
      0,
      0,
    );
    rb(0.07, 0.016, 0.025, 0.045, y + 0.06, z, chrome);
  };
  return {
    i,
    g,
    w,
    d,
    body,
    fabric,
    accent,
    wood,
    chrome,
    ceramic,
    dark,
    top,
    material,
    rb,
    leg,
    legs,
    tap,
    add,
    rod,
    oval,
    bowl,
  };
}
export type Parts = ReturnType<typeof parts>;
export type Builder = (parts: Parts) => void;
