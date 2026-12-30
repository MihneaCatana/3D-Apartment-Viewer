import * as T from "three";

// Linear tile size in metres, mean encoded luminance and contrast of each scan.
// The colour channel is used as a relative reflectance, preserving custom tints.
const scans = {
  wood: ["oak_veneer_01", 1.12, 130, 2.1, 1.3],
  linen: ["rough_linen", 0.43, 168, 2.2, 1.1],
  fabric: ["poly_wool_herringbone", 0.49, 118, 1.6, 1.1],
  boucle: ["wool_boucle", 0.245, 110, 0.38, 1.5],
  leather: ["brown_leather", 0.48, 51, 1.1, 0.68],
  stone: ["marble_01", 1.45, 159, 2.6, 0.6],
} as const;
type Scan = keyof typeof scans;
const finishes: Partial<Record<string, Scan>> = {
  wood: "wood",
  walnut: "wood",
  linen: "linen",
  fabric: "fabric",
  velvet: "linen",
  boucle: "boucle",
  leather: "leather",
  stone: "stone",
};

export function createMaterials(onChange = () => {}) {
  let disposed = false;
  const loading = new Map<Scan, Promise<T.Texture[]>>();
  const pending = new Set<Promise<void>>();
  const loader = new T.TextureLoader();
  function applyScan(m: T.MeshPhysicalMaterial, key: Scan) {
    const [file, tile, mean, contrast, relief] = scans[key];
    let request = loading.get(key);
    if (!request) {
      request = Promise.all(
        ["diff", "nor_gl", "rough"].map(async (channel) => {
          const map = await loader.loadAsync(
            import.meta.env.BASE_URL + "materials/" + file + "_" + channel + "_1k.jpg",
          );
          if (disposed) {
            map.dispose();
            return map;
          }
          map.wrapS = map.wrapT = T.RepeatWrapping;
          map.repeat.setScalar(1 / tile);
          map.anisotropy = 4;
          textures.push(map);
          return map;
        }),
      );
      loading.set(key, request);
    }
    const task = request
      .then(([color, normal, rough]) => {
        if (disposed) return;
        m.map = color;
        m.normalMap = normal;
        m.roughnessMap = rough;
        m.normalScale.setScalar(m.name === "velvet" ? 0.42 : relief);
        m.onBeforeCompile = (shader) => {
          shader.uniforms.scanBalance = {
            value: new T.Vector2(mean / 255, contrast),
          };
          shader.fragmentShader =
            "uniform vec2 scanBalance;\n" +
            shader.fragmentShader.replace(
              "#include <map_fragment>",
              `
       float grain = dot(texture2D(map,vMapUv).rgb,vec3(0.2126,0.7152,0.0722));
       diffuseColor.rgb *= clamp(1.0 + (grain / scanBalance.x - 1.0) * scanBalance.y,0.25,1.65);
     `,
            );
        };
        m.needsUpdate = true;
        onChange();
      })
      .catch(() => {
        /* Keep the editable base finish if a map is unavailable. */
      });
    pending.add(task);
    task.finally(() => pending.delete(task));
  }
  const textures: T.Texture[] = [];
  // A soft contact patch grounds the product even in the preview without shadow maps.
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let k = 0; k < 64 * 64; k++) {
    const u = ((k % 64) - 31.5) / 32,
      v = (Math.floor(k / 64) - 31.5) / 32;
    pixels[k * 4 + 3] = Math.round(46 * (1 - u ** 4) ** 2 * (1 - v ** 4) ** 2);
  }
  const shade = new T.DataTexture(pixels, 64, 64);
  shade.magFilter = T.LinearFilter;
  shade.needsUpdate = true;
  textures.push(shade);
  const contact = new T.MeshBasicMaterial({
    map: shade,
    transparent: true,
    depthWrite: false,
  });
  const materials = new Map<string, T.MeshPhysicalMaterial>();

  const material = (color: string, kind = "plain") => {
    const id = color + kind;
    const cached = materials.get(id);
    if (cached) return cached;
    const textile = ["linen", "fabric", "velvet", "boucle"].includes(kind);
    const m = new T.MeshPhysicalMaterial({
      name: kind,
      side: kind==="leaf" ? T.DoubleSide : T.FrontSide,
      color,
      metalness: kind === "metal" ? 0.94 : 0,
      roughness:
        kind === "metal"
          ? 0.28
          : kind === "ceramic"
            ? 0.17
            : kind === "lacquer"
              ? 0.3
              : kind === "leather"
                ? 0.77
                : kind === "stone"
                  ? 0.68
                  : textile
                    ? 1
                    : 0.86,
      sheen: kind === "velvet" ? 1 : textile ? 0.36 : 0,
      sheenColor: new T.Color(color).lerp(new T.Color("#fff3e6"), 0.12),
      sheenRoughness: kind === "velvet" ? 0.42 : 0.82,
      clearcoat:
        kind === "leather"
          ? 0.16
          : kind === "lacquer"
            ? 0.72
            : kind === "wood" || kind === "walnut"
              ? 0.12
              : 0,
      clearcoatRoughness: kind === "lacquer" ? 0.16 : 0.44,
      transparent: kind === "glass",
      opacity: kind === "glass" ? 0.21 : 1,
      depthWrite: kind !== "glass",
    });
    materials.set(id, m);
    return m;
  };
  // Only load finishes actually present on the model.
  const used = new WeakSet<T.MeshPhysicalMaterial>();
  function prepare(root: T.Group) {
    if (typeof document === "undefined") return;
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const m = o.material;
      if (!(m instanceof T.MeshPhysicalMaterial) || used.has(m)) return;
      used.add(m);
      const scan = finishes[m.name];
      if (scan) applyScan(m, scan);
    });
  }
  return {
    material,
    contact,
    prepare,
    ready: () => Promise.all(pending),
    dispose() {
      disposed = true;
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
      contact.dispose();
      materials.clear();
    },
  };
}
