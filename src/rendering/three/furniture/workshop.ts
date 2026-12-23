import {photoWorkshop} from "./photo.ts";
import * as T from "three";
import type { Item } from "../../../plan/model.ts";
import { createMaterials } from "./materials.ts";
import { parts, type Builder } from "./parts.ts";
import { layer } from "../../../plan/items/decor.ts";
import { rug, landscape, clock, lamp, plant } from "./decor.ts";
import { bed, sofa } from "./upholstery.ts";
import { chair, table } from "./dining.ts";
import { cabinet } from "./storage.ts";
import { toilet, bath, basin, shower } from "./fixtures.ts";
import { basket, rack, shelf } from "./retail.ts";
import { apartmentModels } from "./apartment.ts";

const shapes = new Map<string, Builder>(
  Object.entries({
    ...apartmentModels,
    rug,
    "round-rug": rug,
    print: landscape,
    clock,
    "floor-lamp": lamp,
    plant,
    bed,
    sofa,
    chair,
    table,
    cabinet,
    counter: cabinet,
    corner: cabinet,
    fridge: cabinet,
    oven: cabinet,
    dishwasher: cabinet,
    hob: cabinet,
    toilet,
    bath,
    bathtub: bath,
    basin,
    shower,
    bin: basket,
    rack,
    shelf,
    ellipse: ({ g, w, d, add, body }) => {
      add(
        g,
        new T.CylinderGeometry(1, 1, 0.65, 48),
        body,
        0,
        0.325,
        0,
      ).scale.set(w / 2, 1, d / 2);
    },
  } satisfies Record<string, Builder>),
);

// Specialize a catalogue entry without changing its 2D symbol or stored shape.
const models = new Map<string, Builder>([["kitchen-sink", cabinet]]);
export function builderFor(item: Pick<Item, "typeId" | "shape">) {
  return models.get(item.typeId) ?? shapes.get(item.shape);
}
export function furnitureWorkshop(onChange?: () => void) {
  const photos = photoWorkshop(onChange);
  const materials = createMaterials(onChange);
  function make(i: Item) {
    const ctx = parts(i, materials.material);
    const build = builderFor(i) ?? cabinet;
    if(i.variant.photoModel) photos.make(ctx.g,i.variant.photoModel,ctx.w,ctx.d);
    else build(ctx);
    const { g, w, d } = ctx;
    materials.prepare(g);
    // Keep small custom sizes and protruding hardware inside the planning footprint.
    const bounds = new T.Box3().setFromObject(g, true);
    g.scale.x = Math.min(1, w / (2 * Math.max(-bounds.min.x, bounds.max.x)));
    g.scale.z = Math.min(1, d / (2 * Math.max(-bounds.min.z, bounds.max.z)));
    if (i.appearance?.mirrored) g.scale.x *= -1;
    if (layer(i) === 0) {
      const patch = new T.Mesh(new T.PlaneGeometry(w, d), materials.contact);
      patch.rotation.x = -Math.PI / 2;
      patch.position.y = 0.007;
      g.add(patch);
    }
    g.userData.furniture = true;
    return g;
  }
  return {
    make,
    material: materials.material,
    prepare: materials.prepare,
    ready: () => Promise.all([materials.ready(),photos.ready()]),
    dispose: () => { photos.dispose(); materials.dispose(); },
  };
}
