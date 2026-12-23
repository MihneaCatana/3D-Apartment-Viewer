import type { EditorState } from "../state.ts";
import { SymbolView } from "./shared.tsx";
import { catalogueResults } from "../catalogue-filter.ts";

export function Catalogue({ s }: { s: EditorState }) {
  const cats = [
    "All",
    ...new Set(
      s.catalog
        .filter((t) => t.collection === s.collection)
        .map((t) => t.category),
    ),
  ];
  const category = cats.includes(s.category) ? s.category : "All";
  const types = catalogueResults({...s, category});
  return (
    <>
      <select
        className="category-select"
        tabIndex={-1}
        aria-hidden="true"
        id="category"
        aria-label="Object category"
        key={category}
        defaultValue={category}
      >
        {cats.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <div className="category-chips" aria-label="Catalogue categories">
        {cats.map((c) => (
          <button
            key={c}
            data-category={c}
            aria-pressed={category === c}
            className={category === c ? "active" : ""}
          >
            {c}
          </button>
        ))}
      </div>
      <div id="catalogue-list">
        {types.map((t) => {
          const v =
            t.variants.find((v) => v.id === s.activeVariant) || t.variants[0];
          return (
            <button
              key={t.id}
              className={`object-card ${s.activeType === t.id ? "chosen" : ""}`}
              data-type={t.id}
              data-variant={v.id}
              draggable
              title={`Click to place ${t.name}, or drag it into the plan`}
            >
              <SymbolView type={t} variant={v} />
              <span className="object-name">{t.name}</span>
              <span className="object-detail">
                {t.variants.length} {t.variants.length===1?"variant":"variants"} · {v.width} × {v.depth}
              </span>
            </button>
          );
        })}
        {!types.length && (
          <p className="empty">
            No matching objects. Try another search or add a custom type.
          </p>
        )}
      </div>
    </>
  );
}
