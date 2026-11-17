import { furnitureWorkshop } from "./furniture3d.ts";
import * as T from "three";
import type { Plan, Item } from "./model.ts";
import { floorPattern, floorId } from "./flooring.ts";
export function buildScene(p: Plan) {
  const root = new T.Group();
  const furniture = furnitureWorkshop();
  const textures: T.Texture[] = [];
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
    o.castShadow = true;
    o.receiveShadow = true;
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
  ) =>
    mesh(
      new T.BoxGeometry(
        Math.max(w, 0.01),
        Math.max(h, 0.01),
        Math.max(d, 0.01),
      ),
      mat(color),
      parent,
      x,
      y,
      z,
    );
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
    const roomLight = new T.PointLight("#fff2dc", 18, 9, 2);
    roomLight.position.set(center.x, ceilingHeight - 0.18, center.z);
    ceilings.add(roomLight);
    if (r.floor) {
      const xs = r.points.map((q) => q.x),
        ys = r.points.map((q) => q.y),
        x = Math.min(...xs),
        y = Math.min(...ys),
        w = Math.max(...xs) - x,
        h = Math.max(...ys) - y;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" preserveAspectRatio="none" viewBox="${x} ${y} ${w} ${h}"><defs>${floorPattern(r.id, r.floor, { x, y })}</defs><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${floorId(r.id)})"/></svg>`;
      const texture = new T.TextureLoader().load(
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg),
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
          opacity: 0.3,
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
        for (const x of [a, b])
          box(g, 0.04, top - bottom, 0.08, x, (top + bottom) / 2, 0, "#f9f7ef");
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
    const detailed = furniture.make(i);
    if (detailed) {
      detailed.position.set(i.x / 1000, 0, i.y / 1000);
      detailed.rotation.y = (-i.rotation * Math.PI) / 180;
      root.add(detailed);
      continue;
    }

    const g = new T.Group();
    g.position.set(i.x / 1000, 0, i.y / 1000);
    g.rotation.y = (-i.rotation * Math.PI) / 180;
    root.add(g);
    const w = i.variant.width / 1000,
      d = i.variant.depth / 1000,
      c = i.appearance?.frontColor || i.variant.color,
      a = i.appearance?.accentColor || "#e9e2d6",
      metal = i.appearance?.hardwareColor || "#737a77",
      top = i.appearance?.topColor || a;
    const b = (
      ww: number,
      h: number,
      dd: number,
      x: number,
      y: number,
      z: number,
      color = c,
    ) => box(g, ww, h, dd, x, y, z, color);
    const ellipse = (
      ww: number,
      h: number,
      dd: number,
      x: number,
      y: number,
      z: number,
      color = c,
    ) => {
      const o = mesh(
        new T.CylinderGeometry(1, 1, h, 40),
        mat(color),
        g,
        x,
        y,
        z,
      );
      o.scale.set(ww / 2, 1, dd / 2);
    };
    const legs = (h: number) => {
      for (const x of [-w * 0.36, w * 0.36])
        for (const z of [-d * 0.36, d * 0.36])
          b(0.045, h, 0.045, x, h / 2, z, metal);
    };
    if (i.shape === "sofa") {
      b(w, 0.25, d, 0, 0.25, 0);
      b(w, 0.5, d * 0.17, 0, 0.6, -d * 0.415);
      for (const x of [-w * 0.46, w * 0.46]) b(w * 0.08, 0.35, d, x, 0.5, 0);
      const n = i.appearance?.detailCount || 3;
      for (let k = 0; k < n; k++)
        b(
          (w * 0.84) / n - 0.015,
          0.15,
          d * 0.72,
          -w * 0.42 + (w * 0.84 * (k + 0.5)) / n,
          0.45,
          d * 0.06,
          a,
        );
      for (let k = 0; k < n; k++)
        b(
          (w * 0.8) / n - 0.025,
          0.28,
          0.12,
          -w * 0.4 + (w * 0.8 * (k + 0.5)) / n,
          0.67,
          -d * 0.28,
          a,
        );
      legs(0.12);
    } else if (i.shape === "bed") {
      b(w, 0.25, d, 0, 0.22, 0);
      b(w * 0.97, 0.2, d * 0.95, 0, 0.44, 0, a);
      b(w, 0.85, 0.08, 0, 0.45, -d / 2 + 0.04);
      for (const x of [-w * 0.24, w * 0.24])
        b(w * 0.4, 0.12, d * 0.18, x, 0.59, -d * 0.32, "#f5f0e8");
      b(w * 0.98, 0.035, d * 0.57, 0, 0.555, d * 0.2, c);
      legs(0.12);
    } else if (i.shape === "chair") {
      legs(0.43);
      b(w, 0.09, d, 0, 0.475, 0);
      b(w, 0.43, 0.07, 0, 0.72, -d * 0.44);
    } else if (i.shape === "table" || i.typeId === "desk") {
      legs(0.71);
      if (i.appearance?.form === "ellipse") ellipse(w, 0.06, d, 0, 0.74, 0);
      else b(w, 0.06, d, 0, 0.74, 0);
    } else if (i.shape === "toilet") {
      ellipse(w * 0.8, 0.38, d * 0.65, 0, 0.21, d * 0.13, "#f1f0e9");
      ellipse(w, 0.07, d * 0.67, 0, 0.43, d * 0.13, "#ffffff");
      ellipse(w * 0.63, 0.008, d * 0.43, 0, 0.47, d * 0.13, "#b9d0d1");
      b(w * 0.85, 0.65, d * 0.25, 0, 0.34, -d * 0.36, "#eeeef0");
    } else if (i.shape === "bathtub" || i.shape === "bath") {
      b(w, 0.5, d, 0, 0.25, 0, "#f6f3eb");
      b(w * 0.82, 0.015, d * 0.68, 0, 0.505, 0, "#afc7c6");
      b(w, 0.055, d * 0.12, 0, 0.52, -d * 0.44, "#fff9ef");
      b(w, 0.055, d * 0.12, 0, 0.52, d * 0.44, "#fff9ef");
      b(0.035, 0.22, 0.035, -w * 0.35, 0.62, -d * 0.37, metal);
      b(0.035, 0.03, 0.16, -w * 0.35, 0.73, -d * 0.3, metal);
    } else if (i.shape === "shower") {
      b(w, 0.08, d, 0, 0.04, 0, "#f1f1e8");
      const glass = new T.MeshStandardMaterial({
        color: "#a9ccd0",
        transparent: true,
        opacity: 0.25,
      });
      mesh(new T.BoxGeometry(w, 1.9, 0.02), glass, g, 0, 1, -d / 2);
      mesh(new T.BoxGeometry(0.02, 1.9, d), glass, g, -w / 2, 1, 0);
      b(0.025, 1.5, 0.025, w * 0.3, 1.2, -d * 0.43, metal);
      b(0.22, 0.035, 0.22, w * 0.3, 1.96, -d * 0.32, metal);
      b(0.12, 0.025, 0.12, 0, 0.09, 0, metal);
      for (const x of [-w / 2, w / 2])
        b(0.025, 1.9, 0.025, x, 1, -d / 2, metal);
    } else if (i.shape === "basin") {
      b(w * 0.4, 0.7, d * 0.4, 0, 0.35, 0, "#e9e6df");
      ellipse(w, 0.13, d, 0, 0.8, 0, "#f8f6ef");
      ellipse(w * 0.72, 0.012, d * 0.65, 0, 0.87, 0, "#acc8c9");
    } else if (i.shape === "ellipse") {
      ellipse(w, 0.65, d, 0, 0.325, 0);
    } else {
      const h =
        i.typeId === "wardrobe"
          ? 2.1
          : i.shape === "fridge" || i.typeId === "home-fridge"
            ? 1.85
            : i.shape === "shelf" || i.shape === "rack"
              ? 1.7
              : 0.88;
      b(w, h, d, 0, h / 2, 0);
      b(w + 0.02, 0.045, d + 0.02, 0, h + 0.022, 0, top);
      const n = Math.max(1, Math.round(w / 0.6));
      for (let k = 0; k < n; k++) {
        b(
          w / n - 0.012,
          h - 0.12,
          0.016,
          -w / 2 + (w * (k + 0.5)) / n,
          h / 2,
          d / 2 + 0.009,
          c,
        );
        b(
          Math.min(0.16, (w / n) * 0.5),
          0.018,
          0.025,
          -w / 2 + (w * (k + 0.5)) / n,
          h - 0.13,
          d / 2 + 0.03,
          metal,
        );
      }
      const fixture =
        i.appearance?.fixture ||
        (i.typeId === "kitchen-sink"
          ? "sink"
          : i.shape === "hob"
            ? "hob"
            : undefined);
      if (fixture === "hob") {
        b(w * 0.85, 0.025, d * 0.75, 0, h + 0.06, 0, "#282d2d");
        for (const x of [-w * 0.22, w * 0.22])
          for (const z of [-d * 0.2, d * 0.2])
            ellipse(w * 0.23, 0.008, d * 0.23, x, h + 0.078, z, "#606a68");
      }
      if (fixture === "sink" || fixture === "basin") {
        ellipse(w * 0.74, 0.018, d * 0.65, 0, h + 0.05, 0, "#8fabad");
        b(0.025, 0.25, 0.025, 0, h + 0.16, -d * 0.3, metal);
        b(0.025, 0.025, 0.17, 0, h + 0.28, -d * 0.2, metal);
      }
    }
  }
  return {
    root,
    walls,
    ceilings,
    updateDoors(position: T.Vector3, dt: number, walk: boolean) {
      for (const door of doors) {
        const near =
          Math.hypot(position.x - door.center.x, position.z - door.center.z) <
          1.55;
        const target = walk && near ? door.open : door.closed;
        door.pivot.rotation.y = T.MathUtils.lerp(
          door.pivot.rotation.y,
          target,
          1 - Math.exp(-dt * 7),
        );
      }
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
