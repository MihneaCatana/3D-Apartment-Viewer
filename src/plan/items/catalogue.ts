import { apartmentFurniture } from "./apartment-furniture.ts";
import type { ItemType } from "../model.ts";
const specs: [
  string,
  string,
  "Shop" | "Home",
  string,
  string,
  number,
  number,
][] = [
  ["shelving", "Wall shelving", "Shop", "Shelving", "shelf", 1200, 450],
  ["gondola", "Gondola display", "Shop", "Shelving", "shelf", 1200, 900],
  ["counter", "Checkout counter", "Shop", "Counters", "counter", 1800, 700],
  ["display", "Display table", "Shop", "Displays", "table", 1200, 800],
  ["storage", "Storage cabinet", "Shop", "Storage", "cabinet", 1000, 600],
  ["rack", "Clothing rack", "Shop", "Displays", "rack", 1200, 550],
  ["fridge", "Refrigeration cabinet", "Shop", "Equipment", "fridge", 1200, 750],
  ["bin", "Basket display", "Shop", "Displays", "bin", 700, 700],
  ["sofa", "Sofa", "Home", "Living", "sofa", 1600, 900],
  ["bed", "Bed", "Home", "Bedroom", "bed", 1600, 2100],
  ["table", "Dining table", "Home", "Dining", "table", 1400, 850],
  ["chair", "Dining chair", "Home", "Dining", "chair", 500, 550],
  ["wardrobe", "Wardrobe", "Home", "Bedroom", "cabinet", 1800, 600],
  ["desk", "Desk", "Home", "Office", "table", 1200, 650],
  ["kitchen", "Kitchen cabinet", "Home", "Kitchen", "counter", 600, 600],
  ["bath", "Bathroom fixture", "Home", "Bathroom", "bath", 700, 500],
];
export const catalogue: ItemType[] = specs.map(
  ([id, name, collection, category, shape, w, d], idx) => ({
    id,
    name,
    collection,
    category,
    shape,
    variants: [0, 1, 2].map((k) => ({
      id: `${id}-${k}`,
      name: ["Compact · oak", "Standard · sage", "Wide · walnut"][k],
      width: w + (id === "sofa" ? k * 300 : k * 100),
      depth: d,
      color: ["#d4b78e", "#9eb3a4", "#a08169"][k],
      sku: `DEMO-${id.toUpperCase()}-${k + 1}`,
      price: Math.round((idx + 3) * 38 * (1 + k * 0.25)),
      currency: "EUR",
      fixed: true,
    })),
  }),
);

// Generic planning fixtures have editable sizes and no invented product association.
const fixtures: [string,string,string,string,number,number,string][] = [
  ['woven-rug','Woven area rug','Decor','rug',2200,1500,'#a7563d'],
  ['round-rug','Round braided rug','Decor','round-rug',1500,1500,'#b4956e'],
  ['landscape','Framed landscape','Decor','print',1250,55,'#496761'],
  ['wall-clock','Wall clock','Decor','clock',420,65,'#384947'],
  ['plant','Potted bird of paradise','Decor','plant',680,680,'#456444'],
  ['floor-lamp','Linen floor lamp','Decor','floor-lamp',440,440,'#eedab1'],
  ['toilet','Toilet','Bathroom','toilet',380,680,'#e8e9e4'],
  ['vanity','Vanity cabinet','Bathroom','cabinet',800,500,'#cbb99e'],
  ['bathroom-basin','Basin','Bathroom','basin',600,450,'#e8e9e4'],
  ['shower','Shower','Bathroom','shower',900,900,'#d6dfdc'],
  ['bathtub','Bathtub','Bathroom','bathtub',1700,750,'#e8e9e4'],
  ['kitchen-base','Base cabinet','Kitchen','counter',600,600,'#d9d8ca'],
  ['kitchen-corner','Corner cabinet','Kitchen','corner',900,900,'#d9d8ca'],
  ['sink-cabinet','Sink cabinet','Kitchen','counter',800,600,'#d9d8ca'],
  ['kitchen-sink','Kitchen sink','Kitchen','basin',600,500,'#d6dfdc'],
  ['hob','Cooktop','Kitchen','hob',600,520,'#6f7a77'],
  ['oven','Oven','Kitchen','oven',600,600,'#a5aaa5'],
  ['dishwasher','Dishwasher','Kitchen','dishwasher',600,600,'#c5cfcb'],
  ['home-fridge','Refrigerator','Kitchen','fridge',700,700,'#b4beba'],
];
catalogue.push(...fixtures.map(([id,name,category,shape,width,depth,color])=>({
  id,name,collection:'Home' as const,category,shape,
  variants:[{id:`${id}-standard`,name:'Planning size',width,depth,color,fixed:false}]
})));

catalogue.push(...apartmentFurniture);
