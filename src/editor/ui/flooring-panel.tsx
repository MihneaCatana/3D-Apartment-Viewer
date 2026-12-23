import type { Room } from "../../plan/model.ts";
import { floorPresets } from "../../plan/floor-presets.ts";
import { floorSwatch } from "../../rendering/svg/flooring.ts";

export function FlooringPanel({ room }: { room: Room }) {
  const f = room.floor;
  return (
    <section className="flooring-panel" aria-label="Room flooring">
      <h3>Flooring</h3>
      <p className="muted">
        Choose a finish for this room. It appears in the plan and exports.
      </p>
      <div className="floor-presets">
        {floorPresets.map((p) => (
          <button
            key={p.id}
            data-floor-preset={p.id}
            aria-pressed={
              !!f &&
              (Object.keys(p.floor) as (keyof typeof p.floor)[]).every(
                (k) => f[k] === p.floor[k],
              )
            }
          >
            <span
              className="floor-swatch"
              dangerouslySetInnerHTML={{
                __html: floorSwatch(room.id + "-" + p.id, p.floor),
              }}
            />
            <span>{p.name}</span>
          </button>
        ))}
      </div>
      {f && (
        <>
          <div
            className="floor-current"
            dangerouslySetInnerHTML={{
              __html: floorSwatch(room.id + "-current", f),
            }}
          />
          <div className="field-grid">
            <label className="field">
              Floor colour
              <input
                type="color"
                data-field="floorColor"
                defaultValue={f.color}
                key={f.color}
              />
            </label>
            <label className="field">
              Grain / grout colour
              <input
                type="color"
                data-field="floorSecondary"
                defaultValue={f.secondaryColor}
                key={f.secondaryColor}
              />
            </label>
            <label className="field">
              Direction · °
              <input
                type="number"
                data-field="floorRotation"
                min="0"
                max="360"
                step="15"
                defaultValue={f.rotation}
                key={f.rotation}
              />
            </label>
            <label className="field">
              Pattern size · %
              <input
                type="number"
                data-field="floorScale"
                min="25"
                max="400"
                step="25"
                defaultValue={Math.round(f.scale * 100)}
                key={f.scale}
              />
            </label>
          </div>
          <button data-action="remove-floor">Remove flooring</button>
          <p className="muted">Room colour is used when flooring is removed.</p>
        </>
      )}
    </section>
  );
}
