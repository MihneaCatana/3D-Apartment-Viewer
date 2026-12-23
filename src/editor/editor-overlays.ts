import { wallFixed } from "../plan/geometry/room-locks.ts";
import { distance } from "../plan/model.ts";
import type { Plan, Point } from "../plan/model.ts";
import { extent, handles } from "../plan/geometry/editing.ts";
import { esc } from "../rendering/markup.ts";

/** Editor-only affordances, sized in screen pixels and excluded from exports. */
export function selectionOverlay(plan: Plan, selected: string[], px: number) {
  const dot = (point: Point, attrs: string, label: string, square = false) =>
    `<g ${attrs} class="edit-handle"><title>${esc(label)}</title>${square ? `<rect x="${point.x - px * 5}" y="${point.y - px * 5}" width="${px * 10}" height="${px * 10}" rx="${px * 1.5}"/>` : `<circle cx="${point.x}" cy="${point.y}" r="${px * 6}"/>`}<circle cx="${point.x}" cy="${point.y}" r="${px * 12}" fill="transparent" stroke="none"/></g>`;
  let output = `<g fill="white" stroke="#a64d2e" stroke-width="${px * 1.5}">`;
  if (selected.length === 1) {
    const id = selected[0],
      i = plan.items.find((i) => i.id === id),
      r = plan.rooms.find((r) => r.id === id),
      o = plan.openings.find((o) => o.id === id),
      d = plan.dimensions.find((d) => d.id === id);
    if (i && !i.locked) {
      const v = i.variant;
      output += `<g transform="translate(${i.x} ${i.y}) rotate(${i.rotation})"><rect x="${-v.width / 2}" y="${-v.depth / 2}" width="${v.width}" height="${v.depth}" fill="none" pointer-events="none"/><path d="M0 ${-v.depth / 2}v-${px * 32}" pointer-events="none"/>`;
      output += dot(
        { x: 0, y: -v.depth / 2 - px * 32 },
        `data-kind="rotate" data-id="${esc(id)}"`,
        "Drag to rotate; Shift snaps to 15 degrees",
      );
      for (const [handle, [x, y]] of Object.entries(handles)) {
        if (v.fixed && (!x || !y)) continue;
        output += dot(
          { x: (x * v.width) / 2, y: (y * v.depth) / 2 },
          `data-kind="${v.fixed ? "resize-fixed" : "resize"}" data-id="${esc(id)}" data-handle="${handle}"`,
          v.fixed
            ? "Choose Resize freely in the action bar to enable resizing"
            : "Drag to resize; Shift preserves proportions",
          true,
        );
      }
      output += `<text x="0" y="${v.depth / 2 + (i.appearance?.showLabel ? Math.max(px * 22, 200 + px * 18) : px * 22)}" text-anchor="middle" font-size="${px * 11}" font-family="DM Sans, sans-serif" stroke="none" fill="#7b3f2a" paint-order="stroke" pointer-events="none">${Math.round(v.width)} × ${Math.round(v.depth)} mm</text></g>`;
    }
    if (r && r.locked === false) {
      const b = extent(r.points);
      output += `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" stroke-dasharray="${px * 5} ${px * 4}" fill="none" pointer-events="none"/>`;
      for (const q of r.points)
        output += dot(
          q,
          `data-kind="junction" data-id="${esc(id)}" data-x="${q.x}" data-y="${q.y}"`,
          "Drag a connected room corner",
        );
      for (const [handle, [x, y]] of Object.entries(handles))
        output += dot(
          {
            x: b.x + ((x + 1) * b.width) / 2,
            y: b.y + ((y + 1) * b.height) / 2,
          },
          `data-kind="room-resize" data-id="${esc(id)}" data-handle="${handle}"`,
          "Drag to resize the room and connected walls",
          true,
        );
    }
    if (o) {
      const w = plan.walls.find((w) => w.id === o.wallId)!;
      const l = distance(w.a, w.b);
      for (const side of [-1, 1]) {
        const t = o.t + (side * o.width) / 2 / l;
        output += dot(
          { x: w.a.x + (w.b.x - w.a.x) * t, y: w.a.y + (w.b.y - w.a.y) * t },
          `data-kind="opening-resize" data-id="${esc(id)}" data-end="${side}"`,
          "Drag to change opening width",
          true,
        );
      }
    }
    if (d)
      for (const [end, q] of [d.a, d.b].entries())
        output += dot(
          q,
          `data-kind="dimension-end" data-id="${esc(id)}" data-end="${end}"`,
          "Drag this measurement endpoint",
        );
  }
  const seen: Point[] = [];
  for (const w of plan.walls.filter(
    (w) => selected.includes(w.id) && !wallFixed(plan, w.id),
  )) {
    for (const q of [w.a, w.b])
      if (!seen.some((a) => distance(a, q) < 1)) {
        seen.push(q);
        output += dot(
          q,
          `data-kind="junction" data-id="${esc(w.id)}" data-x="${q.x}" data-y="${q.y}"`,
          "Drag to reshape; drop onto a wall or corner to connect",
        );
      }
    output += dot(
      { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 },
      `data-kind="wall-move" data-id="${esc(w.id)}"`,
      "Drag the entire wall; double-click a wall to add a corner",
      true,
    );
  }
  return output + "</g>";
}
