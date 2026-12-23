import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  blocks,
  resolution as n,
  type PhotoModel,
} from "../../../plan/items/photo-model.ts";

export function photoWorkshop(invalidate?: () => void) {
  const cache = new Map<string, T.MeshStandardMaterial>();
  const pending: Promise<void>[] = [];
  let disposed = false;
  function material(view: string) {
    const old = cache.get(view);
    if (old) return old;
    const mat = new T.MeshStandardMaterial({ roughness: 0.82 });
    cache.set(view, mat);
    if (typeof document !== "undefined")
      pending.push(
        new Promise<void>((resolve) => {
          new T.TextureLoader().load(
            view,
            (texture) => {
              if (disposed) texture.dispose();
              else {
                texture.colorSpace = T.SRGBColorSpace;
                mat.map = texture;
                mat.needsUpdate = true;
                invalidate?.();
              }
              resolve();
            },
            undefined,
            () => resolve(),
          );
        }),
      );
    return mat;
  }
  function make(g: T.Group, model: PhotoModel, w: number, d: number) {
    const h = model.height / 1000;
    const [front, side, back = front, top] = model.views;
    const faces = [side, side, top, undefined, front, back];
    const solid = new T.MeshStandardMaterial({ color: "#948474" });
    const pieces = blocks(model.masks).map((b) => {
      const geo = new T.BoxGeometry(
        ((b.right - b.left) / n) * w,
        ((b.bottom - b.top) / n) * h,
        ((b.far - b.near) / n) * d,
      );
      geo.translate(
        ((b.left + b.right) / (2 * n) - 0.5) * w,
        (1 - (b.top + b.bottom) / (2 * n)) * h,
        (0.5 - (b.near + b.far) / (2 * n)) * d,
      );
      const { position: p, uv } = geo.attributes;
      for (let i = 0; i < p.count; i++) {
        const face = Math.floor(i / 4);
        const x = p.getX(i) / w + 0.5,
          y = p.getY(i) / h,
          z = 0.5 - p.getZ(i) / d;
        uv.setXY(
          i,
          face < 2 ? z : face === 5 && model.views[2] ? 1 - x : x,
          face === 2 ? z : y,
        );
      }
      return geo;
    });
    if (!pieces.length) return;
    const geo = mergeGeometries(pieces)!;
    const indices: number[] = [];
    for (let face = 0; face < 6; face++) {
      const start = indices.length;
      for (let j = 0; j < pieces.length; j++)
        for (let k = 0; k < 6; k++)
          indices.push(geo.index!.getX(j * 36 + face * 6 + k));
      geo.addGroup(start, indices.length - start, face);
    }
    geo.setIndex(indices);
    pieces.forEach((p) => p.dispose());
    const mesh = new T.Mesh(
      geo,
      faces.map((v) => (v ? material(v) : solid)),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    geo.addEventListener("dispose", () => solid.dispose());
    g.add(mesh);
  }
  return {
    make,
    ready: () => Promise.all(pending),
    dispose() {
      disposed = true;
      for (const mat of cache.values()) {
        mat.map?.dispose();
        mat.dispose();
      }
      cache.clear();
    },
  };
}
