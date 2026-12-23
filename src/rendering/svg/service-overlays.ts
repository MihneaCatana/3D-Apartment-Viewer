import type { Plan } from "../../plan/model.ts";
import { serviceKinds } from "../../plan/service-schema.ts";
import {
  servicePosition,
  clearancePolygon,
  clearanceConflicts,
} from "../../plan/services.ts";
import { esc } from "../markup.ts";

export function renderServicePoints(p: Plan) {
  return (p.services || [])
    .filter((s) => s.visible)
    .map((s) => {
      const q = servicePosition(s, p),
        meta = serviceKinds.find((k) => k.id === s.kind)!;
      return `<g data-kind="service" data-id="${esc(s.id)}" transform="translate(${q.x} ${q.y})"><title>${esc(meta.name)}${s.note ? " · " + esc(s.note) : ""}</title><circle r="105" fill="#fffaf0" stroke="#25584b" stroke-width="20"/><text text-anchor="middle" dominant-baseline="central" font-family="Arial,sans-serif" font-weight="bold" font-size="125" fill="#25584b" stroke="none" pointer-events="none">${meta.letter}</text></g>`;
    })
    .join("");
}
export function renderClearances(p: Plan) {
  return p.items
    .map((i) => {
      if (!i.clearance?.enabled) return "";
      const pts = clearancePolygon(i),
        issues = clearanceConflicts(p, i),
        warning = issues.items.length || issues.doors.length;
      return `<polygon data-clearance="${esc(i.id)}" points="${pts.map((q) => `${q.x},${q.y}`).join(" ")}" fill="${warning ? "#c5663d" : "#598c79"}" fill-opacity=".13" stroke="${warning ? "#b45336" : "#568a76"}" stroke-width="12" stroke-dasharray="45 35" pointer-events="none"><title>${warning ? "Clearance conflict" : "Clearance area"}</title></polygon>`;
    })
    .join("");
}
