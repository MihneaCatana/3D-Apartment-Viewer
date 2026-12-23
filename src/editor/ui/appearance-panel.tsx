import { lazy, Suspense } from "react";
const FurniturePreview = lazy(() => import("../../rendering/three/bed-preview.tsx"));
import type { Item } from "../../plan/model.ts";
import { renderSymbol, defaultOutline, defaultAccent } from "../../rendering/svg/symbols.ts";
import { materialPresets } from "../../plan/items/appearance.ts";

const palette = [
  "#e3d7c2",
  "#bd976d",
  "#8da99d",
  "#687d93",
  "#b96e59",
  "#d5a5ae",
  "#5b6466",
  "#f3eee3",
];
const detailLabels: Record<string, string> = {
  rug: "Diamond motifs",
  "round-rug": "Woven rings",
  plant: "Leaves",
  sofa: "Seat cushions",
  bed: "Pillows",
  shelf: "Shelf sections",
  cabinet: "Door panels",
  counter: "Counter sections",
  fridge: "Door panels",
  rack: "Hangers",
};
function ColorControl({
  name,
  id,
  value,
  disabled,
}: {
  name: string;
  id: string;
  value: string;
  disabled: boolean;
}) {
  return (
    <label className="appearance-color">
      <span>{name}</span>
      <input
        type="color"
        data-field={id}
        defaultValue={value}
        key={value}
        disabled={disabled}
      />
      <span className="color-value">{value.toUpperCase()}</span>
    </label>
  );
}
export function AppearancePanel({
  item,
  hasCopiedLook,
}: {
  item: Item;
  hasCopiedLook: boolean;
}) {
  const a = item.appearance || {},
    locked = item.locked,
    fixed = item.variant.fixed,
    disabled = locked || fixed;
  const forms =
    item.shape === "sofa"
      ? [
          ["default", "Straight sofa"],
          ["chaise-left", "Left chaise"],
          ["chaise-right", "Right chaise"],
        ]
      : ["table", "rect", "ellipse"].includes(item.shape)
        ? [
            ["default", "Original shape"],
            ["rounded", "Rounded rectangle"],
            ["ellipse", "Round / oval"],
          ]
        : [["default", "Original shape"]];
  return (
    <section className="object-appearance" aria-label="Object appearance">
      <div className="appearance-preview" id="object-preview">
        <svg
          viewBox={`${-item.variant.width / 2 - 110} ${-item.variant.depth / 2 - 110} ${item.variant.width + 220} ${item.variant.depth + 220}`}
          role="img"
          aria-label={`2D appearance of ${item.label || item.typeName}`}
        >
          <g
            stroke={a.outlineColor || "#52675b"}
            strokeWidth="12"
            dangerouslySetInnerHTML={{
              __html: renderSymbol(
                item.shape,
                item.variant.width,
                item.variant.depth,
                item.variant.color,
                item.variant.footprint,
                a,
                "preview-" + item.id,
              ),
            }}
          />
        </svg>
        <span>
          2D top view · {item.variant.width} × {item.variant.depth} mm
        </span>
      </div>
      <section className="bed-preview-section">
        <h3>3D object preview</h3>
        <Suspense
          fallback={<div className="bed-preview3d">Loading preview...</div>}
        >
          <FurniturePreview item={item} />
        </Suspense>
        <p className="muted">
          Drag to rotate the preview. Changes are saved in the plan.
        </p>
      </section>
      {fixed ? (
        <div className="customize-entry">
          <h3>Make it your own</h3>
          <p>
            Create a planning copy to edit colours, materials and details. Its
            product SKU and price will be removed.
          </p>
          <button
            data-action="customize-object"
            className="primary"
            disabled={locked}
          >
            Customize this object
          </button>
          {locked && <p>Unlock the object to customize its appearance.</p>}
        </div>
      ) : (
        <>
          <h3>Material presets</h3>
          <div className="material-presets">
            {materialPresets.map((p) => (
              <button
                key={p.id}
                data-material-preset={p.id}
                aria-pressed={
                  (a.surfaceFinish || a.material) === p.id &&
                  item.variant.color === p.color &&
                  a.accentColor === p.accentColor
                }
                disabled={disabled}
                className={
                  (a.surfaceFinish || a.material) === p.id &&
                  item.variant.color === p.color &&
                  a.accentColor === p.accentColor
                    ? "active"
                    : ""
                }
              >
                <span
                  className={`material-swatch material-${p.id}`}
                  style={{ backgroundColor: p.color }}
                />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
          <label className="field">
            Surface finish
            <select
              data-field="material"
              key={a.material || "plain"}
              defaultValue={a.material || "plain"}
              disabled={disabled}
            >
              {[
                ["plain", "Plain colour"],
                ["wood", "Wood grain"],
                ["fabric", "Woven fabric"],
                ["stone", "Stone veining"],
                ["metal", "Brushed metal"],
              ].map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p className="muted">
            Illustrative finish samples. Confirm colour and texture against the
            shop's physical swatch.
          </p>
          <h3>Colours</h3>
          <ColorControl
            name="Body / surface"
            id="color"
            value={item.variant.color}
            disabled={disabled}
          />
          <div
            className="object-colour-palette"
            aria-label="Object colour palette"
          >
            {palette.map((color) => (
              <button
                key={color}
                style={{ backgroundColor: color }}
                data-object-color={color}
                aria-label={`Object colour ${color}`}
                aria-pressed={color === item.variant.color}
                disabled={disabled}
              />
            ))}
          </div>
          <ColorControl
            name="Accent / upholstery"
            id="accentColor"
            value={a.accentColor || defaultAccent(item.shape)}
            disabled={disabled}
          />
          <ColorControl
            name="Detail outline"
            id="outlineColor"
            value={a.outlineColor || defaultOutline(item.variant.color)}
            disabled={disabled}
          />
          {["counter", "cabinet", "corner", "fridge", "dishwasher"].includes(
            item.shape,
          ) && (
            <>
              <ColorControl
                name="Worktop / surface"
                id="topColor"
                value={a.topColor || item.variant.color}
                disabled={disabled}
              />
              <ColorControl
                name="Fronts"
                id="frontColor"
                value={
                  a.frontColor || a.accentColor || defaultAccent(item.shape)
                }
                disabled={disabled}
              />
            </>
          )}
          {[
            "counter",
            "cabinet",
            "corner",
            "fridge",
            "dishwasher",
            "bath",
            "basin",
            "bathtub",
            "toilet",
          ].includes(item.shape) && (
            <ColorControl
              name="Handles / tap metal"
              id="hardwareColor"
              value={a.hardwareColor || "#a8aaa5"}
              disabled={disabled}
            />
          )}
          {["sofa", "bed", "chair", "table"].includes(item.shape) && (
            <>
              <h3>Legs &amp; frame</h3>
              <ColorControl
                name="Leg / frame colour"
                id="legColor"
                value={a.legColor || "#937454"}
                disabled={disabled}
              />
              <label className="field">
                Leg material
                <select
                  data-field="legMaterial"
                  key={a.legMaterial || "wood"}
                  defaultValue={a.legMaterial || "wood"}
                  disabled={disabled}
                >
                  <option value="wood">Wood</option>
                  <option value="metal">Metal</option>
                </select>
              </label>
            </>
          )}
          <h3>Shape &amp; details</h3>
          {forms.length > 1 && (
            <label className="field">
              Top-view shape
              <select
                data-field="form"
                key={a.form || "default"}
                defaultValue={a.form || "default"}
                disabled={disabled}
              >
                {forms.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {item.shape === "bed" && (
            <label className="field">
              Headboard style
              <select
                data-field="headboard"
                key={a.headboard || "channel"}
                defaultValue={a.headboard || "channel"}
                disabled={disabled}
              >
                <option value="plain">Plain upholstered</option>
                <option value="channel">Channel stitched</option>
                <option value="tufted">Button tufted</option>
              </select>
            </label>
          )}
          {detailLabels[item.shape] && (
            <label className="field">
              {detailLabels[item.shape]}
              <input
                data-field="detailCount"
                type="number"
                min="1"
                max="8"
                step="1"
                key={a.detailCount}
                defaultValue={
                  a.detailCount ||
                  (["sofa", "rug", "round-rug"].includes(item.shape)
                    ? 3
                    : item.shape === "plant"
                      ? 8
                      : item.shape === "shelf"
                        ? 4
                        : 2)
                }
                disabled={disabled}
              />
            </label>
          )}
          <label className="appearance-check">
            <input
              id="appearance-mirrored"
              type="checkbox"
              key={String(a.mirrored)}
              defaultChecked={!!a.mirrored}
              disabled={disabled}
            />{" "}
            Mirror the top view
          </label>
          <label className="field">
            Object label
            <input
              data-field="itemLabel"
              type="text"
              maxLength={100}
              key={item.label}
              defaultValue={item.label || ""}
              placeholder={item.typeName}
              disabled={disabled}
            />
          </label>
          <label className="appearance-check">
            <input
              id="appearance-show-label"
              type="checkbox"
              key={String(a.showLabel)}
              defaultChecked={!!a.showLabel}
              disabled={disabled}
            />{" "}
            Show label on the plan
          </label>
          {item.shape === "bed" && (
            <section className="bed-compare">
              <h3>Compare bed finishes</h3>
              <p className="muted">
                Save two configurations and switch between them in the preview.
              </p>
              <div className="bed-compare-grid">
                {(["A", "B"] as const).map((slot) => (
                  <div key={slot}>
                    <strong>Option {slot}</strong>
                    <button
                      data-action={"save-bed-" + slot.toLowerCase()}
                      disabled={disabled}
                    >
                      {item.bedChoices?.[slot] ? "Replace" : "Save"} {slot}
                    </button>
                    <button
                      data-action={"apply-bed-" + slot.toLowerCase()}
                      disabled={disabled || !item.bedChoices?.[slot]}
                    >
                      Show {slot}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
          <div className="appearance-actions">
            <button data-action="copy-look">Copy appearance</button>
            <button
              data-action="paste-look"
              disabled={!hasCopiedLook || disabled}
            >
              Paste appearance
            </button>
            <button data-action="reset-appearance" disabled={disabled}>
              Reset visual details
            </button>
          </div>
          <p className="muted">
            Changes apply to this object and are saved with the plan. Reset
            keeps its size and body colour.
          </p>
        </>
      )}
    </section>
  );
}
