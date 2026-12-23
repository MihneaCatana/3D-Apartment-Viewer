export type ServiceKind = "water" | "drain" | "power" | "ventilation";
export type ServicePoint = {
  id: string;
  kind: ServiceKind;
  x: number;
  y: number;
  note: string;
  locked: boolean;
  visible: boolean;
  wallId?: string;
  t?: number;
};
export type Clearance = { enabled: boolean; depth: number };
export const serviceKinds: { id: ServiceKind; name: string; letter: string }[] =
  [
    { id: "water", name: "Water supply", letter: "W" },
    { id: "drain", name: "Drain", letter: "D" },
    { id: "power", name: "Electrical point", letter: "E" },
    { id: "ventilation", name: "Ventilation", letter: "V" },
  ];
const finite = (n: unknown) =>
  typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1e6;
export function validServicePoint(s: any, p: { walls: { id: string }[] }) {
  if (
    !s ||
    typeof s !== "object" ||
    Array.isArray(s) ||
    Object.keys(s).some(
      (k) =>
        ![
          "id",
          "kind",
          "x",
          "y",
          "note",
          "locked",
          "visible",
          "wallId",
          "t",
        ].includes(k),
    )
  )
    return false;
  if (
    typeof s.id !== "string" ||
    !s.id.length ||
    s.id.length > 200 ||
    !serviceKinds.some((k) => k.id === s.kind) ||
    !finite(s.x) ||
    !finite(s.y) ||
    typeof s.note !== "string" ||
    s.note.length > 200 ||
    typeof s.locked !== "boolean" ||
    typeof s.visible !== "boolean"
  )
    return false;
  if (s.wallId === undefined) return s.t === undefined;
  return (
    typeof s.wallId === "string" &&
    p.walls.some((w) => w.id === s.wallId) &&
    finite(s.t) &&
    s.t >= 0 &&
    s.t <= 1
  );
}
export function validClearance(c: any) {
  return (
    c === undefined ||
    (!!c &&
      typeof c === "object" &&
      !Array.isArray(c) &&
      Object.keys(c).every((k) => ["enabled", "depth"].includes(k)) &&
      typeof c.enabled === "boolean" &&
      finite(c.depth) &&
      c.depth >= 100 &&
      c.depth <= 5000)
  );
}
