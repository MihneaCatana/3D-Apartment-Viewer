import { useId } from "react";
import type { ItemType, Variant } from "../../plan/model.ts";
import { renderSymbol as symbol } from "../../rendering/svg/symbols.ts";

export const money = (n: number, c = "EUR") =>
  new Intl.NumberFormat("en", { style: "currency", currency: c }).format(n);
export const tools = [
  ["select", "Select", "V"],
  ["box-select", "Box select", "S"],
  ["room", "Room", "B"],
  ["wall", "Wall", "W"],
  ["door", "Door", "D"],
  ["window", "Window", "N"],
  ["measure", "Measure", "M"],
  ["pan", "Pan", "H"],
  ["column", "Column", "O"],
];
const iconPaths: Record<string, string> = {
  select: "m5 3 13 9-6 1-3 6-4-16Z",
  "box-select":
    "M4 8V4h4m8 0h4v4m0 8v4h-4M8 20H4v-4M8 4h1m6 0h1M4 11v2m16-2v2M11 20h2",
  room: "M4 4h16v16H4zM4 10h6V4",
  wall: "M3 17 8 7h13l-5 10H3Zm6-6h9M8 7l-5 10",
  door: "M5 20V4h12v16M5 20h15M8 7l9-3v16l-9-3V7Zm5 5h1",
  window: "M3 6h18v12H3zM12 6v12M3 12h18",
  measure: "m4 16 12-12 4 4L8 20l-4-4Zm4-4 2 2m2-6 2 2m2-6 2 2",
  pan: "M8 12V6a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v9c0 4-3 6-7 6-3 0-5-2-6-4l-3-5a2 2 0 0 1 3-2l3 3",
  column: "M6 3h12v18H6zM3 7h18M3 17h18",
  library: "M3 7h18v13H3zM7 7V3h10v4M3 12h18M10 12v8",
  plan: "M4 3h16v18H4zM8 7h8M8 11h3m-3 4h8",
  rect: "M3 5h18v14H3z",
  circle: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  image: "M3 4h18v16H3zM3 16l5-5 5 5 4-3 4 3M16 8h.01",
  undo: "M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12",
  redo: "m15 4 5 5-5 5m5-5H10a6 6 0 0 0 0 12",
  focus: "M8 3H3v5m13-5h5v5m0 8v5h-5M8 21H3v-5M8 8h8v8H8z",
  panel: "M3 4h18v16H3zM15 4v16",
  help: "M9 8a3 3 0 1 1 5 3c-2 1-2 2-2 3m0 3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  plus: "M12 4v16M4 12h16",
  minus: "M4 12h16",
};
export function Icon({ name }: { name: string }) {
  return (
    <svg
      className="ui-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={iconPaths[name] || iconPaths.select} />
    </svg>
  );
}
export function Action({
  id,
  children,
  className = "",
  disabled = false,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button data-action={id} className={className} disabled={disabled}>
      {children}
    </button>
  );
}
export function Field({
  label,
  id,
  value,
  type = "number",
  disabled = false,
  min,
  max,
}: {
  label: string;
  id: string;
  value: string | number;
  type?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
}) {
  return (
    <label className="field">
      {label}
      <input
        key={`${id}-${value}`}
        data-field={id}
        type={type}
        defaultValue={value}
        step={type === "range" ? 0.05 : "any"}
        disabled={disabled}
        min={min}
        max={max}
        maxLength={type === "text" ? 100 : undefined}
      />
    </label>
  );
}
export function SymbolView({
  type,
  variant,
  large = false,
}: {
  type: ItemType;
  variant: Variant;
  large?: boolean;
}) {
  const instanceId = useId();
  // Show the front on catalogue cards. The plan keeps the exact wall projection.
  if (!large && type.shape === "print")
    return <svg viewBox="0 0 120 90" aria-hidden="true">
      <rect x="7" y="9" width="106" height="72" fill="#eee5d7" stroke="#946f50" strokeWidth="4"/>
      <path d="M15 17H105V73H15Z" fill="#e4c5a4"/>
      <circle cx="77" cy="33" r="9" fill="#c56038"/>
      <path d="M15 31Q39 29 105 65V73H15" fill="#b98562"/>
      <path d="M15 62Q85 38 105 34V73H15" fill="#919477"/>
      <path d="M15 48Q76 70 105 58V73H15" fill={variant.color}/>
    </svg>;
  if (!large && type.shape === "clock")
    return <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill="#eee5d7" stroke={variant.color} strokeWidth="7"/>
      <path d="M33 40L50 50L74 35" fill="none" stroke={variant.color} strokeWidth="4" />
    </svg>;
  const v = variant,
    pad = large ? 150 : 140;
  return (
    <svg
      viewBox={`${-v.width / 2 - pad} ${-v.depth / 2 - pad} ${v.width + 2 * pad} ${v.depth + 2 * pad}`}
      aria-label={large ? "Top view of selected object" : undefined}
      aria-hidden={!large}
    >
      <g
        stroke="#52675b"
        strokeWidth="12"
        dangerouslySetInnerHTML={{
          __html: symbol(
            type.shape,
            v.width,
            v.depth,
            v.color,
            v.footprint,
            {},
            "catalogue-" + instanceId,
          ),
        }}
      />
    </svg>
  );
}
