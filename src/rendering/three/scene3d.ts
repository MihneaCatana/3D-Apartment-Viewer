import { furnitureWorkshop } from "./furniture/workshop.ts";
import * as T from "three";
import type { Plan } from "../../plan/model.ts";
import { floorSurface, plaster } from "./surfaces.ts";
import { floorPattern, floorId } from "../svg/flooring.ts";
export function buildScene(p: Plan, invalidate = () => {}) {
  const root = new T.Group();
  const furniture = furnitureWorkshop(invalidate);
  const paint = plaster();
  const textures: T.Texture[] = [paint];
  const finishes = new Map<string, T.Texture>();
  function finish(name: string) {
    const cached = finishes.get(name);
    if (cached) return cached;
    const texture = new T.TextureLoader().load(
      import.meta.env.BASE_URL + "materials/" + name + "_diff_1k.jpg",
      invalidate,
    );
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = 4;
    textures.push(texture);
    finishes.set(name, texture);
    return texture;
  }
  const wallFinish = new T.MeshStandardMaterial({
    color: "#f2ede3",
    roughness: 0.89,
    bumpMap: paint,
    bumpScale: 0.0005,
    vertexColors: true,
  });
  const handle = new T.MeshStandardMaterial({
    color: "#a79880",
    metalness: 0.9,
    roughness: 0.29,
  });
  const doorFinish = furniture.material("#c5ae8d", "wood");
  const doorPanel = furniture.material("#d4c2a6", "wood");

  const ceilings = new T.Group();
  ceilings.name = "walkthrough-ceilings";
  ceilings.visible = false;
  root.add(ceilings);
  const doors: {
    pivot: T.Group;
    closed: number;
    open: number;
    center: T.Vector3;
  }[] = [];
  const mat = (color: string, roughness = 0.75) =>
    new T.MeshStandardMaterial({ color, roughness });
  const mesh = (
    g: T.BufferGeometry,
    m: T.Material,
    parent: T.Object3D,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = !m.transparent;
    o.receiveShadow = !m.transparent;
    parent.add(o);
    return o;
  };
  const box = (
    parent: T.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: string,
  ) => {
    const wall = color === "#eee9df";
    const geo = new T.BoxGeometry(
      Math.max(w, 0.01),
      Math.max(h, 0.01),
      Math.max(d, 0.01),
      1,
      wall ? 16 : 1,
      1,
    );
    if (wall) {
      const pos = geo.attributes.position;
      const tones = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
      for (let k = 0; k < pos.count; k++) {
        const elevation = y + pos.getY(k);
        const shade = 1 - 0.39 * Math.exp(-Math.max(0, elevation - 0.08) * 6);
        tones.setXYZ(k, shade, shade, shade);
      }
      geo.setAttribute("color", tones);
    }
    const surface =
      color === "#eee9df"
        ? wallFinish
        : color === "#c5ae8d"
          ? doorFinish
          : color === "#d4c2a6"
            ? doorPanel
            : color === "#686b62"
              ? handle
              : mat(color);
    if (
      surface === wallFinish ||
      surface === doorPanel ||
      surface === doorFinish
    ) {
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++)
        uv.setXY(k, uv.getX(k) * w + x, uv.getY(k) * h + y);
    }
    return mesh(geo, surface, parent, x, y, z);
  };
  for (const r of p.rooms) {
    const shape = new T.Shape(
      r.points.map((q) => new T.Vector2(q.x / 1000, -q.y / 1000)),
    );
    const floor = mesh(
      new T.ShapeGeometry(shape),
      mat(r.floor?.color || r.color || "#dedbcf"),
      root,
      0,
      0.005,
      0,
    );
    floor.castShadow = false;
    floor.rotation.x = -Math.PI / 2;
    const roomWalls = p.walls.filter((w) =>
      r.points.some((q, k) => {
        const next = r.points[(k + 1) % r.points.length];
        const cross = (v: { x: number; y: number }) =>
          Math.abs(
            (next.x - q.x) * (v.y - q.y) - (next.y - q.y) * (v.x - q.x),
          ) / Math.max(1, Math.hypot(next.x - q.x, next.y - q.y));
        return (
          cross(w.a) < 1 &&
          cross(w.b) < 1 &&
          w.a.x >= Math.min(q.x, next.x) - 1 &&
          w.a.x <= Math.max(q.x, next.x) + 1 &&
          w.a.y >= Math.min(q.y, next.y) - 1 &&
          w.a.y <= Math.max(q.y, next.y) + 1
        );
      }),
    );
    const ceilingHeight = Math.min(
      ...(roomWalls.length
        ? roomWalls.map((w) => (w.height || 2700) / 1000)
        : [2.7]),
    );
    const ceilingMaterial = mat("#f5f1e9");
    ceilingMaterial.side = T.DoubleSide;
    const ceiling = mesh(
      new T.ShapeGeometry(shape),
      ceilingMaterial,
      ceilings,
      0,
      ceilingHeight,
      0,
    );
    // Three includes shadow receivers in the variance shadow map. Keep the
    // ceiling and light cover out of it so they do not block interior light.
    ceiling.castShadow = ceiling.receiveShadow = false;
    ceiling.rotation.x = -Math.PI / 2;
    ceiling.name = "ceiling-" + r.id;
    // Ceiling fixtures and soft room light remain independent of the camera.
    const center = r.points
      .reduce<T.Vector3>(
        (v, q) => v.add(new T.Vector3(q.x / 1000, 0, q.y / 1000)),
        new T.Vector3(),
      )
      .multiplyScalar(1 / r.points.length);
    const shade = mesh(
      new T.CylinderGeometry(0.22, 0.22, 0.045, 32),
      new T.MeshStandardMaterial({
        color: "#fff5dd",
        emissive: "#fff1cc",
        emissiveIntensity: 0.7,
      }),
      ceilings,
      center.x,
      ceilingHeight - 0.04,
      center.z,
    );
    shade.castShadow = shade.receiveShadow = false;
    const roomLight = new T.PointLight("#fff2dc", 5, 4.5, 2);
    roomLight.position.set(center.x, ceilingHeight - 0.18, center.z);
    ceilings.add(roomLight);
    if (r.floor && r.floor.material !== "concrete") {
      const kind = r.floor.material;
      const scan =
        kind === "wood" || kind === "herringbone"
          ? "oak_veneer_01"
          : kind === "carpet"
            ? "poly_wool_herringbone"
            : "marble_01";
      floor.material.dispose();
      floor.material = floorSurface(r.floor, finish(scan));
      const originX = Math.min(...r.points.map((v) => v.x)) / 1000;
      const originY = Math.min(...r.points.map((v) => v.y)) / 1000;
      const { uv, position } = floor.geometry.attributes;
      for (let k = 0; k < uv.count; k++)
        uv.setXY(k, position.getX(k) - originX, -position.getY(k) - originY);
    } else if (r.floor) {
      const xs = r.points.map((q) => q.x),
        ys = r.points.map((q) => q.y),
        x = Math.min(...xs),
        y = Math.min(...ys),
        w = Math.max(...xs) - x,
        h = Math.max(...ys) - y;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" preserveAspectRatio="none" viewBox="${x} ${y} ${w} ${h}"><defs>${floorPattern(r.id, r.floor, { x, y })}</defs><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${floorId(r.id)})"/></svg>`;
      const texture = new T.TextureLoader().load(
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg),
        invalidate,
      );
      texture.colorSpace = T.SRGBColorSpace;
      textures.push(texture);
      const uv = floor.geometry.getAttribute("uv"),
        pos = floor.geometry.getAttribute("position");
      for (let k = 0; k < uv.count; k++)
        uv.setXY(
          k,
          (pos.getX(k) * 1000 - x) / w,
          (-pos.getY(k) * 1000 - y) / h,
        );
      uv.needsUpdate = true;
      (floor.material as T.MeshStandardMaterial).map = texture;
    }
  }
  const walls = new T.Group();
  root.add(walls);
  for (const w of p.walls) {
    const length = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) / 1000,
      height = (w.height || 2700) / 1000,
      thick = w.thickness / 1000,
      g = new T.Group();
    g.position.set(w.a.x / 1000, 0, w.a.y / 1000);
    g.rotation.y = -Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);
    walls.add(g);
    const openings = p.openings
      .filter((o) => o.wallId === w.id)
      .sort((a, b) => a.t - b.t);
    let last = 0;
    for (const o of openings) {
      const a = Math.max(0, o.t * length - o.width / 2000),
        b = Math.min(length, o.t * length + o.width / 2000),
        top = Math.min(height, o.kind === "door" ? 2.1 : 2.2),
        bottom = o.kind === "door" ? 0 : Math.min(0.9, height);
      if (a > last)
        box(
          g,
          a - last,
          height,
          thick,
          (a + last) / 2,
          height / 2,
          0,
          "#eee9df",
        );
      if (height > top)
        box(
          g,
          b - a,
          height - top,
          thick,
          (a + b) / 2,
          (height + top) / 2,
          0,
          "#eee9df",
        );
      if (bottom)
        box(g, b - a, bottom, thick, (a + b) / 2, bottom / 2, 0, "#eee9df");
      if (o.kind === "window" && top > bottom) {
        const glass = new T.MeshStandardMaterial({
          color: "#b5d6df",
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          roughness: 0.1,
        });
        mesh(
          new T.BoxGeometry(b - a, top - bottom, 0.018),
          glass,
          g,
          (a + b) / 2,
          (top + bottom) / 2,
          0,
        );
        const mid = (a + b) / 2;
        box(
          g,
          b - a + 0.1,
          0.044,
          thick + 0.12,
          mid,
          bottom - 0.015,
          0,
          "#f9f7ef",
        );
        for (const x of b - a > 1.1 ? [a, mid, b] : [a, b]) {
          box(
            g,
            0.066,
            top - bottom,
            0.085,
            x,
            (top + bottom) / 2,
            0,
            "#f9f7ef",
          );
          box(
            g,
            0.078,
            top - bottom,
            0.036,
            x,
            (top + bottom) / 2,
            0,
            "#686b62",
          );
        }
        for (const y of [bottom, top])
          box(g, b - a, 0.04, 0.08, (a + b) / 2, y, 0, "#f9f7ef");
      }
      if (o.kind === "door") {
        const doorWidth = b - a,
          doorHeight = top - 0.035;
        for (const x of [a, b])
          box(g, 0.065, top + 0.035, thick + 0.05, x, top / 2, 0, "#f7f2e9");
        box(
          g,
          doorWidth + 0.1,
          0.065,
          thick + 0.05,
          (a + b) / 2,
          top,
          0,
          "#f7f2e9",
        );
        const pivot = new T.Group(),
          right = o.hinge === "right",
          side = right ? -1 : 1;
        pivot.position.set(right ? b - 0.025 : a + 0.025, 0, 0);
        g.add(pivot);
        const leafWidth = Math.max(0.1, doorWidth - 0.05);
        box(
          pivot,
          leafWidth,
          doorHeight,
          0.042,
          (side * leafWidth) / 2,
          doorHeight / 2,
          0,
          "#c5ae8d",
        );
        for (const y of [doorHeight * 0.3, doorHeight * 0.72])
          for (const z of [-0.025, 0.025])
            box(
              pivot,
              leafWidth * 0.73,
              doorHeight * 0.33,
              0.012,
              (side * leafWidth) / 2,
              y,
              z,
              "#d4c2a6",
            );
        for (const z of [-0.045, 0.045]) {
          box(
            pivot,
            0.038,
            0.14,
            0.025,
            side * (leafWidth - 0.09),
            1,
            z,
            "#686b62",
          );
          box(
            pivot,
            0.12,
            0.022,
            0.035,
            side * (leafWidth - 0.13),
            1.02,
            z * 1.5,
            "#686b62",
          );
        }
        pivot.name = "door-" + o.id;
        const center = new T.Vector3((a + b) / 2, 0, 0);
        g.localToWorld(center);
        doors.push({
          pivot,
          closed: 0,
          open: ((o.flip ? -1 : 1) * side * Math.PI) / 2,
          center,
        });
      }
      last = b;
    }
    if (last < length)
      box(
        g,
        length - last,
        height,
        thick,
        (last + length) / 2,
        height / 2,
        0,
        "#eee9df",
      );
  }
  // Skirting follows the wall faces, leaving door thresholds unobstructed.
  for (const w of p.walls) {
    const length = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) / 1000,
      g = new T.Group();
    g.position.set(w.a.x / 1000, 0, w.a.y / 1000);
    g.rotation.y = -Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x);
    walls.add(g);
    const cuts = p.openings
      .filter((o) => o.wallId === w.id && o.kind === "door")
      .map((o) => [
        o.t * length - o.width / 2000,
        o.t * length + o.width / 2000,
      ])
      .sort((a, b) => a[0] - b[0]);
    let last = 0;
    for (const [a, b] of [...cuts, [length, length]]) {
      if (a > last)
        for (const side of [-1, 1])
          box(
            g,
            a - last,
            0.095,
            0.018,
            (a + last) / 2,
            0.0475,
            side * (w.thickness / 2000 + 0.009),
            "#faf5e9",
          );
      last = b;
    }
  }
  for (const i of p.items) {
    const model = furniture.make(i);
    model.position.set(i.x / 1000, 0, i.y / 1000);
    model.rotation.y = (-i.rotation * Math.PI) / 180;
    root.add(model);
  }
  furniture.prepare(walls);
  return {
    root,
    walls,
    ceilings,
    updateDoors(position: T.Vector3, dt: number, walk: boolean) {
      let changed = false;
      for (const door of doors) {
        const near =
          Math.hypot(position.x - door.center.x, position.z - door.center.z) <
          1.55;
        const target = walk && near ? door.open : door.closed;
        if (door.pivot.rotation.y === target) continue;
        changed = true;
        door.pivot.rotation.y =
          Math.abs(door.pivot.rotation.y - target) < 0.001
            ? target
            : T.MathUtils.lerp(
                door.pivot.rotation.y,
                target,
                1 - Math.exp(-dt * 7),
              );
      }
      return changed;
    },
    dispose() {
      root.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          for (const m of Array.isArray(o.material) ? o.material : [o.material])
            m.dispose();
        }
      });
      textures.forEach((t) => t.dispose());
      furniture.dispose();
    },
  };
}
