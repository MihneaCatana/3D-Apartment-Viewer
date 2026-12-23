import type { EditorState } from "../state.ts";
import { Action } from "./shared.tsx";
import { wallFixed } from "../../plan/geometry/room-locks.ts";

export function EditActions({ s }: { s: EditorState }) {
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
                : s.tool === "place"
                  ? "Place " +
                    (s.catalog.find((t) => t.id === s.activeType)?.name ??
                      "object")
                  : s.tool === "room"
                    ? "Drag between opposite corners"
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
              {s.plan.preset === "Home" ? "2D plan" : "Select and drag to edit"}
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
