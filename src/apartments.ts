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
} from "./model.ts";
import type { Plan, Room, Point } from "./model.ts";
import { mountDecor } from "./placement.ts";
import { wallMounted, isRug } from "./decor.ts";
import { catalogue } from "./catalogue.ts";
import { floorPresets } from "./flooring.ts";

export type ApartmentSize = 1 | 2 | 3 | 4;
export const apartmentTemplates: {
  count: ApartmentSize;
  name: string;
  description: string;
}[] = [
  {
    count: 1,
    name: "1-room apartment",
    description: "Studio, kitchen, bathroom & entry",
  },
  {
    count: 2,
    name: "2-room apartment",
    description: "Living room, 1 bedroom, kitchen & bathroom",
  },
  {
    count: 3,
    name: "3-room apartment",
    description: "Living room, 2 bedrooms, kitchen & bathroom",
  },
  {
    count: 4,
    name: "4-room apartment",
    description: "Living room, 3 bedrooms, kitchen & bathroom",
  },
];
export function apartment(count: ApartmentSize): Plan {
  if (![1, 2, 3, 4].includes(count))
    throw Error("Choose an apartment with 1–4 main rooms.");
  const p = blank("Home");
  p.name = `${count}-room apartment`;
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
    if (['bath','bathtub','basin','toilet'].includes(i.shape)) {
      i.variant.color = "#eae9e0";
      i.appearance.accentColor = "#c5cac2";
    }
    if (typeId === "kitchen-base" || typeId === 'sink-cabinet') i.variant.color = "#d9d8ca";
    if (typeId === 'sink-cabinet') i.appearance.fixture='sink';
    if (typeId === "home-fridge") {
      i.variant.color = "#b4beba";
      i.appearance.material = "metal";
      i.appearance.accentColor = "#d4dcd5";
    }
    if(isRug(i)||i.shape==="floor-lamp") i.appearance.material="fabric";
    if(i.shape==="plant") i.appearance.accentColor="#d0a589";
    p.items.push(i);
  };
  const bedroom = (name: string, x: number, y: number, w: number) => {
    addRoom(name, x, y, w, 4400, "oak");
    object("round-rug", x+1850, y+2380);
    object("floor-lamp", x+650, y+850);
    object("bed", x + 1800, y + 1500);
    object("wardrobe", x + 2200, y + 3900);
    object("desk", x + 700, y + 3200);
  };
  const kitchen = (x: number, y: number, w: number) => {
    addRoom("Kitchen", x, y, w, 2400, "tile");
    object("wall-clock",x+1450,y+100);
    object('kitchen-base',x+600,y+500);
    object('sink-cabinet',x+1200,y+500,600,600);
    object('kitchen-base',x+1800,y+500);
    p.items.at(-1)!.appearance!.fixture='hob';
    object("home-fridge", x + w - 800, y + 1600, 1000, 700);
  };
  const bath = (x: number, y: number, w: number) => {
    addRoom("Bathroom", x, y, w, 2400, "stone");
    object("bathroom-basin", x + 500, y + 500, 600, 450);
    object('toilet',x+w-400,y+550);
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
  if (count === 1) {
    addRoom("Living & sleeping", 0, 0, 6000, 4100, "oak");
    object("woven-rug",1450,1560,1950,1300);
    object("landscape",1040,130);
    object("plant",2820,690);
    object("floor-lamp",360,540);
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
    object("woven-rug",1600,1720);
    object("landscape",1370,130);
    object("plant",2890,680);
    object("floor-lamp",470,640);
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
    if (!validOpening(p, o)) throw Error("Template opening does not fit.");
    p.openings.push(o);
  };
  for (const q of doors)
    opening(
      q,
      "door",
      count === 1 && q.y === 6500 ? 900 : q.x === 0 ? 900 : 800,
    );
  for (const q of windows) opening(q.point, "window", q.width);
  for(const i of p.items) if(wallMounted(i)) mountDecor(p,i);
  return validatePlan(p);
}
export function apartmentArea(p: Plan) {
  return p.rooms.reduce((sum, r) => sum + netArea(r, p), 0) / 1e6;
}
