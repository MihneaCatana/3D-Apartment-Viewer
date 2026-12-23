import { apartmentShapes } from "./items/apartment-furniture.ts";
import {validPhotoModel, type PhotoModel} from "./items/photo-model.ts";
import {decorShapes} from "./items/decor.ts";
import { validServicePoint, validClearance } from "./service-schema.ts";
import type { ServicePoint, Clearance } from "./service-schema.ts";
export class PlannerError extends Error {
  readonly code: string;
  constructor(message: string, code = "INVALID_GEOMETRY") {
    super(message);
    this.name = "PlannerError";
    this.code = code;
  }
}
export type Point = { x: number; y: number };

export type Wall = {
  locked?: boolean;
  id: string;
  a: Point;
  b: Point;
  thickness: number;
  height?: number;
};

export type Opening = {
  id: string;
  wallId: string;
  t: number;
  width: number;
  kind: "door" | "window";
  flip: boolean;
  hinge?: "left" | "right";
};

export type Variant = {
  photoModel?: PhotoModel;
  id: string;
  name: string;
  width: number;
  depth: number;
  color: string;
  sku?: string;
  price?: number;
  currency?: string;
  fixed: boolean;
  footprint?: Point[];
};

export type ItemType = {
  id: string;
  name: string;
  collection: "Shop" | "Home";
  category: string;
  shape: string;
  variants: Variant[];
};

export type BedChoice = { color: string; appearance: Appearance };
export type Item = {
  bedChoices?: { A?: BedChoice; B?: BedChoice };
  id: string;
  typeId: string;
  typeName: string;
  shape: string;
  variant: Variant;
  x: number;
  y: number;
  rotation: number;
  locked: boolean;
  label?: string;
  appearance?: Appearance;
  clearance?: Clearance;
  quote?: { sku?: string; price?: number; currency?: string };
};
export type Appearance = {
  headboard?: "plain" | "channel" | "tufted";
  surfaceFinish?:
    | "linen"
    | "boucle"
    | "velvet"
    | "leather"
    | "wood"
    | "walnut"
    | "fabric"
    | "stone"
    | "metal"
    | "lacquer";
  legColor?: string;
  legMaterial?: "wood" | "metal";
  material?: "plain" | "wood" | "fabric" | "stone" | "metal";
  accentColor?: string;
  outlineColor?: string;
  form?: "default" | "rounded" | "ellipse" | "chaise-left" | "chaise-right";
  detailCount?: number;
  mirrored?: boolean;
  showLabel?: boolean;
  fixture?: "sink" | "hob" | "basin";
  frontColor?: string;
  topColor?: string;
  hardwareColor?: string;
};
export function allowedFixtures(typeId: string): ("sink" | "hob" | "basin")[] {
  if (typeId === "vanity") return ["basin"];
  if (typeId === "sink-cabinet") return ["sink"];
  if (typeId === "kitchen-base" || typeId === "kitchen") return ["sink", "hob"];
  return [];
}
export function itemPricing(i: Item) {
  return {
    sku: i.quote?.sku || i.variant.sku,
    price: i.quote?.price ?? i.variant.price,
    currency:
      i.quote?.price !== undefined ? i.quote.currency : i.variant.currency,
  };
}
function validQuote(q: any) {
  return (
    q === undefined ||
    (!!q &&
      typeof q === "object" &&
      !Array.isArray(q) &&
      Object.keys(q).every((k) => ["sku", "price", "currency"].includes(k)) &&
      (q.sku === undefined ||
        (typeof q.sku === "string" && q.sku.length <= 100)) &&
      (q.price === undefined ||
        (typeof q.price === "number" &&
          Number.isFinite(q.price) &&
          q.price >= 0 &&
          /^[A-Z]{3}$/.test(q.currency || ""))) &&
      (q.currency === undefined || /^[A-Z]{3}$/.test(q.currency)))
  );
}
export function validAppearance(a: any) {
  return (
    a === undefined ||
    (!!a &&
      typeof a === "object" &&
      !Array.isArray(a) &&
      Object.keys(a).every((k) =>
        [
          "headboard",
          "material",
          "surfaceFinish",
          "legColor",
          "legMaterial",
          "accentColor",
          "outlineColor",
          "form",
          "detailCount",
          "mirrored",
          "showLabel",
          "fixture",
          "frontColor",
          "topColor",
          "hardwareColor",
        ].includes(k),
      ) &&
      (a.headboard === undefined ||
        ["plain", "channel", "tufted"].includes(a.headboard)) &&
      (a.surfaceFinish === undefined ||
        [
          "linen",
          "boucle",
          "velvet",
          "leather",
          "wood",
          "walnut",
          "fabric",
          "stone",
          "metal",
          "lacquer",
        ].includes(a.surfaceFinish)) &&
      (a.legMaterial === undefined ||
        ["wood", "metal"].includes(a.legMaterial)) &&
      (a.material === undefined ||
        ["plain", "wood", "fabric", "stone", "metal"].includes(a.material)) &&
      [
        "accentColor",
        "outlineColor",
        "frontColor",
        "topColor",
        "hardwareColor",
        "legColor",
      ].every((k) => a[k] === undefined || /^#[a-f\d]{6}$/i.test(a[k])) &&
      (a.form === undefined ||
        [
          "default",
          "rounded",
          "ellipse",
          "chaise-left",
          "chaise-right",
        ].includes(a.form)) &&
      (a.detailCount === undefined ||
        (Number.isInteger(a.detailCount) &&
          a.detailCount >= 1 &&
          a.detailCount <= 8)) &&
      ["mirrored", "showLabel"].every(
        (k) => a[k] === undefined || typeof a[k] === "boolean",
      ) &&
      (a.fixture === undefined || ["sink", "hob", "basin"].includes(a.fixture)))
  );
}

export type Room = {
  locked?: boolean;
  id: string;
  name: string;
  points: Point[];
  color?: string;
  floor?: Flooring;
};
export type Flooring = {
  material: "wood" | "herringbone" | "tile" | "stone" | "carpet" | "concrete";
  color: string;
  secondaryColor: string;
  rotation: number;
  scale: number;
};
export function validFlooring(f: any) {
  return (
    f === undefined ||
    (!!f &&
      typeof f === "object" &&
      !Array.isArray(f) &&
      Object.keys(f).every((k) =>
        ["material", "color", "secondaryColor", "rotation", "scale"].includes(
          k,
        ),
      ) &&
      ["wood", "herringbone", "tile", "stone", "carpet", "concrete"].includes(
        f.material,
      ) &&
      [f.color, f.secondaryColor].every(
        (c) => typeof c === "string" && /^#[a-f\d]{6}$/i.test(c),
      ) &&
      typeof f.rotation === "number" &&
      Number.isFinite(f.rotation) &&
      f.rotation >= 0 &&
      f.rotation <= 360 &&
      typeof f.scale === "number" &&
      Number.isFinite(f.scale) &&
      f.scale >= 0.25 &&
      f.scale <= 4)
  );
}

export type Dimension = { id: string; a: Point; b: Point };

export type Underlay = {
  data: string;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
};

export type Plan = {
  version: 1;
  units: "mm";
  id: string;
  name: string;
  preset: "Shop" | "Home";
  updatedAt: string;
  walls: Wall[];
  rooms: Room[];
  openings: Opening[];
  items: Item[];
  dimensions: Dimension[];
  services?: ServicePoint[];
  underlay?: Underlay;
};

export const uid = () => crypto.randomUUID();

export const clone = <T>(v: T): T => structuredClone(v);

export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);

export const area = (p: Point[]) =>
  Math.abs(
    p.reduce((s, a, i) => {
      const b = p[(i + 1) % p.length];
      return s + a.x * b.y - b.x * a.y;
    }, 0),
  ) / 2;

export const equal = (a: Point, b: Point) => distance(a, b) < 1;

const cross = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

export function simplePolygon(points: Point[]) {
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++) {
      if (j === i + 1 || (i === 0 && j === points.length - 1)) continue;
      const a = points[i],
        b = points[(i + 1) % points.length],
        c = points[j],
        d = points[(j + 1) % points.length];
      if (
        cross(a, b, c) * cross(a, b, d) < 0 &&
        cross(c, d, a) * cross(c, d, b) < 0
      )
        return false;
    }
  return true;
}

export function netArea(r: Room, p: Plan) {
  const points = r.points,
    sign =
      points.reduce((s, a, i) => {
        const b = points[(i + 1) % points.length];
        return s + a.x * b.y - b.x * a.y;
      }, 0) > 0
        ? 1
        : -1;
  const shifted = points.map((a, i) => {
    const b = points[(i + 1) % points.length],
      len = distance(a, b);
    const wall = p.walls.find(
      (w) =>
        Math.abs(cross(a, b, w.a)) < 1 &&
        Math.abs(cross(a, b, w.b)) < 1 &&
        distance(project(a, w).p, a) < 1,
    );
    const t = (wall?.thickness || 150) / 2;
    return {
      a: {
        x: a.x - ((sign * (b.y - a.y)) / len) * t,
        y: a.y + ((sign * (b.x - a.x)) / len) * t,
      },
      b: {
        x: b.x - ((sign * (b.y - a.y)) / len) * t,
        y: b.y + ((sign * (b.x - a.x)) / len) * t,
      },
    };
  });
  const poly = shifted.map((v, i) => {
    const u = shifted[(i + shifted.length - 1) % shifted.length],
      dx = u.b.x - u.a.x,
      dy = u.b.y - u.a.y,
      ex = v.b.x - v.a.x,
      ey = v.b.y - v.a.y,
      den = dx * ey - dy * ex;
    if (Math.abs(den) < 0.001) return v.a;
    const t = ((v.a.x - u.a.x) * ey - (v.a.y - u.a.y) * ex) / den;
    return { x: u.a.x + t * dx, y: u.a.y + t * dy };
  });
  return simplePolygon(poly) ? Math.min(area(points), area(poly)) : 0;
}

export function checkGeometry(p: Plan) {
  for (let i = 0; i < p.walls.length; i++)
    for (let j = i + 1; j < p.walls.length; j++) {
      const u = p.walls[i],
        v = p.walls[j];
      if (
        cross(u.a, u.b, v.a) * cross(u.a, u.b, v.b) < -1 &&
        cross(v.a, v.b, u.a) * cross(v.a, v.b, u.b) < -1
      )
        throw new PlannerError(
          "Walls cannot cross. End the wall at an existing junction instead.",
        );
    }
  if (p.rooms.some((r) => !simplePolygon(r.points)))
    throw new PlannerError("Room boundaries cannot cross themselves.");
}

export function normalizeWalls(p: Plan, extraJunctions: Point[] = []) {
  const endpoints = [...p.walls.flatMap((w) => [w.a, w.b]), ...extraJunctions],
    result: Wall[] = [],
    originalOpenings = clone(p.openings),
    originalServices = clone(p.services || []),
    assignedServices = new Set<string>();
  for (const w of p.walls) {
    const ts = [
      0,
      1,
      ...endpoints
        .map((q) => project(q, w))
        .filter(
          (q) =>
            distance(q.p, w.a) > 1 &&
            distance(q.p, w.b) > 1 &&
            endpoints.some((e) => equal(e, q.p)),
        )
        .map((q) => q.t),
    ];
    const cuts = [...new Set(ts.map((t) => Math.round(t * 1e8) / 1e8))].sort(
      (a, b) => a - b,
    );
    for (let j = 0; j < cuts.length - 1; j++) {
      const lo = cuts[j],
        hi = cuts[j + 1];
      if ((hi - lo) * distance(w.a, w.b) < 1) continue;
      const at = (t: number) => ({
        x: w.a.x + (w.b.x - w.a.x) * t,
        y: w.a.y + (w.b.y - w.a.y) * t,
      });
      const a = at(lo),
        b = at(hi),
        existing = result.find(
          (q) =>
            (equal(q.a, a) && equal(q.b, b)) ||
            (equal(q.a, b) && equal(q.b, a)),
        );
      const part = existing || { ...w, id: j === 0 ? w.id : uid(), a, b };
      if (existing && w.locked === true) existing.locked = true;
      if (!existing) result.push(part);
      for (const original of originalServices.filter(
        (s) =>
          s.wallId === w.id &&
          !assignedServices.has(s.id) &&
          s.t! >= lo - 1e-8 &&
          s.t! <= hi + 1e-8,
      )) {
        const q = at(original.t!),
          service = p.services!.find((s) => s.id === original.id)!;
        service.wallId = part.id;
        service.t = project(q, part).t;
        service.x = q.x;
        service.y = q.y;
        assignedServices.add(service.id);
      }
      for (const original of originalOpenings.filter(
        (o) => o.wallId === w.id && o.t >= lo && o.t < hi,
      )) {
        const o = p.openings.find((o) => o.id === original.id)!;
        const len = distance(w.a, w.b);
        if (
          (original.t - lo) * len < o.width / 2 ||
          (hi - original.t) * len < o.width / 2
        )
          throw new PlannerError(
            "A new junction would split an existing opening. Move the opening first.",
          );
        const centre = at(original.t);
        o.wallId = part.id;
        o.t = project(centre, part).t;
      }
    }
  }
  p.walls = result;
  for (const r of p.rooms) {
    const out: Point[] = [];
    for (let i = 0; i < r.points.length; i++) {
      const a = r.points[i],
        b = r.points[(i + 1) % r.points.length];
      out.push(a);
      const edge = { id: "", a, b, thickness: 0 };
      const middle = endpoints
        .map((q) => ({ q, ...project(q, edge) }))
        .filter((v) => v.t > 1e-6 && v.t < 1 - 1e-6 && equal(v.q, v.p))
        .sort((a, b) => a.t - b.t);
      for (const v of middle)
        if (!out.some((p) => equal(p, v.q))) out.push({ ...v.q });
    }
    r.points = out;
  }
}

export function inside(p: Point, poly: Point[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (
      a.y > p.y != b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    )
      c = !c;
  }
  return c;
}

export function corners(i: Item): Point[] {
  const a = (i.rotation * Math.PI) / 180;
  return [
    { x: -0.5, y: -0.5 },
    { x: 0.5, y: -0.5 },
    { x: 0.5, y: 0.5 },
    { x: -0.5, y: 0.5 },
  ].map((p) => ({
    x:
      i.x +
      p.x * i.variant.width * Math.cos(a) -
      p.y * i.variant.depth * Math.sin(a),
    y:
      i.y +
      p.x * i.variant.width * Math.sin(a) +
      p.y * i.variant.depth * Math.cos(a),
  }));
}

export function project(p: Point, w: Wall) {
  const dx = w.b.x - w.a.x,
    dy = w.b.y - w.a.y,
    l = dx * dx + dy * dy;
  const t = Math.max(
    0,
    Math.min(1, ((p.x - w.a.x) * dx + (p.y - w.a.y) * dy) / l),
  );
  return { t, p: { x: w.a.x + t * dx, y: w.a.y + t * dy } };
}

export function validOpening(p: Plan, o: Opening) {
  const w = p.walls.find((w) => w.id === o.wallId);
  if (!w) return false;
  const l = distance(w.a, w.b);
  return (
    o.width > 0 &&
    o.t * l >= o.width / 2 &&
    o.t * l + o.width / 2 <= l &&
    !p.openings.some(
      (q) =>
        q.id !== o.id &&
        q.wallId === o.wallId &&
        Math.abs(q.t - o.t) * l < (q.width + o.width) / 2 + 50,
    )
  );
}

export function moveJunction(p: Plan, old: Point, next: Point) {
  const candidate = clone(p);
  for (const w of candidate.walls) {
    if (equal(w.a, old)) w.a = { ...next };
    if (equal(w.b, old)) w.b = { ...next };
  }
  for (const r of candidate.rooms)
    r.points = r.points.map((v) => (equal(v, old) ? { ...next } : v));
  if (candidate.walls.some((w) => distance(w.a, w.b) < 100))
    throw new PlannerError("A wall must be at least 100 mm long.");
  if (candidate.openings.some((o) => !validOpening(candidate, o)))
    throw new PlannerError(
      "This edit would move an opening beyond its wall or into another opening.",
    );
  checkGeometry(candidate);
  return candidate;
}

export function rectangle(p: Plan, a: Point, b: Point, name: string) {
  const pts = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
  if (Math.abs(a.x - b.x) < 500 || Math.abs(a.y - b.y) < 500)
    throw new PlannerError("Rooms must be at least 500 mm wide and deep.");
  p.rooms.push({ id: uid(), name, points: pts, locked: true });
  for (let i = 0; i < 4; i++) {
    const a = pts[i],
      b = pts[(i + 1) % 4];
    if (
      !p.walls.some(
        (w) =>
          (equal(w.a, a) && equal(w.b, b)) || (equal(w.a, b) && equal(w.b, a)),
      )
    )
      p.walls.push({
        id: uid(),
        a: { ...a },
        b: { ...b },
        thickness: 150,
        height: 2700,
      });
  }
  normalizeWalls(p);
}

export function blank(preset: "Shop" | "Home" = "Shop"): Plan {
  return {
    version: 1,
    units: "mm",
    id: uid(),
    name: preset === "Shop" ? "Untitled store" : "Untitled home",
    preset,
    updatedAt: new Date().toISOString(),
    walls: [],
    rooms: [],
    openings: [],
    items: [],
    dimensions: [],
  };
}

export function starter(preset: "Shop" | "Home", catalog: ItemType[]): Plan {
  const p = blank(preset);
  p.name = preset === "Shop" ? "Neighbourhood store" : "Customer living space";
  if (preset === "Shop") {
    rectangle(p, { x: 0, y: 0 }, { x: 9000, y: 7000 }, "Sales floor");
    rectangle(p, { x: 9000, y: 0 }, { x: 12000, y: 7000 }, "Stockroom");
  } else {
    rectangle(p, { x: 0, y: 0 }, { x: 6500, y: 5000 }, "Living & dining");
    rectangle(p, { x: 6500, y: 0 }, { x: 10500, y: 5000 }, "Bedroom");
  }
  const ids =
    preset === "Shop"
      ? ["shelving", "gondola", "gondola", "counter", "display", "storage"]
      : ["sofa", "table", "chair", "chair", "bed", "wardrobe"];
  const positions =
    preset === "Shop"
      ? [
          [900, 650],
          [3100, 2700],
          [5500, 2700],
          [7300, 5500],
          [2800, 5300],
          [10500, 1200],
        ]
      : [
          [1800, 900],
          [4200, 3000],
          [4200, 2100],
          [4200, 3900],
          [8400, 2200],
          [9500, 4400],
        ];
  ids.forEach((id, i) => {
    const t = catalog.find((t) => t.id === id)!;
    p.items.push(
      makeItem(t, t.variants[0], { x: positions[i][0], y: positions[i][1] }),
    );
  });
  p.openings.push({
    id: uid(),
    wallId: p.walls[2].id,
    t: 0.65,
    width: 1100,
    kind: "door",
    flip: false,
  });
  return p;
}

export function makeItem(t: ItemType, v: Variant, p: Point): Item {
  return {
    id: uid(),
    typeId: t.id,
    typeName: t.name,
    shape: t.shape,
    variant: clone(v),
    ...p,
    rotation: 0,
    locked: false,
  };
}

const finite = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1000000;

const point = (p: any) => p && finite(p.x) && finite(p.y);

const label = (s: unknown) => typeof s === "string" && s.length <= 200;

export function validateVariant(v: any): v is Variant {
  return (
    v &&
    (v.photoModel === undefined || (v.fixed && validPhotoModel(v.photoModel))) &&
    label(v.id) &&
    label(v.name) &&
    finite(v.width) &&
    v.width >= 10 &&
    finite(v.depth) &&
    v.depth >= 10 &&
    /^#[a-f\d]{6}$/i.test(v.color) &&
    typeof v.fixed === "boolean" &&
    (v.fixed || (v.sku === undefined && v.price === undefined)) &&
    (v.footprint === undefined ||
      (Array.isArray(v.footprint) &&
        v.footprint.length >= 3 &&
        v.footprint.length <= 40 &&
        v.footprint.every(
          (p: any) => point(p) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1,
        ) &&
        simplePolygon(v.footprint) &&
        area(v.footprint) > 0)) &&
    (v.sku === undefined || label(v.sku)) &&
    (v.price === undefined ||
      (finite(v.price) &&
        v.price >= 0 &&
        /^[A-Z]{3}$/.test(v.currency || ""))) &&
    (v.currency === undefined || /^[A-Z]{3}$/.test(v.currency))
  );
}

export function validateCatalogue(raw: any): ItemType[] {
  if (raw && !Array.isArray(raw) && raw.version === 1) raw = raw.types;
  if (!Array.isArray(raw) || !raw.length || raw.length > 500)
    throw new PlannerError("Catalogue must contain at most 500 types.");
  const ids = new Set();
  for (const t of raw) {
    if (
      !t ||
      !label(t.id) ||
      ids.has(t.id) ||
      !label(t.name) ||
      !label(t.category) ||
      !["Shop", "Home"].includes(t.collection) ||
      ![
        "shelf",
        "sofa",
        "bed",
        "table",
        "chair",
        "cabinet",
        "rack",
        "counter",
        "fridge",
        "bin",
        "bath",
        "rect",
        "ellipse",
        "polygon",
        "toilet",
        "basin",
        "shower",
        "bathtub",
        "hob",
        "oven",
        ...decorShapes,
        ...apartmentShapes,
        "dishwasher",
        "corner",
      ].includes(t.shape) ||
      !Array.isArray(t.variants) ||
      !t.variants.length ||
      t.variants.length > 100 ||
      !t.variants.every(validateVariant) ||
      new Set(t.variants.map((v: Variant) => v.id)).size !== t.variants.length
    )
      throw new PlannerError("Catalogue contains invalid types or variants.");
    ids.add(t.id);
  }
  return raw;
}

export function validatePlan(raw: any): Plan {
  if (
    !raw ||
    raw.version !== 1 ||
    (raw.units !== undefined && raw.units !== "mm") ||
    !label(raw.id) ||
    !label(raw.name) ||
    typeof raw.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(raw.updatedAt)) ||
    !["Shop", "Home"].includes(raw.preset)
  )
    throw new PlannerError("Unsupported or invalid project.");
  for (const key of ["walls", "rooms", "items", "openings", "dimensions"])
    if (!Array.isArray(raw[key]) || raw[key].length > 5000)
      throw new PlannerError("Invalid project collection.");
  if (
    raw.services !== undefined &&
    (!Array.isArray(raw.services) ||
      raw.services.length > 5000 ||
      !raw.services.every((s: any) => validServicePoint(s, raw)))
  )
    throw new PlannerError("Invalid service point.");
  const all = [
    ...raw.walls,
    ...raw.rooms,
    ...raw.items,
    ...raw.openings,
    ...raw.dimensions,
    ...(raw.services || []),
  ];
  if (
    all.some((v) => !label(v.id)) ||
    new Set(all.map((v) => v.id)).size !== all.length
  )
    throw new PlannerError("Project IDs must be unique.");
  if (
    raw.walls.some(
      (w: any) =>
        (w.locked !== undefined && typeof w.locked !== "boolean") ||
        !point(w.a) ||
        !point(w.b) ||
        distance(w.a, w.b) < 100 ||
        !finite(w.thickness) ||
        w.thickness < 20 ||
        w.thickness > 1000 ||
        (w.height !== undefined && (!finite(w.height) || w.height < 100)),
    )
  )
    throw new PlannerError("Invalid wall geometry.");
  if (raw.rooms.some((r: any) => !validFlooring(r.floor)))
    throw new PlannerError(
      "Invalid room flooring. Use a supported material, hex colours, direction 0–360° and pattern size 25–400%.",
    );
  if (
    raw.rooms.some(
      (r: any) =>
        !label(r.name) ||
        (r.locked !== undefined && typeof r.locked !== "boolean") ||
        (r.color !== undefined && !/^#[a-f\d]{6}$/i.test(r.color)) ||
        !Array.isArray(r.points) ||
        r.points.length < 3 ||
        r.points.length > 1000 ||
        !r.points.every(point) ||
        area(r.points) < 1,
    )
  )
    throw new PlannerError("Invalid room boundary.");
  if (
    raw.items.some(
      (i: any) =>
        !label(i.typeId) ||
        (i.label !== undefined && (!label(i.label) || i.label.length > 100)) ||
        !validAppearance(i.appearance) ||
        (i.bedChoices !== undefined &&
          (i.shape !== "bed" ||
            !i.bedChoices ||
            typeof i.bedChoices !== "object" ||
            Object.keys(i.bedChoices).some((k) => !["A", "B"].includes(k)) ||
            Object.values(i.bedChoices).some(
              (c: any) =>
                !c ||
                !/^#[a-f\d]{6}$/i.test(c.color) ||
                !validAppearance(c.appearance) ||
                !c.appearance,
            ))) ||
        !validClearance(i.clearance) ||
        !validQuote(i.quote) ||
        (i.appearance?.fixture !== undefined &&
          !allowedFixtures(i.typeId).includes(i.appearance.fixture)) ||
        (i.variant?.fixed && i.appearance !== undefined) ||
        !label(i.typeName) ||
        !point(i) ||
        !finite(i.rotation) ||
        !validateVariant(i.variant) ||
        ![
          "shelf",
          "sofa",
          "bed",
          "table",
          "chair",
          "cabinet",
          "rack",
          "counter",
          "fridge",
          "bin",
          "bath",
          "rect",
          "ellipse",
          "polygon",
          "toilet",
          "basin",
          "shower",
          "bathtub",
          "hob",
          "oven",
          ...decorShapes,
          ...apartmentShapes,
          "dishwasher",
          "corner",
        ].includes(i.shape) ||
        typeof i.locked !== "boolean",
    )
  )
    throw new PlannerError("Invalid object or variant.");
  if (
    raw.openings.some(
      (o: any) =>
        !finite(o.t) ||
        !finite(o.width) ||
        !["door", "window"].includes(o.kind) ||
        typeof o.flip !== "boolean" ||
        (o.hinge !== undefined && !["left", "right"].includes(o.hinge)) ||
        !validOpening(raw, o),
    )
  )
    throw new PlannerError("Invalid opening attachment.");
  if (raw.dimensions.some((d: any) => !point(d.a) || !point(d.b)))
    throw new PlannerError("Invalid dimension annotation.");
  if (raw.underlay) {
    const u = raw.underlay;
    if (
      typeof u.data !== "string" ||
      !/^data:image\/(png|jpeg|webp);base64,/.test(u.data) ||
      u.data.length > 12000000 ||
      !point(u) ||
      !finite(u.width) ||
      !finite(u.height) ||
      u.width <= 0 ||
      u.height <= 0 ||
      !finite(u.opacity) ||
      u.opacity < 0 ||
      u.opacity > 1
    )
      throw new PlannerError("Invalid reference image.");
  }
  for (const r of raw.rooms)
    for (let i = 0; i < r.points.length; i++) {
      const a = r.points[i],
        b = r.points[(i + 1) % r.points.length];
      if (
        !raw.walls.some(
          (w: Wall) =>
            (equal(w.a, a) && equal(w.b, b)) ||
            (equal(w.a, b) && equal(w.b, a)),
        )
      )
        throw new PlannerError("A room boundary must follow connected walls.");
    }
  checkGeometry(raw);
  return { ...raw, units: "mm" };
}

export function itemLines(p: Plan) {
  const groups = new Map<string, { item: Item; quantity: number }>();
  for (const i of p.items) {
    const key = JSON.stringify([
      i.typeId,
      i.variant,
      i.shape,
      i.appearance,
      i.quote,
      i.label || "",
    ]);
    const line = groups.get(key);
    if (line) line.quantity++;
    else groups.set(key, { item: i, quantity: 1 });
  }
  return [...groups.values()];
}

export function estimate(p: Plan) {
  const lines = itemLines(p);
  const priced = lines.filter(
    (l) =>
      itemPricing(l.item).price !== undefined && itemPricing(l.item).currency,
  );
  const currencies = new Set(priced.map((l) => itemPricing(l.item).currency));
  return {
    total:
      currencies.size === 1
        ? priced.reduce(
            (s, l) => s + l.quantity * itemPricing(l.item).price!,
            0,
          )
        : null,
    currency: currencies.size === 1 ? [...currencies][0] : undefined,
    missing: lines.filter(
      (l) =>
        itemPricing(l.item).price === undefined ||
        !itemPricing(l.item).currency,
    ).length,
    mixed: currencies.size > 1,
  };
}
