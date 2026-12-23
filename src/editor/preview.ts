import { makeItem } from "../plan/model.ts";
import type { ItemType, Plan, Point, Variant } from "../plan/model.ts";
import { renderSymbol as symbol } from "../rendering/svg/symbols.ts";
import { extent } from "../plan/geometry/editing.ts";
import { resolveObjectPlacements } from "../plan/geometry/placement.ts";

type PreviewOptions = {
  plan: Plan; collection: "Shop" | "Home"; catalog: ItemType[];
  activeType: string; activeVariant: string; tool: string;
  hover: Point | null; pending: Point[]; marqueeStart: Point | null;
  snapTarget: Point | null; pixelSize: number;
};

export function previewMarkup(options: PreviewOptions) {
  const { plan, collection, catalog, activeType, activeVariant, tool, hover, pending, marqueeStart, snapTarget, pixelSize } = options;
  const pxSize = () => pixelSize;
  function objectPreview(shape: string, v: Variant, at: Point) {
    const item = makeItem(
      {
        id: "preview",
        name: "Preview",
        collection,
        category: "Preview",
        shape,
        variants: [],
      },
      v,
      at,
    );
    item.id = "placement-preview";
    try {
      resolveObjectPlacements({ ...plan, items: [...plan.items, item] }, plan);
      return `<g data-placement-preview transform="translate(${item.x} ${item.y}) rotate(${item.rotation})" opacity=".65">${symbol(shape, v.width, v.depth, v.color, v.footprint, {}, "placement-ghost")}</g>`;
    } catch {
      return `<g transform="translate(${at.x} ${at.y})" stroke="#9c392e" stroke-width="${pxSize() * 2}" fill="none"><circle r="${pxSize() * 12}"/><path d="M${-pxSize() * 5} ${-pxSize() * 5}l${pxSize() * 10} ${pxSize() * 10}m0 ${-pxSize() * 10}l${-pxSize() * 10} ${pxSize() * 10}"/></g>`;
    }
  }
  {
    let s = "";
    if (hover && pending.length) {
      const a = pending[pending.length - 1];
      s =
        tool === "room"
          ? `<rect x="${Math.min(a.x, hover.x)}" y="${Math.min(a.y, hover.y)}" width="${Math.abs(a.x - hover.x)}" height="${Math.abs(a.y - hover.y)}" fill="#b85e3c22" stroke="#b85e3c" stroke-width="18"/>`
          : `<path d="M${a.x} ${a.y}L${hover.x} ${hover.y}" stroke="#b85e3c" stroke-width="22" stroke-dasharray="60 40"/>`;
    }
    if (tool === "place" && hover) {
      const t = catalog.find((t) => t.id === activeType);
      if (t) {
        const v =
          t.variants.find((v) => v.id === activeVariant) || t.variants[0];
        s += objectPreview(t.shape, v, hover);
      }
    }
    if ((tool.startsWith("shape-") || tool === "column") && hover)
      s += objectPreview(
        tool === "column" ? "rect" : tool.slice(6),
        {
          id: "preview",
          name: "Preview",
          width: tool === "column" ? 400 : 1000,
          depth:
            tool === "column" ? 400 : tool === "shape-ellipse" ? 1000 : 600,
          color: "#b8c8b5",
          fixed: false,
        },
        hover,
      );
    if (marqueeStart && hover) {
      const b = extent([marqueeStart, hover]);
      s += `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="#254f4618" stroke="#254f46" stroke-width="${pxSize() * 1.5}" stroke-dasharray="${pxSize() * 5} ${pxSize() * 3}"/>`;
    }
    if (snapTarget)
      s += `<g stroke="#254f46" stroke-width="${pxSize() * 2}" fill="white"><circle cx="${snapTarget.x}" cy="${snapTarget.y}" r="${pxSize() * 7}"/><path d="M${snapTarget.x - pxSize() * 12} ${snapTarget.y}h${pxSize() * 24}M${snapTarget.x} ${snapTarget.y - pxSize() * 12}v${pxSize() * 24}"/></g>`;
    return s;
  }

}
