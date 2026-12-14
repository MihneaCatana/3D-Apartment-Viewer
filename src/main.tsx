import { wallFixed } from "./room-locks.ts";
import { useEffect, useState, useId, useCallback, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { startEditor, type EditorState } from "./editor.ts";
import {
  distance,
  netArea,
  itemLines,
  estimate,
  inside,
  corners,
  allowedFixtures,
  itemPricing,
} from "./model.ts";
import type { Variant, ItemType } from "./model.ts";
import { symbol } from "./render.ts";
import { extent } from "./editing.ts";
import { AppearancePanel } from "./appearance-panel.tsx";
import { appearanceSummary } from "./appearance.ts";
import { objectTouchesWall, objectsOverlap } from "./placement.ts";
import { FlooringPanel } from "./flooring-panel.tsx";
import {
  servicePosition,
  serviceOffset,
  serviceKinds,
  clearanceConflicts,
} from "./services.ts";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "./style.css";
import "./workspace.css";

const money = (n: number, c = "EUR") =>
  new Intl.NumberFormat("en", { style: "currency", currency: c }).format(n);
const tools = [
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
function Icon({ name }: { name: string }) {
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
function Action({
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
function Field({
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
function SymbolView({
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
function Catalogue({ s }: { s: EditorState }) {
  const cats = [
    "All",
    ...new Set(
      s.catalog
        .filter((t) => t.collection === s.collection)
        .map((t) => t.category),
    ),
  ];
  const category = cats.includes(s.category) ? s.category : "All";
  const types = s.catalog.filter(
    (t) =>
      t.collection === s.collection &&
      (category === "All" || t.category === category) &&
      `${t.name} ${t.category}`.toLowerCase().includes(s.search.toLowerCase()),
  );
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
function Inspector({ s }: { s: EditorState }) {
  const { plan, selected } = s;
  if (s.tab === "items") {
    const e = estimate(plan);
    return (
      <>
        <div className="section-title">
          <h2>Placed items</h2>
          <Action id="csv">CSV</Action>
        </div>
        <p className="muted">Grouped by exact variant and dimensions.</p>
        {itemLines(plan).map(({ item: i, quantity: q }) => (
          <div className="list-line" key={i.id}>
            <div>
              <strong>{i.label || i.typeName}</strong>
              <small>{appearanceSummary(i)}</small>
              <span>{i.variant.name}</span>
              <small>{itemPricing(i).sku || "Custom planning item"}</small>
            </div>
            <b>×{q}</b>
            <span>
              {itemPricing(i).price === undefined
                ? "Not priced"
                : money(itemPricing(i).price! * q, itemPricing(i).currency)}
            </span>
          </div>
        ))}
        {!plan.items.length && (
          <p className="empty">Place an object to start your item list.</p>
        )}
        <div className="estimate">
          <span>Product estimate</span>
          <strong>
            {e.mixed
              ? "Mixed currencies"
              : e.total === null
                ? "Not priced"
                : money(e.total, e.currency)}
          </strong>
          <small>
            {e.missing ? `${e.missing} unpriced lines excluded. ` : ""}Excludes
            tax, delivery and installation. Starter products and prices are
            fictional.
          </small>
        </div>
      </>
    );
  }
  if (s.tab === "issues") {
    const issues: string[] = [];
    for (const i of plan.items) {
      const conflicts = clearanceConflicts(plan, i);
      if (conflicts.items.length || conflicts.doors.length)
        issues.push(
          `${i.label || i.typeName}: clearance overlaps ${conflicts.items.length} object(s) and ${conflicts.doors.length} door swing(s).`,
        );
      if (plan.walls.some((w) => objectTouchesWall(i, w)))
        issues.push(
          `${i.label || i.typeName}: intersects a wall. Move the object clear of it; unlock it first if needed.`,
        );
      if (!plan.rooms.some((r) => corners(i).every((p) => inside(p, r.points))))
        issues.push(
          `${i.typeName}: footprint extends outside a room or across its boundary.`,
        );
      if (plan.items.some((o) => objectsOverlap(i, o)))
        issues.push(
          `${i.label || i.typeName}: overlaps another object. Move it into a clear space.`,
        );
    }
    if (!plan.rooms.length)
      issues.push("No closed rooms yet. Draw a room or close a wall loop.");
    return (
      <>
        <h2>Layout notes</h2>
        <p className="muted">
          Review furniture and aisle clearances with Measure. Older plans may
          contain conflicts that need correcting.
        </p>
        {issues.map((text, i) => (
          <p className="issue" key={i}>
            {text}
          </p>
        ))}
        {!issues.length && (
          <div className="success">
            No wall, footprint or object-overlap conflicts found.
          </div>
        )}
        <p className="muted">
          Areas offset the room boundary by half the wall thickness. Confirm
          site dimensions before installation.
        </p>
      </>
    );
  }
  if (s.tab === "plan" || !selected.length) return <PlanOverview s={s} />;
  if (selected.length > 1)
    return (
      <>
        <h2>{selected.length} elements selected</h2>
        <p className="muted">
          Drag any selected element to move the selection together. Shift-click
          adds or removes an element.
        </p>
        <Action id="duplicate">Duplicate selection</Action>
        {s.hasCopiedLook && plan.items.some((i) => selected.includes(i.id)) && (
          <>
            <Action id="paste-look">Apply copied appearance</Action>
            <p className="muted">
              Applying a copied look makes product items custom planning copies.
            </p>
          </>
        )}
        {plan.items.some((i) => selected.includes(i.id)) && (
          <Action id="lock-selected">
            {plan.items
              .filter((i) => selected.includes(i.id))
              .every((i) => i.locked)
              ? "Unlock objects"
              : "Lock objects"}
          </Action>
        )}
        {plan.walls.filter((w) => selected.includes(w.id)).length === 2 && (
          <Action id="connect">Connect nearest wall ends</Action>
        )}
        {plan.items.filter((i) => selected.includes(i.id) && !i.locked)
          .length >= 2 && (
          <>
            <h3 className="inspector-subtitle">Align objects</h3>
            <div className="align-actions">
              {[
                ["left", "Left"],
                ["centre-x", "Centre X"],
                ["right", "Right"],
                ["top", "Top"],
                ["centre-y", "Centre Y"],
                ["bottom", "Bottom"],
              ].map(([id, label]) => (
                <Action key={id} id={`align-${id}`}>
                  {label}
                </Action>
              ))}
            </div>
          </>
        )}
        <Action id="delete" className="danger">
          Delete selected
        </Action>
      </>
    );
  const id = selected[0],
    i = plan.items.find((i) => i.id === id),
    w = plan.walls.find((w) => w.id === id),
    r = plan.rooms.find((r) => r.id === id),
    o = plan.openings.find((o) => o.id === id),
    d = plan.dimensions.find((d) => d.id === id),
    service = plan.services?.find((s) => s.id === id);
  if (service) {
    const position = servicePosition(service, plan),
      offset = serviceOffset(service, plan);
    return (
      <>
        <h2>Utility point</h2>
        <label className="field">
          Type
          <select
            data-field="serviceKind"
            defaultValue={service.kind}
            disabled={service.locked}
          >
            {serviceKinds.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Note"
          id="serviceNote"
          value={service.note}
          type="text"
          disabled={service.locked}
        />
        <div className="field-grid">
          <Field
            label="X · mm"
            id="serviceX"
            value={Math.round(position.x)}
            disabled={service.locked}
          />
          <Field
            label="Y · mm"
            id="serviceY"
            value={Math.round(position.y)}
            disabled={service.locked}
          />
          {offset !== undefined && (
            <Field
              label="Offset along wall · mm"
              id="serviceOffset"
              value={Math.round(offset)}
              min={0}
              disabled={service.locked}
            />
          )}
        </div>
        <p className="muted">
          {service.wallId
            ? "Attached to wall; the offset is measured from its start. Changing X or Y detaches it."
            : "Free point. Drag near a wall to attach."}
        </p>
        <label className="check">
          <input
            id="service-locked"
            type="checkbox"
            defaultChecked={service.locked}
            key={String(service.locked)}
          />{" "}
          Lock point
        </label>
        <label className="check">
          <input
            id="service-visible"
            type="checkbox"
            defaultChecked={service.visible}
            key={String(service.visible)}
          />{" "}
          Show on plan and exports
        </label>
        <Action id="delete" className="danger">
          Delete utility point
        </Action>
      </>
    );
  }
  if (i) {
    const type = s.catalog.find((t) => t.id === i.typeId),
      variants = type?.variants.some((v) => v.id === i.variant.id)
        ? type.variants
        : [i.variant, ...(type?.variants || [])];
    return (
      <>
        <div className="section-title">
          <h2>{i.typeName}</h2>
          <span className="tag">{i.variant.fixed ? "Product" : "Custom"}</span>
        </div>
        <div
          className="object-section-tabs"
          role="group"
          aria-label="Object properties"
        >
          <button
            data-object-section="transform"
            aria-pressed={s.objectSection === "transform"}
            className={s.objectSection === "transform" ? "active" : ""}
          >
            Size &amp; position
          </button>
          <button
            data-object-section="appearance"
            aria-pressed={s.objectSection === "appearance"}
            className={s.objectSection === "appearance" ? "active" : ""}
          >
            Appearance
          </button>
        </div>
        {s.objectSection === "appearance" ? (
          <AppearancePanel item={i} hasCopiedLook={s.hasCopiedLook} />
        ) : (
          <>
            <label className="field">
              Variant
              <select
                id="instance-variant"
                key={i.variant.id}
                defaultValue={i.variant.id}
                disabled={i.locked}
              >
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="muted">
              {i.variant.sku || "No SKU"}{" "}
              {i.variant.price === undefined
                ? ""
                : `· ${money(i.variant.price, i.variant.currency)}`}
            </p>
            {allowedFixtures(i.typeId).length > 0 && (
              <label className="field">
                Integrated fixture
                <select
                  data-field="fixture"
                  defaultValue={i.appearance?.fixture || ""}
                  key={i.appearance?.fixture || "none"}
                  disabled={i.locked || i.variant.fixed}
                >
                  <option value="">None</option>
                  {allowedFixtures(i.typeId).map((f) => (
                    <option key={f} value={f}>
                      {f === "hob"
                        ? "Cooktop"
                        : f === "basin"
                          ? "Basin"
                          : "Sink"}
                    </option>
                  ))}
                </select>
                <span className="muted">
                  {i.variant.fixed
                    ? "Convert to a custom object to configure its fixture."
                    : "The fixture is part of this unit and moves, rotates and duplicates with it."}
                </span>
              </label>
            )}
            <div className="field-grid">
              <Field
                label="Width · mm"
                id="width"
                value={i.variant.width}
                disabled={i.variant.fixed || i.locked}
                min={10}
              />
              <Field
                label="Depth · mm"
                id="depth"
                value={i.variant.depth}
                disabled={i.variant.fixed || i.locked}
                min={10}
              />
              <Field label="X · mm" id="x" value={i.x} disabled={i.locked} />
              <Field label="Y · mm" id="y" value={i.y} disabled={i.locked} />
              <Field
                label="Rotation · °"
                id="rotation"
                value={i.rotation}
                disabled={i.locked}
              />
              <Field
                label="Finish"
                id="color"
                type="color"
                value={i.variant.color}
                disabled={i.locked || i.variant.fixed}
              />
            </div>
            <label className="check">
              <input
                id="clearance-enabled"
                type="checkbox"
                defaultChecked={!!i.clearance?.enabled}
                key={String(i.clearance?.enabled)}
                disabled={i.locked}
              />{" "}
              Show front clearance
            </label>
            {i.clearance?.enabled && (
              <>
                <Field
                  label="Clearance depth · mm"
                  id="clearanceDepth"
                  value={i.clearance.depth}
                  min={100}
                  max={5000}
                  disabled={i.locked}
                />
                <p className="muted">
                  Advisory area from the front edge; check door and object
                  conflicts in Issues.
                </p>
              </>
            )}
            <h3>Planning estimate</h3>
            <p className="muted">Optional values you provide for this plan.</p>
            <Field
              label="Item reference"
              id="quoteSku"
              value={i.quote?.sku || ""}
              type="text"
              disabled={i.locked}
            />
            <div className="field-grid">
              <label className="field">
                Unit price
                <input
                  data-field="quotePrice"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={i.quote?.price ?? ""}
                  disabled={i.locked}
                />
              </label>
              <Field
                label="Currency"
                id="quoteCurrency"
                value={i.quote?.currency || "EUR"}
                type="text"
                disabled={i.locked}
              />
            </div>
            <label className="check">
              <input
                id="lock-item"
                type="checkbox"
                key={String(i.locked)}
                defaultChecked={i.locked}
              />{" "}
              Lock position and dimensions
            </label>
            <div className="button-stack">
              <Action id="rotate" disabled={i.locked}>
                Rotate 90°
              </Action>
              <Action id="duplicate">Duplicate object</Action>
              {i.variant.fixed && (
                <Action id="convert" disabled={i.locked}>
                  Convert to resizable custom item
                </Action>
              )}
              <Action id="delete" className="danger" disabled={i.locked}>
                Delete object
              </Action>
            </div>
            <p className="muted">
              {i.variant.fixed
                ? "Product dimensions stay fixed to preserve the SKU. Convert to a custom item to resize."
                : "Custom items are planning copies. Optional references and prices can be entered above."}
            </p>
          </>
        )}
      </>
    );
  }
  if (w)
    return (
      <>
        <div className="section-title">
          <h2>Wall</h2>
          <span className="tag">
            {wallFixed(plan, w.id) ? "Fixed" : "Unlocked"}
          </span>
        </div>
        <p className="muted">
          Use Fix wall / Unlock wall above the plan. Fixed walls keep their
          endpoints, length, thickness and height. Unlocking a wall also
          releases any room lock that would prevent editing it; other explicitly
          fixed walls stay fixed.
        </p>
        <div className="field-grid">
          <Field
            label="Length · mm"
            id="wallLength"
            disabled={wallFixed(plan, w.id)}
            value={Math.round(distance(w.a, w.b))}
          />
          <Field
            label="Thickness · mm"
            id="thickness"
            disabled={wallFixed(plan, w.id)}
            value={w.thickness}
            min={20}
            max={1000}
          />
          <Field
            label="Height · mm"
            id="wallHeight"
            disabled={wallFixed(plan, w.id)}
            value={w.height || 2700}
            min={100}
          />
          <Field
            label="Move perpendicular · mm"
            id="wallOffset"
            disabled={wallFixed(plan, w.id)}
            value={0}
          />
          <Field
            label="Start X"
            id="ax"
            disabled={wallFixed(plan, w.id)}
            value={w.a.x}
          />
          <Field
            label="Start Y"
            id="ay"
            disabled={wallFixed(plan, w.id)}
            value={w.a.y}
          />
          <Field
            label="End X"
            id="bx"
            disabled={wallFixed(plan, w.id)}
            value={w.b.x}
          />
          <Field
            label="End Y"
            id="by"
            disabled={wallFixed(plan, w.id)}
            value={w.b.y}
          />
        </div>
        <div className="wall-opening-actions">
          <Action id="wall-door">
            <Icon name="door" />
            Add door
          </Action>
          <Action id="wall-window">
            <Icon name="window" />
            Add window
          </Action>
        </div>
        <p className="muted">
          Drag the wall to move it, or drag an endpoint to reshape. Drop an
          endpoint on another wall or corner to connect. Double-click a wall to
          add a corner.
        </p>
        <Action id="split" disabled={wallFixed(plan, w.id)}>
          Add corner at midpoint
        </Action>
        <Action id="wall-corner" disabled={wallFixed(plan, w.id)}>
          Add corner at cursor
        </Action>
        <Action id="delete" className="danger" disabled={wallFixed(plan, w.id)}>
          Delete wall and attached openings
        </Action>
      </>
    );
  if (r)
    return (
      <>
        <div className="section-title">
          <h2>Room</h2>
          <span className="tag">
            {r.locked !== false ? "Fixed" : "Unlocked"}
          </span>
        </div>
        <Field label="Room name" id="roomName" value={r.name} type="text" />
        <Action id="room-layout">Add kitchen or bathroom layout</Action>
        <Action id="service-menu">Add utility point</Action>
        <FlooringPanel room={r} />
        <div className="room-finish">
          <h3>Room colour</h3>
          <div className="color-swatches">
            {[
              "#e6e8df",
              "#e4d7c6",
              "#cbd8ce",
              "#d4dce5",
              "#e5d2cb",
              "#d9d3e3",
            ].map((color) => (
              <button
                key={color}
                style={{ backgroundColor: color }}
                data-room-color={color}
                aria-label={`Room colour ${color}`}
                aria-pressed={r.color === color}
              />
            ))}
          </div>
          <Field
            label="Custom room colour"
            id="roomColor"
            value={r.color || "#e6e8df"}
            type="color"
          />
        </div>
        <div className="field-grid">
          <Field
            label="Width · mm"
            id="roomWidth"
            disabled={r.locked !== false}
            value={Math.round(extent(r.points).width)}
            min={500}
          />
          <Field
            label="Depth · mm"
            id="roomDepth"
            disabled={r.locked !== false}
            value={Math.round(extent(r.points).height)}
            min={500}
          />
          <Field
            label="X · mm"
            id="roomX"
            disabled={r.locked !== false}
            value={Math.round(extent(r.points).x)}
          />
          <Field
            label="Y · mm"
            id="roomY"
            disabled={r.locked !== false}
            value={Math.round(extent(r.points).y)}
          />
        </div>
        <div className="room-area">
          {(netArea(r, plan) / 1e6).toFixed(2)} <span>m²</span>
        </div>
        <p className="muted">
          {r.locked !== false
            ? "This room is fixed. Unlock it to move, resize or delete its structure. Furniture, flooring and room finishes remain editable."
            : "Drag the floor to move this room and its unlocked furniture. Drag square handles to resize. Unlock adjoining rooms before changing shared walls. Width and depth use wall centre lines."}
        </p>
        <Action id="delete" className="danger" disabled={r.locked !== false}>
          Delete room and outer walls
        </Action>
        <Action id="delete-label" disabled={r.locked !== false}>
          Remove room label only
        </Action>
        <p className="muted">
          Deleting a room keeps its furniture and any walls shared with another
          room.
        </p>
      </>
    );
  if (o)
    return (
      <>
        <h2>{o.kind === "door" ? "Door" : "Window"}</h2>
        <Field label="Width · mm" id="openingWidth" value={o.width} />
        <Field
          label="Wall position · %"
          id="openingPosition"
          value={Math.round(o.t * 100)}
          min={0}
          max={100}
        />
        {o.kind === "door" && (
          <>
            <Action id="flip">Reverse swing</Action>
            <Action id="hinge">Hinge: {o.hinge || "left"} · switch side</Action>
          </>
        )}
        <Action id="delete" className="danger">
          Delete opening
        </Action>
      </>
    );
  if (d)
    return (
      <>
        <h2>Dimension</h2>
        <p className="muted">{(distance(d.a, d.b) / 1000).toFixed(2)} m</p>
        <div className="field-grid">
          <Field label="Start X · mm" id="dimAx" value={Math.round(d.a.x)} />
          <Field label="Start Y · mm" id="dimAy" value={Math.round(d.a.y)} />
          <Field label="End X · mm" id="dimBx" value={Math.round(d.b.x)} />
          <Field label="End Y · mm" id="dimBy" value={Math.round(d.b.y)} />
        </div>
        <p className="muted">
          Drag either endpoint to change the measurement. Drag the line to
          reposition both endpoints.
        </p>
        <Action id="delete" className="danger">
          Delete dimension
        </Action>
      </>
    );
  return <PlanOverview s={s} />;
}
function EditActions({ s }: { s: EditorState }) {
  const ids = s.selected,
    item = s.plan.items.find((i) => i.id === ids[0]),
    room = s.plan.rooms.find((r) => r.id === ids[0]),
    wall = s.plan.walls.find((w) => w.id === ids[0]);
  const name =
    ids.length > 1
      ? `${ids.length} selected`
      : item?.typeName ||
        room?.name ||
        (wall ? "Wall" : ids.length ? "Selected element" : "");
  const objects = s.plan.items.filter((i) => ids.includes(i.id));
  return (
    <div className="edit-actions" role="toolbar" aria-label="Selection actions">
      <div className="selection-controls">
        {ids.length ? (
          <>
            <strong className="selection-name" title={name}>
              {name}
            </strong>
            <Action id="duplicate">Duplicate</Action>
            <Action id="focus-selection">Focus</Action>
            {s.plan.walls.some((w) => ids.includes(w.id)) && (
              <Action id="toggle-wall-lock">
                {s.plan.walls
                  .filter((w) => ids.includes(w.id))
                  .every((w) => wallFixed(s.plan, w.id))
                  ? ids.length === 1
                    ? "Unlock wall"
                    : "Unlock selected walls"
                  : ids.length === 1
                    ? "Fix wall"
                    : "Fix selected walls"}
              </Action>
            )}
            {room && ids.length === 1 && (
              <Action id="toggle-room-lock">
                {room.locked !== false ? "Unlock room" : "Fix room"}
              </Action>
            )}
            {objects.length > 0 && (
              <Action id="rotate" disabled={objects.every((i) => i.locked)}>
                Rotate
              </Action>
            )}
            {objects.length > 0 && (
              <Action id="lock-selected">
                {objects.every((i) => i.locked) ? "Unlock" : "Lock"}
              </Action>
            )}
            {item?.variant.fixed && ids.length === 1 && (
              <Action id="convert" disabled={item.locked}>
                Resize freely
              </Action>
            )}
            {wall && ids.length === 1 && (
              <Action id="split" disabled={wallFixed(s.plan, wall.id)}>
                Add corner
              </Action>
            )}
            {s.plan.walls.filter((w) => ids.includes(w.id)).length === 2 && (
              <Action id="connect">Connect</Action>
            )}
            <Action
              id="delete"
              className="danger"
              disabled={
                (!!room && room.locked !== false) ||
                (!!wall && wallFixed(s.plan, wall.id))
              }
            >
              Delete
            </Action>
            <Action id="clear-selection">Deselect</Action>
          </>
        ) : s.tool === "place" ||
          s.tool.startsWith("shape-") ||
          ["room", "wall", "door", "window", "measure", "column"].includes(
            s.tool,
          ) ? (
          <>
            <span className="selection-instruction">
              {s.tool === "wall"
                ? "Click points to draw walls"
                : "Click or drag in the plan to add"}
            </span>
            <label className="repeat-placement">
              <input
                id="repeat-placement"
                type="checkbox"
                key={String(s.repeatPlacement)}
                defaultChecked={s.repeatPlacement}
              />{" "}
              Keep placing
            </label>
            <button data-tool="select">Done</button>
          </>
        ) : (
          <>
            <span className="selection-instruction">
              Select and drag to edit
            </span>
            <Action id="select-all">Select all</Action>
          </>
        )}
      </div>
      <label className="pick-filter">
        Pick
        <select
          id="selection-scope"
          key={s.selectionScope}
          defaultValue={s.selectionScope}
        >
          <option value="all">Everything</option>
          <option value="furniture">Furniture only</option>
          <option value="structure">Walls &amp; rooms</option>
        </select>
      </label>
    </div>
  );
}
function PlacementTray({ s }: { s: EditorState }) {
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
function PlanOverview({ s }: { s: EditorState }) {
  const { plan } = s,
    area = plan.rooms.reduce((n, r) => n + netArea(r, plan), 0) / 1e6;
  return (
    <div className="plan-overview">
      <h2>{plan.name}</h2>
      <Action id="service-menu">Add utility point</Action>
      <p className="overview-description">
        {plan.preset === "Shop" ? "Shop layout" : "Home furnishing"} ·
        single-level plan
      </p>
      <div className="plan-summary">
        <span>
          <b>{area.toFixed(1)}</b> m² net
        </span>
        <span>
          <b>{plan.rooms.length}</b> rooms
        </span>
        <span>
          <b>{plan.items.length}</b> objects
        </span>
      </div>
      <h3>Rooms</h3>
      <p className="muted">
        Select a room to focus on its layout and dimensions.
      </p>
      <div className="room-navigator">
        {plan.rooms.map((r) => (
          <button key={r.id} data-select-element={r.id}>
            <span
              className="room-swatch"
              style={{ background: r.color || "#d4dccf" }}
            />
            <span>
              <strong>{r.name}</strong>
              <small>
                {(extent(r.points).width / 1000).toFixed(2)} ×{" "}
                {(extent(r.points).height / 1000).toFixed(2)} m
              </small>
            </span>
            <b>
              {(netArea(r, plan) / 1e6).toFixed(1)}
              <small> m²</small>
            </b>
          </button>
        ))}
        {!plan.rooms.length && (
          <p className="empty">
            Choose Room to drag a rectangle, or connect walls into a closed
            outline.
          </p>
        )}
      </div>
      <div className="overview-actions">
        <button data-action="draw-room">
          <Icon name="room" />
          Draw a room
        </button>
        <Action id="open-library">
          <Icon name="library" />
          Browse objects
        </Action>
      </div>
      <h3>Reference image</h3>
      {plan.underlay ? (
        <>
          <p className="muted">
            Locked beneath the plan. Calibrate it using two points with a known
            separation.
          </p>
          <Action id="calibrate">Calibrate scale</Action>
          <Field
            label="Opacity"
            id="opacity"
            value={plan.underlay.opacity}
            type="range"
            min={0}
            max={1}
          />
          <Action id="remove-image">Remove image</Action>
        </>
      ) : (
        <>
          <p className="muted">Trace an existing drawing at its real scale.</p>
          <Action id="image">
            <Icon name="image" />
            Add reference image
          </Action>
        </>
      )}
      <p className="planning-note">
        Dimensions are planning aids. Confirm measurements on site before
        installation.
      </p>
    </div>
  );
}
const Viewer3D = lazy(() =>
  import("./viewer3d.tsx").then((m) => ({ default: m.Viewer3D })),
);
function App() {
  const [show3D, setShow3D] = useState(false);
  const close3D = useCallback(() => setShow3D(false), []);
  const [s, setState] = useState<EditorState>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    startEditor((next) =>
      flushSync(() => {
        setState({ ...next });
        setRevision((n) => n + 1);
      }),
    );
  }, []);
  const elements = s
    ? [
        ...s.plan.items.map((i) => ({
          id: i.id,
          name: `${i.typeName} · ${i.variant.name}`,
        })),
        ...s.plan.rooms.map((r) => ({ id: r.id, name: `Room · ${r.name}` })),
        ...s.plan.walls.map((w, i) => ({ id: w.id, name: `Wall ${i + 1}` })),
        ...s.plan.openings.map((o) => ({ id: o.id, name: o.kind })),
        ...s.plan.dimensions.map((d) => ({ id: d.id, name: "Dimension" })),
        ...(s.plan.services || []).map((q) => ({
          id: q.id,
          name: `Utility · ${serviceKinds.find((k) => k.id === q.kind)?.name}${q.visible ? "" : " (hidden)"}`,
        })),
      ]
    : [];
  return (
    <>
      <header className="project-bar">
        <a className="brand" href="#" aria-label="Forma planner">
          forma
        </a>
        <div className="project-switcher">
          <input
            id="project-name"
            aria-label="Project name"
            maxLength={100}
            key={`${s?.plan.id}-${s?.plan.name}`}
            defaultValue={s?.plan.name}
          />
          <Action id="library">Projects</Action>
        </div>
        <div className="history">
          <button
            data-action="undo"
            aria-label="Undo (Ctrl+Z)"
            disabled={!s?.canUndo}
            title="Undo"
          >
            <Icon name="undo" />
          </button>
          <button
            data-action="redo"
            aria-label="Redo (Ctrl+Shift+Z)"
            disabled={!s?.canRedo}
            title="Redo"
          >
            <Icon name="redo" />
          </button>
        </div>
        <span id="save-status" role="status">
          Opening workspace…
        </span>
        <div className="header-actions">
          <button
            className="primary"
            disabled={!s}
            onClick={() => setShow3D(true)}
          >
            View in 3D
          </button>
          <Action id="new">New plan</Action>
          <Action id="import">Import</Action>
          <Action id="export" className="primary">
            Export plan
          </Action>
          <button
            data-action="help"
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
          >
            <Icon name="help" />
          </button>
          <button
            data-action="toggle-panel"
            aria-label={s?.panelOpen ? "Hide details" : "Show details"}
            title={s?.panelOpen ? "Hide details" : "Show details"}
          >
            <Icon name="panel" />
          </button>
        </div>
      </header>
      <div
        className={`workspace canvas-workspace ${s?.panelOpen === false ? "panel-collapsed" : ""}`}
      >
        <aside className="tool-rail" aria-label="Planner tools">
          <div
            className="rail-drawing"
            role="toolbar"
            aria-label="Drawing tools"
          >
            {tools.map(([id, name, key]) => (
              <button
                key={id}
                data-tool={id}
                title={`${name} (${key})`}
                aria-label={`${name} (${key})`}
                className={s?.tool === id ? "active" : ""}
                aria-pressed={s?.tool === id}
              >
                <Icon name={id} />
                <span>{name}</span>
              </button>
            ))}
          </div>
          <div className="rail-shapes" aria-label="Quick planning shapes">
            <button
              data-action="add-rectangle"
              title="Resizable rectangle"
              aria-label="Rectangle"
            >
              <Icon name="rect" />
              <span>Rectangle</span>
            </button>
            <button
              data-action="add-circle"
              title="Resizable circle"
              aria-label="Circle"
            >
              <Icon name="circle" />
              <span>Circle</span>
            </button>
            <button
              data-action="image"
              title="Trace an image"
              aria-label="Trace image"
            >
              <Icon name="image" />
              <span>Trace</span>
            </button>
          </div>
          <div className="rail-bottom">
            <button
              data-action="open-library"
              title="Object catalogue (C)"
              aria-label="Object catalogue (C)"
              className={s?.tab === "library" ? "active" : ""}
            >
              <Icon name="library" />
              <span>Objects</span>
            </button>
            <button
              data-tab="plan"
              title="Plan overview"
              aria-label="Plan overview"
            >
              <Icon name="plan" />
              <span>Plan</span>
            </button>
          </div>
        </aside>
        <main>
          <div className="canvas-heading">
            <h2 id="canvas-title">{s?.plan.name || "Opening plan…"}</h2>
            <span className="view-mode">2D plan</span>
            <label className="wall-preset">
              New walls
              <select
                id="wall-thickness"
                key={s?.wallThickness}
                defaultValue={s?.wallThickness || 150}
                aria-label="New wall thickness"
              >
                {[100, 150, 200, 300].map((n) => (
                  <option key={n} value={n}>
                    {n} mm
                  </option>
                ))}
              </select>
            </label>
          </div>
          {s && <EditActions s={s} />}
          <div id="stage">
            <svg
              id="canvas"
              role="img"
              aria-label="Interactive dimensioned floor plan"
              tabIndex={0}
            >
              <defs>
                <pattern
                  id="grid"
                  width={s?.grid || 100}
                  height={s?.grid || 100}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M${s?.grid || 100} 0H0V${s?.grid || 100}`}
                    fill="none"
                    stroke="#d9ddd4"
                    strokeWidth="4"
                  />
                </pattern>
              </defs>
              <g id="drawing" />
              <g id="preview" pointerEvents="none" />
            </svg>
            <div id="canvas-help" />
            <div className="scale-bar" aria-label="Plan scale">
              <div className="scale-labels">
                <span>0</span>
                <span id="scale-value">1 m</span>
              </div>
              <div id="scale-rule" />
            </div>
            <div className="zoom">
              <button data-action="zoom-out" aria-label="Zoom out">
                <Icon name="minus" />
              </button>
              <span id="zoom-label">100%</span>
              <button data-action="zoom-in" aria-label="Zoom in">
                <Icon name="plus" />
              </button>
              <button
                data-action="fit"
                title="Fit plan (F)"
                aria-label="Fit plan"
              >
                <Icon name="focus" />
              </button>
            </div>
          </div>
          <footer>
            <span id="plan-stats">
              {s &&
                `${s.plan.rooms.length} rooms · ${s.plan.items.length} objects · ${(s.plan.rooms.reduce((sum, r) => sum + netArea(r, s.plan), 0) / 1e6).toFixed(1)} m² internal area`}
            </span>
            <div>
              <label>
                <input id="snap" type="checkbox" defaultChecked />
                Snap
              </label>
              <select id="grid-size" aria-label="Grid size" defaultValue="100">
                {[50, 100, 250, 500].map((n) => (
                  <option key={n} value={n}>
                    {n} mm
                  </option>
                ))}
              </select>
              <label>
                <input id="labels" type="checkbox" defaultChecked />
                Dimensions
              </label>
            </div>
          </footer>
        </main>
        <aside
          className="inspector details-panel"
          hidden={s?.panelOpen === false}
          aria-label="Plan details"
        >
          <div
            className="inspector-tabs"
            role="tablist"
            aria-label="Editor panels"
          >
            {[
              ["catalogue", "Properties"],
              ["library", "Catalogue"],
              ["items", "Items"],
              ["issues", "Issues"],
              ["plan", "Plan"],
            ].map(([id, label]) => (
              <button
                role="tab"
                id={`editor-tab-${id}`}
                aria-controls={
                  id === "library" ? "library-panel" : "properties-panel"
                }
                tabIndex={s?.tab === id ? 0 : -1}
                aria-selected={s?.tab === id}
                key={id}
                data-tab={id}
                className={s?.tab === id ? "active" : ""}
              >
                {label}
                {id === "items" && (
                  <span id="item-count"> {s?.plan.items.length || 0}</span>
                )}
              </button>
            ))}
          </div>
          <div
            className="catalogue library-panel"
            id="library-panel"
            role="tabpanel"
            aria-labelledby="editor-tab-library"
            hidden={s?.tab !== "library"}
          >
            <div className="panel-heading">
              <h1>Object catalogue</h1>
              <Action id="custom" className="text-button">
                + Custom
              </Action>
            </div>
            <div className="segmented">
              {["Shop", "Home"].map((c) => (
                <button
                  key={c}
                  data-collection={c}
                  className={s?.collection === c ? "active" : ""}
                >
                  {c === "Shop" ? "Shop fixtures" : "Home furniture"}
                </button>
              ))}
            </div>
            <label className="search">
              <span>Find an object</span>
              <input
                id="search"
                placeholder="Search shelves, sofas…"
                type="search"
              />
            </label>
            {s && <Catalogue s={s} />}
            <div className="catalogue-actions">
              <Action id="catalogue-import">Import catalogue</Action>
              <Action id="catalogue-export">Save catalogue</Action>
            </div>
            {s && <PlacementTray s={s} />}
            <div className="catalogue-note">
              Fictional starter products &amp; prices · dimensions in mm
            </div>
          </div>
          <div
            className="properties-panel"
            id="properties-panel"
            role="tabpanel"
            aria-labelledby={`editor-tab-${s?.tab || "catalogue"}`}
            hidden={s?.tab === "library"}
          >
            <label className="scene-picker">
              Select a plan element
              <select
                id="element-picker"
                aria-label="Select plan element"
                key={s?.selected[0] || ""}
                defaultValue={s?.selected[0] || ""}
              >
                <option value="">Choose an element…</option>
                {elements.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <div id="inspector">
              {s && s.tab !== "library" && (
                <Inspector
                  key={
                    s.objectSection === "appearance" &&
                    s.selected.length === 1 &&
                    s.plan.items.some(
                      (i) => i.id === s.selected[0] && i.shape === "bed",
                    )
                      ? `bed-appearance-${s.plan.id}-${s.selected[0]}`
                      : revision
                  }
                  s={s}
                />
              )}
            </div>
          </div>
        </aside>
      </div>
      {show3D && s && (
        <Suspense fallback={<div className="viewer3d-error">Loading 3D…</div>}>
          <Viewer3D plan={s.plan} onClose={close3D} />
        </Suspense>
      )}
      <div id="toast" role="status" aria-live="polite" />
      <dialog id="dialog" aria-labelledby="dialog-title">
        <div id="dialog-content" />
      </dialog>
      <input id="file-input" type="file" hidden />
    </>
  );
}
createRoot(document.getElementById("app")!).render(<App />);
