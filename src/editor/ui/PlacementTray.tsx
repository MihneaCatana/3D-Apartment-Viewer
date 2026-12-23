import type { EditorState } from "../state.ts";
import { Action, SymbolView, money } from "./shared.tsx";

export function PlacementTray({ s }: { s: EditorState }) {
  const t = s.catalog.find((t) => t.id === s.activeType);
  if (!t)
    return (
      <p className="muted">
        Choose an object to see its variants and dimensions.
      </p>
    );
  const v = t.variants.find((v) => v.id === s.activeVariant) || t.variants[0];
  return (
    <section className="placement-tray" aria-label="Selected catalogue object">
      <div className="placement-summary">
        <SymbolView type={t} variant={v} />
        <div>
          <strong id="library-entry-title">{t.name}</strong>
          <span>
            {v.width} × {v.depth} mm
          </span>
          <small>
            {v.price === undefined
              ? "Generic planning item"
              : `${money(v.price, v.currency)} · fictional sample`}
          </small>
        </div>
      </div>
      <label className="field">
        Variant
        <select id="catalogue-variant" key={v.id} defaultValue={v.id}>
          {t.variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      <div className="placement-buttons">
        <Action id="place" className="primary">
          Place in plan
        </Action>
        <Action id="add-variant">Add variant to this type</Action>
      </div>
    </section>
  );
}
