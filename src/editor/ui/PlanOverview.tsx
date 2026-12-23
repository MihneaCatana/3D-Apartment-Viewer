import { extent } from "../../plan/geometry/editing.ts";
import type { EditorState } from "../state.ts";
import { Action, Field, Icon } from "./shared.tsx";
import { netArea } from "../../plan/model.ts";

export function PlanOverview({ s }: { s: EditorState }) {
  const { plan } = s,
    area = plan.rooms.reduce((n, r) => n + netArea(r, plan), 0) / 1e6;
  return (
    <div className="plan-overview">
      <h2>{plan.preset === "Home" ? "Apartment overview" : plan.name}</h2>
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
      <div className="room-list-heading">
        <h3>Rooms</h3>
        <Action id="draw-room">+ Draw a room</Action>
      </div>
      {plan.rooms.length > 0 && (
        <p className="muted">
          Choose a room to rename it, change its size or update the flooring.
        </p>
      )}
      <div className="room-navigator">
        {plan.rooms.map((r) => (
          <button key={r.id} data-select-element={r.id}>
            <span
              className="room-swatch"
              style={{ background: r.floor?.color || r.color || "#d4dccf" }}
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
            Choose Draw a room, then drag from one corner to the opposite corner
            on the plan.
          </p>
        )}
      </div>
      <div className="overview-actions">
        <Action id="service-menu">Add utility point</Action>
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
