import {
  blank,
  rectangle,
  uid,
  makeItem,
  project,
  distance,
  validOpening,
  validatePlan,
  netArea,
} from "../model.ts";
import type { Plan, Room, Point } from "../model.ts";
import { mountDecor } from "../geometry/placement.ts";
import { wallMounted, isRug } from "../items/decor.ts";
import { catalogue } from "../items/catalogue.ts";
import { floorPresets } from "../floor-presets.ts";

export type ApartmentSize = 1 | 2 | 3 | 4;
export type ApartmentLayout = ApartmentSize | "loft" | "city" | "family";
export const apartmentTemplates: {
  id: ApartmentLayout;
  count: ApartmentSize;
  name: string;
  description: string;
}[] = [
  {
    id: 1,
    count: 1,
    name: "1-room apartment",
    description: "Studio, kitchen, bathroom & entry",
  },
  {
    id: 2,
    count: 2,
    name: "2-room apartment",
    description: "Living room, 1 bedroom, kitchen & bathroom",
  },
  {
    id: 3,
    count: 3,
    name: "3-room apartment",
    description: "Living room, 2 bedrooms, kitchen & bathroom",
  },
  {
    id: 4,
    count: 4,
    name: "4-room apartment",
    description: "Living room, 3 bedrooms, kitchen & bathroom",
  },
  {
    id: "loft",
    count: 1,
    name: "Open studio",
    description: "Sleeping nook, kitchenette and a separate entry with storage",
  },
  {
    id: "city",
    count: 2,
    name: "City one-bedroom",
    description:
      "Open kitchen and lounge, double bedroom and compact entrance hall",
  },
  {
    id: "family",
    count: 3,
    name: "Family two-bedroom",
    description:
      "Open living space, separate bedroom wing and a window-side study",
  },
];
export function apartment(layout: ApartmentLayout, furnished = true): Plan {
  const template = apartmentTemplates.find((t) => t.id === layout);
  if (!template) throw Error("Unknown apartment layout.");
  const { count } = template;

  const p = blank("Home");
  p.name = template.name;
  const addRoom = (
    name: string,
    x: number,
    y: number,
    w: number,
    h: number,
    finish: string,
  ): Room => {
    rectangle(p, { x, y }, { x: x + w, y: y + h }, name);
    const r = p.rooms.at(-1)!;
    r.floor = structuredClone(floorPresets.find((f) => f.id === finish)!.floor);
    return r;
  };
  const object = (
    typeId: string,
    x: number,
    y: number,
    width?: number,
    depth?: number,
    rotation = 0,
    label?: string,
  ) => {
    const type = catalogue.find((t) => t.id === typeId)!;
    const v = {
      ...type.variants[0],
      id: uid(),
      name: "Template · " + type.name,
      fixed: false,
    };
    delete v.sku;
    delete v.price;
    delete v.currency;
    if (width) v.width = width;
    if (depth) v.depth = depth;
    const i = makeItem(type, v, { x, y });
    i.rotation = rotation;
    if (label) i.label = label;
    const soft = ["sofa", "bed", "chair"].includes(i.shape);
    i.appearance = {
      material: soft
        ? "fabric"
        : ["table", "cabinet"].includes(i.shape)
          ? "wood"
          : "plain",
      accentColor: "#e8dfcf",
    };
    if (soft) i.variant.color = i.shape === "bed" ? "#d1cbbd" : "#96a69b";
    if (i.shape === "bed") i.appearance.accentColor = "#a3afa0";
    if (["bath", "bathtub", "basin", "toilet"].includes(i.shape)) {
      i.variant.color = "#eae9e0";
      i.appearance.accentColor = "#c5cac2";
    }
    if (typeId === "kitchen-base" || typeId === "sink-cabinet")
      i.variant.color = "#d9d8ca";
    if (typeId === "sink-cabinet") i.appearance.fixture = "sink";
    if (typeId === "home-fridge") {
      i.variant.color = "#b4beba";
      i.appearance.material = "metal";
      i.appearance.accentColor = "#d4dcd5";
    }
    if (isRug(i) || i.shape === "floor-lamp") i.appearance.material = "fabric";
    if (i.shape === "plant") i.appearance.accentColor = "#d0a589";
    p.items.push(i);
  };
  const bedroom = (name: string, x: number, y: number, w: number) => {
    addRoom(name, x, y, w, 4400, "oak");
    object("round-rug", x + 1850, y + 2380);
    object("floor-lamp", x + 650, y + 850);
    object("bed", x + 1800, y + 1500);
    object("wardrobe", x + 2200, y + 3900);
    object("desk", x + 700, y + 3200);
  };
  const kitchen = (x: number, y: number, w: number) => {
    addRoom("Kitchen", x, y, w, 2400, "tile");
    object("wall-clock", x + 1450, y + 100);
    object("kitchen-base", x + 600, y + 500);
    object("sink-cabinet", x + 1200, y + 500, 600, 600);
    object("kitchen-base", x + 1800, y + 500);
    p.items.at(-1)!.appearance!.fixture = "hob";
    object("home-fridge", x + w - 800, y + 1600, 1000, 700);
  };
  const bath = (x: number, y: number, w: number) => {
    addRoom("Bathroom", x, y, w, 2400, "stone");
    object("bathroom-basin", x + 500, y + 500, 600, 450);
    object("toilet", x + w - 400, y + 550);
    object(
      "bathtub",
      x + w / 2,
      y + 1650,
      Math.min(1700, w - 250),
      750,
      0,
      "Bathtub",
    );
  };
  const doors: Point[] = [],
    windows: { point: Point; width: number }[] = [];
  if (typeof layout === "string") {
    const studio = layout === "loft";
    const family = layout === "family";
    const width = studio ? 5600 : 5200;
    const depth = studio ? 4600 : family ? 5400 : 6400;
    addRoom(
      studio ? "Living & sleeping" : "Living & kitchen",
      0,
      0,
      width,
      depth,
      "oak",
    );
    // Run the kitchen down the west wall, leaving the window wall clear.
    object("home-fridge", 480, 750, 700, 700, 270);
    object("sink-cabinet", 430, 1400, 600, 600, 270);
    object("kitchen-base", 430, 2000, 600, 600, 270);
    object("kitchen-base", 430, 2600, 600, 600, 270);
    p.items.at(-1)!.appearance!.fixture = "hob";
    object("kitchen-base", 430, 3200, 600, 600, 270);
    if (family) {
      object("table", 3200, 4100, 1400, 800);
      for (const x of [2840, 3560]) {
        object("chair", x, 3400);
        object("chair", x, 4800, 500, 550, 180);
      }
    } else {
      object("table", 2080, 1740, 800, 1200);
      object("chair", 2080, 840);
      object("chair", 2080, 2650, 500, 550, 180);
    }
    windows.push(
      { point: { x: 2000, y: 0 }, width: 1600 },
      { point: { x: 4120, y: 0 }, width: 1500 },
    );
    if (studio) {
      object("bed", 4470, 1310, 1600, 2100);
      object("woven-rug", 3850, 3300, 1750, 1400);
      object("sofa", 4830, 3520, 1600, 900, 90);
      object("floor-lamp", 5150, 2530, 300, 300);
    } else {
      object("sofa", 4350, 1660, 2200, 950, 90);
      object("woven-rug", 3590, 1670, 1800, 2400);
      object("table", 3400, 1660, 560, 980);
      object("plant", 4630, 3280);
      if (!family) {
        object("desk", 480, 4430, 1250, 640, 270);
        object("chair", 1150, 4430, 500, 550, 90);
      }
      windows.push({ point: { x: 0, y: 4400 }, width: 1100 });
    }
    if (layout === "city") {
      addRoom("Bedroom 1", 5200, 0, 3800, 4000, "carpet");
      object("bed", 7180, 1340);
      object("wardrobe", 7860, 3500);
      object("floor-lamp", 5850, 680);
      addRoom("Entry", 5200, 4000, 1600, 2400, "tile");
      bath(6800, 4000, 2200);
      doors.push(
        { x: 5200, y: 4730 },
        { x: 6000, y: 4000 },
        { x: 6800, y: 5040 },
        { x: 6000, y: 6400 },
      );
      windows.push(
        { point: { x: 7160, y: 0 }, width: 1800 },
        { point: { x: 3200, y: 6400 }, width: 1800 },
      );
    } else {
      const entryWidth = width - 2200;
      addRoom("Entry", 0, depth, entryWidth, 2400, "tile");
      object("wardrobe", 480, depth + 1200, 1700, 600, 270);
      bath(entryWidth, depth, 2200);
      doors.push(
        { x: 1800, y: depth },
        { x: entryWidth, y: depth + 1180 },
        { x: 1670, y: depth + 2400 },
      );
      if (family) {
        addRoom("Study hall", 5200, 0, 1400, 7800, "oak");
        object("desk", 5900, 500, 1100, 600);
        object("chair", 5900, 1160, 500, 550, 180);
        doors.push({ x: 5200, y: 4340 });
        windows.push({ point: { x: 5900, y: 0 }, width: 1000 });
        for (const y of [0, 3900]) {
          addRoom(y ? "Bedroom 2" : "Bedroom 1", 6600, y, 3600, 3900, "carpet");
          object("bed", 8640, y + 1340, y ? 1100 : 1600, 2100);
          object("wardrobe", 9010, y + 3400);
          object("floor-lamp", 7130, y + 620);
          doors.push({ x: 6600, y: y + 2850 });
          windows.push({ point: { x: 10200, y: y + 1790 }, width: 1500 });
        }
      }
    }
  } else if (count === 1) {
    addRoom("Living & sleeping", 0, 0, 6000, 4100, "oak");
    object("woven-rug", 1450, 1560, 1950, 1300);
    object("landscape", 1040, 130);
    object("plant", 2820, 690);
    object("floor-lamp", 360, 540);
    object("sofa", 1400, 850);
    object("bed", 4500, 1500);
    object("table", 1900, 2700);
    object("chair", 900, 2700, undefined, undefined, 90);
    object("chair", 2900, 2700, undefined, undefined, 270);
    kitchen(0, 4100, 3000);
    addRoom("Entry", 3000, 4100, 1200, 2400, "tile");
    bath(4200, 4100, 1800);
    doors.push(
      { x: 3600, y: 4100 },
      { x: 3000, y: 5300 },
      { x: 4200, y: 5300 },
      { x: 3600, y: 6500 },
    );
    windows.push(
      { point: { x: 2600, y: 0 }, width: 1600 },
      { point: { x: 5000, y: 0 }, width: 1300 },
      { point: { x: 1500, y: 6500 }, width: 1200 },
    );
  } else {
    const width = count === 4 ? 12000 : count === 3 ? 9600 : 8400;
    addRoom("Living & dining", 0, 0, 4800, 4400, "herringbone");
    object("woven-rug", 1600, 1720);
    object("landscape", 1370, 130);
    object("plant", 2890, 680);
    object("floor-lamp", 470, 640);
    object("sofa", 1600, 900);
    object("table", 3300, 3000);
    object("chair", 3300, 2200);
    object("chair", 3300, 3800, undefined, undefined, 180);
    bedroom("Bedroom 1", 4800, 0, count === 3 ? 4800 : 3600);
    if (count === 4) bedroom("Bedroom 2", 8400, 0, 3600);
    addRoom("Hall", 0, 4400, width, 1200, "oak");
    const serviceWidth = count === 3 ? 6000 : count === 4 ? 8400 : width;
    const kitchenWidth = count === 3 ? 3600 : 4800;
    kitchen(0, 5600, kitchenWidth);
    bath(kitchenWidth, 5600, serviceWidth - kitchenWidth);
    if (count >= 3)
      bedroom(`Bedroom ${count - 1}`, serviceWidth, 5600, width - serviceWidth);
    doors.push(
      { x: 1200, y: 4400 },
      { x: 5400, y: 4400 },
      { x: 0, y: 5000 },
      { x: kitchenWidth - 500, y: 5600 },
      { x: serviceWidth - 500, y: 5600 },
    );
    if (count === 4) doors.push({ x: 9000, y: 4400 });
    if (count >= 3) doors.push({ x: serviceWidth + 600, y: 5600 });
    windows.push(
      { point: { x: 3000, y: 0 }, width: 1600 },
      { point: { x: 7000, y: 0 }, width: 1400 },
      { point: { x: 1800, y: 8000 }, width: 1400 },
    );
    if (count === 4) windows.push({ point: { x: 10600, y: 0 }, width: 1400 });
    if (count >= 3)
      windows.push({
        point: { x: serviceWidth + 1800, y: 10000 },
        width: 1400,
      });
  }
  // Normalized shared boundaries have one wall record. Use thicker exterior walls.
  const owners = (a: Point, b: Point) =>
    p.rooms.filter((r) =>
      r.points.some(
        (q, k) =>
          (distance(q, a) < 1 &&
            distance(r.points[(k + 1) % r.points.length], b) < 1) ||
          (distance(q, b) < 1 &&
            distance(r.points[(k + 1) % r.points.length], a) < 1),
      ),
    );
  for (const w of p.walls)
    w.thickness = owners(w.a, w.b).length === 1 ? 200 : 120;
  const opening = (point: Point, kind: "door" | "window", width: number) => {
    const wall = p.walls.find((w) => distance(project(point, w).p, point) < 1);
    if (!wall) throw Error("Template opening has no wall.");
    const o = {
      id: uid(),
      wallId: wall.id,
      t: project(point, wall).t,
      width,
      kind,
      flip: false,
    };
    if (count === 1 && point.x === 3000 && point.y === 5300) o.flip = true;
    if (typeof layout === "string" && kind === "door") {
      // Bathroom doors open into the entry, away from the bath.
      const bathX = layout === "city" ? 6800 : layout === "loft" ? 3400 : 3000;
      if (point.x === bathX) o.flip = wall.b.y < wall.a.y;
      if (layout === "family" && point.x === 6600) o.flip = wall.b.y > wall.a.y;
    }
    if (!validOpening(p, o)) throw Error("Template opening does not fit.");
    p.openings.push(o);
  };
  const south = Math.max(...p.rooms.flatMap((r) => r.points.map((v) => v.y)));
  for (const q of doors)
    opening(q, "door", q.x === 0 || q.y === south ? 900 : 800);
  for (const q of windows) opening(q.point, "window", q.width);
  for (const i of p.items) if (wallMounted(i)) mountDecor(p, i);
  if (!furnished) p.items = [];
  return validatePlan(p);
}
export function apartmentArea(p: Plan) {
  return p.rooms.reduce((sum, r) => sum + netArea(r, p), 0) / 1e6;
}
