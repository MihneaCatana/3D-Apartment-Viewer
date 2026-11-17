import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Item } from "./model.ts";
/** Locally generated materials and parametric furniture keep edited footprints and colours. */
export function furnitureWorkshop() {
  const textures: T.Texture[] = [];
  const materials = new Map<string, T.MeshPhysicalMaterial>();
  const pattern = (kind: string) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const data = ctx.createImageData(256, 256);
    let seed = 917;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        let v = 128;
        if (kind === "fabric")
          v =
            125 +
            Math.sin((x * Math.PI) / 2) * 19 +
            Math.cos((y * Math.PI) / 2) * 19 +
            random() * 18;
        else if (kind === "wood")
          v =
            145 +
            25 * Math.sin(x * 0.32 + Math.sin(y * 0.025) * 1.5) +
            12 * Math.sin(x * 0.92 + y * 0.004) +
            random() * 8;
        else
          v =
            150 +
            Math.sin(x * 0.03 + y * 0.023 + Math.sin(y * 0.04)) * 10 +
            random() * 7;
        const k = (y * 256 + x) * 4;
        data.data.set([v, v, v, 255], k);
      }
    ctx.putImageData(data, 0, 0);
    const t = new T.CanvasTexture(canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(kind === "fabric" ? 5 : 2, kind === "fabric" ? 5 : 2);
    textures.push(t);
    return t;
  };
  const maps = {
    fabric: pattern("fabric"),
    wood: pattern("wood"),
    stone: pattern("stone"),
    boucle: pattern("fabric"),
    leather: pattern("stone"),
  };
  const material = (color: string, kind = "plain") => {
    const key = color + kind;
    if (materials.has(key)) return materials.get(key)!;
    const m = new T.MeshPhysicalMaterial({
      color,
      roughness:
        kind === "metal"
          ? 0.27
          : kind === "ceramic"
            ? 0.19
            : kind === "fabric"
              ? 0.94
              : 0.55,
      metalness: kind === "metal" ? 0.9 : 0,
      sheen: ["fabric", "linen", "boucle", "velvet"].includes(kind) ? 1 : 0,
      sheenColor: new T.Color(color).lerp(new T.Color("#ffffff"), 0.25),
      sheenRoughness: kind === "velvet" ? 0.35 : 0.85,
      clearcoat: kind === "leather" ? 0.12 : kind === "lacquer" ? 0.65 : 0,
      clearcoatRoughness: kind === "leather" ? 0.5 : 0.18,
    });
    const mapKind =
      kind === "walnut"
        ? "wood"
        : ["linen", "velvet"].includes(kind)
          ? "fabric"
          : kind;
    if (mapKind in maps) {
      const texture = maps[mapKind as keyof typeof maps];
      m.bumpMap = texture;
      m.bumpScale =
        kind === "boucle"
          ? 0.014
          : kind === "leather"
            ? 0.002
            : ["linen", "fabric"].includes(kind)
              ? 0.004
              : kind === "velvet"
                ? 0.001
                : 0.002;
      m.roughness =
        kind === "velvet"
          ? 0.66
          : kind === "leather"
            ? 0.48
            : kind === "boucle"
              ? 0.98
              : kind === "metal"
                ? 0.25
                : 0.72;
      m.roughnessMap = kind === "leather" ? null : texture;
      if (kind === "leather") m.roughness = 0.58;
      if (mapKind === "wood") m.map = texture;
    }
    materials.set(key, m);
    return m;
  };
  const add = (
    g: T.Group,
    geometry: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) => {
    const o = new T.Mesh(geometry, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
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
        3,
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
      new T.CylinderGeometry(rTop, r, dir.length(), 12),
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
    const o = add(g, new T.LatheGeometry(profile, 48), m, 0, y, 0);
    o.scale.set(w, Math.min(w, d) * 0.65, d);
    return o;
  };
  function make(i: Item) {
    const g = new T.Group();
    g.name = "furniture-" + i.typeId;
    const w = i.variant.width / 1000,
      d = i.variant.depth / 1000,
      c = i.variant.color,
      a = i.appearance?.accentColor || "#e8e1d4",
      body = material(
        i.appearance?.frontColor || c,
        i.appearance?.surfaceFinish || i.appearance?.material || "wood",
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
        new T.Vector3(x * 1.06, 0.025, z * 1.06),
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
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points),
          20,
          0.013,
          10,
          false,
        ),
        chrome,
        0,
        0,
        0,
      );
      rb(0.07, 0.016, 0.025, 0.045, y + 0.06, z, chrome);
    };
    if (i.shape === "sofa") {
      legs(0.16);
      rb(w * 0.98, 0.22, d * 0.95, 0, 0.25, 0, fabric, 0.065);
      rb(w * 0.98, 0.53, d * 0.17, 0, 0.59, -d * 0.4, fabric, 0.07);
      for (const x of [-w * 0.455, w * 0.455])
        rb(w * 0.09, 0.41, d * 0.94, x, 0.47, 0, fabric, 0.06);
      const chaise = i.appearance?.form?.startsWith("chaise"),
        side = i.appearance?.form === "chaise-left" ? -1 : 1,
        n = i.appearance?.detailCount || 3;
      for (let k = 0; k < n; k++) {
        const x = -w * 0.405 + (w * 0.81 * (k + 0.5)) / n;
        const long = chaise && (side < 0 ? k === 0 : k === n - 1);
        const depth = long ? d * 0.78 : d * 0.65;
        rb(
          (w * 0.81) / n - 0.016,
          0.17,
          depth,
          x,
          0.445,
          long ? d * 0.07 : d * 0.03,
          fabric,
          0.065,
        );
        const cushion = rb(
          (w * 0.81) / n - 0.02,
          0.35,
          d * 0.19,
          x,
          0.67,
          -d * 0.27,
          accent,
          0.07,
        );
        cushion.rotation.x = -0.12;
        // Fine piping gives each cushion a sewn edge rather than a solid block.
        rb(
          (w * 0.81) / n - 0.026,
          0.009,
          depth * 0.93,
          x,
          0.512,
          long ? d * 0.07 : d * 0.03,
          material(c, "fabric"),
          0.004,
        );
      }
      for (const x of [-w * 0.31, w * 0.31]) {
        const pillow = rb(
          w * 0.18,
          0.28,
          0.13,
          x,
          0.66,
          -d * 0.12,
          accent,
          0.065,
        );
        pillow.rotation.z = x < 0 ? -0.14 : 0.14;
      }
    } else if (i.shape === "bed") {
      legs(0.14);
      rb(w, 0.25, d, 0, 0.25, 0, body, 0.035);
      rb(w * 1.01, 0.94, 0.12, 0, 0.5, -d * 0.465, fabric, 0.06);
      if ((i.appearance?.headboard || "channel") === "channel") {
        for (let k = 0; k < Math.max(2, Math.round(w / 0.35)); k++)
          rb(
            0.007,
            0.78,
            0.008,
            -w * 0.44 +
              (k * w * 0.88) / (Math.max(2, Math.round(w / 0.35)) - 1),
            0.53,
            -d * 0.4,
            accent,
            0.003,
          );
      } else if (i.appearance?.headboard === "tufted") {
        for (let row = 0; row < 3; row++)
          for (let k = 0; k < Math.max(3, Math.floor(w / 0.22)); k++) {
            const x =
              -w * 0.42 +
              (k * w * 0.84) / (Math.max(3, Math.floor(w / 0.22)) - 1);
            oval(
              g,
              0.025,
              0.025,
              0.012,
              x,
              0.27 + row * 0.23,
              -d * 0.395,
              accent,
            );
          }
      }
      rb(
        w * 0.96,
        0.25,
        d * 0.93,
        0,
        0.47,
        0,
        material("#f0eadf", "fabric"),
        0.09,
      );
      rb(w * 0.97, 0.075, d * 0.65, 0, 0.615, d * 0.14, fabric, 0.035);
      rb(w * 0.97, 0.045, d * 0.16, 0, 0.66, -d * 0.11, accent, 0.02);
      const pillowCount = i.appearance?.detailCount || 2;
      for (let k = 0; k < pillowCount; k++) {
        const x = -w * 0.46 + (w * 0.92 * (k + 0.5)) / pillowCount;
        const pillow = rb(
          (w * 0.88) / pillowCount,
          0.13,
          d * 0.22,
          x,
          0.66,
          -d * 0.3,
          material("#f4eee5", "fabric"),
          0.06,
        );
        pillow.rotation.y = x < 0 ? 0.05 : -0.05;
      }
      for (const x of [-w * 0.487, w * 0.487])
        rb(0.025, 0.19, d * 0.6, x, 0.52, d * 0.17, fabric, 0.012);
    } else if (i.shape === "chair") {
      legs(0.45);
      rb(w * 0.94, 0.09, d * 0.83, 0, 0.46, d * 0.04, wood, 0.035);
      rb(w * 0.87, 0.07, d * 0.75, 0, 0.52, d * 0.04, fabric, 0.035);
      // Bowed back shell built as a continuous smooth arc.
      const shape = new T.Shape();
      shape.moveTo(-w * 0.46, 0);
      shape.quadraticCurveTo(0, -d * 0.19, w * 0.46, 0);
      shape.lineTo(w * 0.46, 0.045);
      shape.quadraticCurveTo(0, -d * 0.12, -w * 0.46, 0.045);
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, {
        depth: 0.39,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.012,
        bevelThickness: 0.012,
      });
      const back = add(g, geo, wood, 0, 0.56, -d * 0.36);
      back.rotation.x = -Math.PI / 2;
      rb(w * 0.78, 0.27, 0.06, 0, 0.72, -d * 0.37, fabric, 0.028);
    } else if (i.shape === "table") {
      legs(0.72);
      const ellipse = i.appearance?.form === "ellipse";
      if (ellipse) {
        const geo = new T.CylinderGeometry(1, 1, 0.045, 64);
        const o = add(g, geo, body, 0, 0.75, 0);
        o.scale.set(w / 2, 1, d / 2);
      } else rb(w, 0.055, d, 0, 0.75, 0, body, 0.025);
      for (const z of [-d * 0.33, d * 0.33])
        rb(w * 0.78, 0.09, 0.035, 0, 0.67, z, wood);
    } else if (i.shape === "toilet") {
      oval(g, w * 0.65, 0.35, d * 0.56, 0, 0.19, d * 0.08, ceramic);
      bowl(g, w * 0.92, d * 0.7, 0.35, ceramic);
      const seat = add(
        g,
        new T.TorusGeometry(1, 0.11, 12, 56),
        ceramic,
        0,
        0.445,
        d * 0.07,
      );
      seat.rotation.x = -Math.PI / 2;
      seat.scale.set(w * 0.405, d * 0.29, 0.15);
      rb(w * 0.87, 0.58, d * 0.24, 0, 0.4, -d * 0.34, ceramic, 0.045);
      rb(w * 0.89, 0.035, d * 0.26, 0, 0.71, -d * 0.34, ceramic, 0.015);
      rb(0.07, 0.008, 0.04, 0, 0.731, -d * 0.34, chrome);
    } else if (i.shape === "basin") {
      rb(w * 0.33, 0.69, d * 0.38, 0, 0.36, 0, ceramic, 0.055);
      bowl(g, w * 0.96, d * 0.92, 0.78, ceramic);
      tap(0.83);
    } else if (i.shape === "bathtub" || i.shape === "bath") {
      // A hollow inner bowl and broad ceramic rim, rather than a filled blue rectangle.
      const profile = [
        [0, 0],
        [0.25, 0],
        [0.4, 0.04],
        [0.49, 0.4],
        [0.5, 0.51],
        [0.47, 0.53],
        [0.44, 0.49],
        [0.37, 0.12],
        [0.22, 0.09],
        [0, 0.09],
      ].map(([x, y]) => new T.Vector2(x, y));
      const tub = add(g, new T.LatheGeometry(profile, 64), ceramic, 0, 0.02, 0);
      tub.scale.set(w, 1, d);
      tap(0.55, -d * 0.33);
    } else if (
      [
        "cabinet",
        "counter",
        "corner",
        "fridge",
        "oven",
        "dishwasher",
        "shelf",
        "rack",
      ].includes(i.shape)
    ) {
      const tall =
          i.typeId === "wardrobe" ||
          i.shape === "fridge" ||
          i.shape === "shelf" ||
          i.shape === "rack",
        h = tall ? (i.typeId === "wardrobe" ? 2.1 : 1.85) : 0.88;
      rb(w * 0.94, 0.1, d * 0.9, 0, 0.06, 0, dark, 0.008);
      rb(w, h - 0.12, d, 0, (h + 0.12) / 2, 0, body, 0.012);
      const n = i.appearance?.detailCount || Math.max(1, Math.round(w / 0.6));
      for (let k = 0; k < n; k++) {
        const x = -w / 2 + (w * (k + 0.5)) / n;
        rb(
          w / n - 0.008,
          h - 0.15,
          0.024,
          x,
          (h + 0.12) / 2,
          d / 2,
          body,
          0.007,
        );
        rod(
          g,
          new T.Vector3(x - 0.06, h - 0.12, d / 2 + 0.04),
          new T.Vector3(x + 0.06, h - 0.12, d / 2 + 0.04),
          0.007,
          chrome,
        );
      }
      if (i.shape === "fridge") {
        rb(w * 0.96, 0.025, 0.025, 0, 0.68, d / 2 + 0.02, dark, 0.005);
        rb(0.025, 0.43, 0.04, w * 0.34, 1.28, d / 2 + 0.04, chrome, 0.01);
      } else if (i.shape === "oven") {
        rb(w * 0.9, 0.48, 0.03, 0, 0.4, d / 2 + 0.025, dark, 0.02);
        rb(
          w * 0.73,
          0.32,
          0.015,
          0,
          0.4,
          d / 2 + 0.045,
          material("#141d20", "metal"),
          0.012,
        );
        rb(w * 0.66, 0.025, 0.04, 0, 0.65, d / 2 + 0.065, chrome);
        for (const x of [-w * 0.25, w * 0.25])
          oval(g, 0.05, 0.05, 0.03, x, 0.77, d / 2 + 0.04, chrome);
      } else if (i.shape === "dishwasher") {
        rb(w * 0.95, 0.11, 0.025, 0, 0.79, d / 2 + 0.025, chrome);
        rb(0.12, 0.025, 0.01, w * 0.2, 0.81, d / 2 + 0.045, dark);
      } else if (!tall)
        rb(w + 0.01, 0.04, d + 0.01, 0, h + 0.02, 0, top, 0.008);
      if (i.shape === "shelf") {
        for (let k = 1; k < 5; k++) {
          rb(w * 0.94, 0.035, d * 0.88, 0, (h * k) / 5, d * 0.05, body);
          for (let j = 0; j < 4; j++)
            rb(
              w * 0.1,
              0.21,
              d * 0.5,
              -w * 0.34 + j * w * 0.18,
              (h * k) / 5 + 0.12,
              d * 0.05,
              material(["#827e68", "#a16e58", "#b6af91", "#5b706d"][j]),
            );
        }
      }
      const fixture = i.appearance?.fixture;
      if (fixture === "sink" || fixture === "basin") {
        bowl(g, w * 0.72, d * 0.68, h + 0.035, chrome);
        tap(h + 0.09);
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
    } else return undefined;
    if (i.appearance?.mirrored) g.scale.x = -1;
    g.userData.furniture = true;
    return g;
  }
  return {
    make,
    dispose() {
      textures.forEach((t) => t.dispose());
      materials.clear();
    },
  };
}
