import {layer, wallMounted} from "../../plan/items/decor.ts";
import {
  distance,
  area,
  netArea,
  itemLines,
  estimate,
  itemPricing,
} from "../../plan/model.ts";

import type { Plan, Item, Point } from "../../plan/model.ts";

import { esc } from "../markup.ts";

export const metres = (n: number) => (n / 1000).toFixed(2) + " m";

export { renderSymbol as symbol } from "./symbols.ts";
import { renderSymbol as symbol } from "./symbols.ts";
import { appearanceSummary } from "../../plan/items/appearance.ts";
import { floorPattern, floorId } from "./flooring.ts";
import { servicePosition } from "../../plan/services.ts";
import { renderServicePoints, renderClearances } from "./service-overlays.ts";

export function itemSvg(i: Item, selected = false) {
  const v = i.variant;
  return `<g data-kind="item" data-id="${esc(i.id)}" transform="translate(${i.x} ${i.y}) rotate(${i.rotation})" stroke="${selected ? "#b85e3c" : i.appearance?.outlineColor || "#52675b"}" stroke-width="${selected ? 22 : 12}">${wallMounted(i) ? `<rect x="${-v.width/2}" y="${-v.depth/2}" width="${v.width}" height="${v.depth+80}" stroke="none" fill="transparent"/>` : ""}${symbol(i.shape, v.width, v.depth, v.color, v.footprint, i.appearance, i.id)}${selected ? `<rect x="${-v.width / 2 - 45}" y="${-v.depth / 2 - 45}" width="${v.width + 90}" height="${v.depth + 90}" fill="none" stroke-dasharray="45 30"/>` : ""}${i.locked ? '<circle r="45" fill="#254f46"/>' : ""}${i.appearance?.showLabel ? `<text x="0" y="${v.depth / 2 + 200}" text-anchor="middle" font-family="Arial,sans-serif" font-size="150" fill="#233b35" stroke="#f4f2ed" stroke-width="40" paint-order="stroke" pointer-events="none">${esc(i.label || i.typeName)}</text>` : ""}</g>`;
}

export function bounds(p: Plan) {
  const pts = [
    ...p.walls.flatMap((w) => [w.a, w.b]),
    ...p.items.flatMap((i) => [
      { x: i.x - i.variant.width, y: i.y - i.variant.depth },
      { x: i.x + i.variant.width, y: i.y + i.variant.depth },
    ]),
    ...p.dimensions.flatMap((d) => [d.a, d.b]),
    ...(p.services || [])
      .filter((s) => s.visible)
      .map((s) => servicePosition(s, p)),
  ];
  if (!pts.length) return { x: -1500, y: -1500, w: 14000, h: 10000 };
  const x = Math.min(...pts.map((p) => p.x)) - 850,
    y = Math.min(...pts.map((p) => p.y)) - 850;
  return {
    x,
    y,
    w: Math.max(...pts.map((p) => p.x)) - x + 850,
    h: Math.max(...pts.map((p) => p.y)) - y + 850,
  };
}

export function dimension(a: Point, b: Point, labelOffset = 280) {
  const len = distance(a, b);
  const dx = b.x - a.x,
    dy = b.y - a.y,
    l = len || 1,
    nx = (-dy / l) * 140,
    ny = (dx / l) * 140;
  return `<g stroke="#687970" stroke-width="10" fill="#43564d"><path fill="none" d="M${a.x} ${a.y}l${nx * 1.5} ${ny * 1.5}M${b.x} ${b.y}l${nx * 1.5} ${ny * 1.5}M${a.x + nx} ${a.y + ny}L${b.x + nx} ${b.y + ny}"/><text x="${(a.x + b.x) / 2 + (nx * labelOffset) / 140}" y="${(a.y + b.y) / 2 + (ny * labelOffset) / 140}" text-anchor="middle" dominant-baseline="central" font-size="190" stroke="#f4f2ed" stroke-width="60" paint-order="stroke">${metres(len)}</text></g>`;
}

export function scene(
  p: Plan,
  selected: string[] = [],
  labels = true,
  interactive = false,
  pixelSize = 10,
) {
  let s = "";
  if (p.underlay) {
    const u = p.underlay;
    s += `<image href="${u.data}" x="${u.x}" y="${u.y}" width="${u.width}" height="${u.height}" opacity="${u.opacity}" pointer-events="none"/>`;
  }
  s += p.rooms
    .map(
      (r) =>
        `${r.floor ? `<defs>${floorPattern(r.id, r.floor, { x: Math.min(...r.points.map((q) => q.x)), y: Math.min(...r.points.map((q) => q.y)) })}</defs>` : ""}<polygon data-kind="room" data-id="${esc(r.id)}" data-floor="${r.floor?.material || "none"}" points="${r.points.map((p) => `${p.x},${p.y}`).join(" ")}" fill="${r.floor ? `url(#${floorId(r.id)})` : r.color || (selected.includes(r.id) ? "#e8d8c8" : "#e6e8df")}" fill-opacity="${p.underlay?.data?.length?.toString() ? "0.5" : "1"}" stroke="none"/>`,
    )
    .join("");
  s += p.walls
    .map(
      (w) =>
        `<line ${interactive ? 'pointer-events="none"' : `data-kind="wall" data-id="${esc(w.id)}"`} x1="${w.a.x}" y1="${w.a.y}" x2="${w.b.x}" y2="${w.b.y}" stroke="${selected.includes(w.id) ? "#b85e3c" : "#374b43"}" stroke-width="${w.thickness}" stroke-linecap="square"/>`,
    )
    .join("");
  if (interactive)
    s += p.walls
      .map(
        (w) =>
          `<line data-kind="wall" data-id="${esc(w.id)}" x1="${w.a.x}" y1="${w.a.y}" x2="${w.b.x}" y2="${w.b.y}" stroke="transparent" stroke-width="20" vector-effect="non-scaling-stroke"/>`,
      )
      .join("");
  for (const o of p.openings) {
    const w = p.walls.find((w) => w.id === o.wallId);
    if (!w) continue;
    const x = w.a.x + (w.b.x - w.a.x) * o.t,
      y = w.a.y + (w.b.y - w.a.y) * o.t,
      angle = (Math.atan2(w.b.y - w.a.y, w.b.x - w.a.x) * 180) / Math.PI;
    const half = o.width / 2;
    s += `<g data-kind="opening" data-id="${esc(o.id)}" transform="translate(${x} ${y}) rotate(${angle})" stroke="${selected.includes(o.id) ? "#b85e3c" : "#52675b"}" stroke-width="14"><rect x="${-half}" y="${-w.thickness / 2 - 8}" width="${o.width}" height="${w.thickness + 16}" fill="#f4f2ed" stroke="none"/><g transform="scale(${o.hinge === "right" ? -1 : 1} 1)">${o.kind === "window" ? `<path d="M${-half} -25H${half}M${-half} 25H${half}"/>` : `<path d="M${-half} 0v${o.flip ? -o.width : o.width}"/><path d="M${half} 0A${o.width} ${o.width} 0 0 ${o.flip ? 0 : 1} ${-half} ${o.flip ? -o.width : o.width}" fill="none" stroke-dasharray="30 20"/>`}<rect x="${-half}" y="-80" width="${o.width}" height="160" fill="transparent" stroke="none"/></g></g>`;
  }
  s += renderClearances(p);
  s += [...p.items].sort((a,b)=>layer(a)-layer(b)).map((i) => itemSvg(i, selected.includes(i.id))).join("");
  s += renderServicePoints(p);
  if (labels) {
    s += p.rooms
      .map((r) => {
        const x = r.points.reduce((s, p) => s + p.x, 0) / r.points.length,
          y = r.points.reduce((s, p) => s + p.y, 0) / r.points.length;
        return `<text x="${x}" y="${y}" text-anchor="middle" fill="#25423a" stroke="#fffdf5" stroke-width="46" stroke-linejoin="round" paint-order="stroke" font-size="200" pointer-events="none">${esc(r.name)}<tspan x="${x}" dy="210" font-size="180">${(netArea(r, p) / 1e6).toFixed(1)} m²</tspan></text>`;
      })
      .join("");
    const selectedRoomPoints = p.rooms
      .filter((r) => selected.includes(r.id))
      .flatMap((r) => r.points);
    s += p.walls
      .map((w) => {
        const hasHandles =
          selected.includes(w.id) ||
          (selectedRoomPoints.some((q) => distance(q, w.a) < 1) &&
            selectedRoomPoints.some((q) => distance(q, w.b) < 1));
        const vertical = Math.abs(w.b.y - w.a.y) > Math.abs(w.b.x - w.a.x);
        return dimension(
          w.a,
          w.b,
          interactive && hasHandles && vertical ? 400 + pixelSize * 14 : 280,
        );
      })
      .join("");
  }
  if (interactive)
    s += p.dimensions
      .map(
        (d) =>
          `<path data-kind="dimension" data-id="${esc(d.id)}" d="M${d.a.x} ${d.a.y}L${d.b.x} ${d.b.y}" stroke="transparent" stroke-width="18" vector-effect="non-scaling-stroke"/>`,
      )
      .join("");
  s += p.dimensions
    .map(
      (d) =>
        `<g data-kind="dimension" data-id="${esc(d.id)}">${dimension(d.a, d.b)}</g>`,
    )
    .join("");
  return s;
}

export function vector(p: Plan) {
  const b = bounds(p);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="${Math.round((1600 * b.h) / b.w)}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" font-family="Arial,sans-serif"><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#f4f2ed"/>${scene(p)}</svg>`;
}

export function download(
  name: string,
  content: Blob | string,
  mime = "application/json",
) {
  const u = URL.createObjectURL(
    content instanceof Blob ? content : new Blob([content], { type: mime }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}

export function csv(p: Plan) {
  const rows = [
    [
      "Item",
      "Variant",
      "SKU",
      "Width mm",
      "Depth mm",
      "Quantity",
      "Currency",
      "Unit price",
      "Subtotal",
      "Appearance",
    ],
    ...itemLines(p).map(({ item: i, quantity: q }) => [
      i.label || i.typeName,
      i.variant.name,
      itemPricing(i).sku || "",
      i.variant.width,
      i.variant.depth,
      q,
      itemPricing(i).currency || "",
      itemPricing(i).price ?? "",
      itemPricing(i).price === undefined ? "" : itemPricing(i).price! * q,
      appearanceSummary(i),
    ]),
  ];
  return rows
    .map((r) =>
      r
        .map((v) => {
          let s = String(v);
          if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}

export function printPlan(p: Plan) {
  const w = window.open("", "_blank");
  if (!w) throw Error("Allow pop-ups to open the print view.");
  const e = estimate(p);
  w.document.write(
    `<!doctype html><html><head><title>${esc(p.name)}</title><style>body{font:14px Arial;color:#233b35;margin:24px}h1{margin-bottom:6px}svg{width:100%;max-height:65vh}table{width:100%;border-collapse:collapse}td,th{padding:9px;text-align:left;border-bottom:1px solid #ddd}small{color:#555}@media print{button{display:none}svg{max-height:160mm}tr{break-inside:avoid}@page{size:A3 landscape;margin:12mm}}</style></head><body><button onclick="print()">Print / save as PDF</button><h1>${esc(p.name)}</h1><p>${new Date().toLocaleDateString()} · Dimensions in metres · Scale to fit (use labelled dimensions)</p>${vector(p)}<p>Legend: solid dark lines = walls · thin parallel lines = windows · arcs = door swings · coloured symbols = objects · labelled lines = dimensions.</p><h2>Item list</h2><table><tr><th>Item / variant</th><th>SKU</th><th>Size mm</th><th>Qty</th><th>Unit price</th><th>Subtotal</th></tr>${itemLines(
      p,
    )
      .map(
        ({ item: i, quantity: q }) =>
          `<tr><td>${esc(i.label || i.typeName)} · ${esc(i.variant.name)}<br><small>${esc(appearanceSummary(i))}</small></td><td>${esc(itemPricing(i).sku || "—")}</td><td>${i.variant.width} × ${i.variant.depth}</td><td>${q}</td><td>${itemPricing(i).price === undefined ? "Not priced" : esc(itemPricing(i).currency) + " " + itemPricing(i).price!.toFixed(2)}</td><td>${itemPricing(i).price === undefined ? "Not priced" : esc(itemPricing(i).currency) + " " + (itemPricing(i).price! * q).toFixed(2)}</td></tr>`,
      )
      .join(
        "",
      )}</table><p>${e.total === null ? "No single-currency total" : `Estimate: ${e.currency} ${e.total.toFixed(2)}`}${e.missing ? ` · ${e.missing} unpriced lines excluded` : ""}</p><small>Starter catalogue products and prices are fictional. Excludes tax, installation and delivery. Layout measurements are planning aids.</small></body></html>`,
  );
  w.document.close();
}
