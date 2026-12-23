import type { EditorState } from "../state.ts";
import { Action, Field, Icon, money } from "./shared.tsx";
import { wallFixed } from "../../plan/geometry/room-locks.ts";
import {
  distance,
  netArea,
  itemLines,
  estimate,
  inside,
  corners,
  allowedFixtures,
  itemPricing,
} from "../../plan/model.ts";
import { extent } from "../../plan/geometry/editing.ts";
import { AppearancePanel } from "./appearance-panel.tsx";
import { appearanceSummary } from "../../plan/items/appearance.ts";
import {
  objectTouchesWall,
  objectsOverlap,
} from "../../plan/geometry/placement.ts";
import { FlooringPanel } from "./flooring-panel.tsx";
import { serviceKinds } from "../../plan/service-schema.ts";
import {
  servicePosition,
  serviceOffset,
  clearanceConflicts,
} from "../../plan/services.ts";
import { PlanOverview } from "./PlanOverview.tsx";

export function Inspector({ s }: { s: EditorState }) {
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
        <div className="room-sizing">
          <div className="section-title">
            <h3>Size &amp; position</h3>
            <Action id="toggle-room-lock">
              {r.locked !== false ? "Unlock to resize" : "Lock dimensions"}
            </Action>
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
              ? "Unlock to change dimensions or move walls. You can rename and furnish a fixed room."
              : "Drag the floor to move this room and its unlocked furniture. Drag square handles to resize. Unlock adjoining rooms before changing shared walls. Width and depth use wall centre lines."}
          </p>
        </div>
        <div className="room-next">
          <Action id="edit-rooms">All rooms</Action>
          <Action id="add-furniture" className="primary">
            Furnish room
          </Action>
        </div>
        <div className="room-services">
          <Action id="room-layout">Add kitchen or bathroom layout</Action>
          <Action id="service-menu">Add utility point</Action>
        </div>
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
