import { useMemo, useState } from "react";
import {
  apartment,
  apartmentTemplates,
  apartmentArea,
} from "../../plan/templates/apartments.ts";
import { blank, type Plan } from "../../plan/model.ts";
import { bounds, scene } from "../../rendering/svg/render.ts";

function preview(p: Plan) {
  const b = bounds(p);
  return `<svg viewBox="${b.x} ${b.y} ${b.w} ${b.h}">${scene(p, [], false)}</svg>`;
}

interface Props {
  onCreate: (plan: Plan | "Home" | "Shop") => Promise<void>;
}

export function ApartmentChooser({ onCreate }: Props) {
  const [rooms, filter] = useState(0);
  const [furnished, furnish] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const layouts = useMemo(
    () =>
      apartmentTemplates
        .map((t) => {
          const plan = apartment(t.id, furnished);
          return {
            ...t,
            plan,
            area: apartmentArea(plan),
            image: preview(plan),
          };
        })
        .sort((a, b) => a.area - b.area),
    [furnished],
  );

  async function create(next: Plan | "Home" | "Shop") {
    setBusy(true);
    try {
      await onCreate(next);
    } catch {
      setBusy(false);
      setError(
        "Could not start a new plan. Close this window and export your current plan before trying again.",
      );
    }
  }

  return (
    <div className="plan-chooser">
      <h2 id="dialog-title">Create a plan</h2>
      <p>Choose a layout to open it. Your current plan stays in Projects.</p>
      <fieldset disabled={busy}>
        <div className="template-tools">
          <div role="group" aria-label="Bedrooms">
            {["All", "Studio", "1 bedroom", "2 bedrooms", "3 bedrooms"].map(
              (label, index) => (
                <button
                  key={label}
                  aria-pressed={rooms === index}
                  onClick={() => filter(index)}
                >
                  {label}
                </button>
              ),
            )}
          </div>
          <label>
            <input
              type="checkbox"
              checked={furnished}
              onChange={(e) => furnish(e.target.checked)}
            />{" "}
            Include furniture &amp; fixtures
          </label>
        </div>
        <p className="template-explainer">
          {furnished
            ? "Each home includes a furnished kitchen and bathroom."
            : "Only rooms, flooring, doors and windows will be added."}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="apartment-templates">
          {layouts
            .filter((t) => !rooms || rooms === t.count)
            .map((t) => (
              <button
                key={t.id}
                data-apartment={t.id}
                onClick={() => create(t.plan)}
              >
                <span
                  className="apartment-preview"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: t.image }}
                />
                <span className="apartment-title">
                  <strong>{t.name}</strong>
                  <span>{t.area.toFixed(0)} m² net</span>
                </span>
                <span className="apartment-description">{t.description}</span>
              </button>
            ))}
        </div>
        <h3>Other starting points</h3>
        <div className="new-options">
          <button data-new="Home-blank" onClick={() => create(blank("Home"))}>
            <strong>Blank apartment</strong>
            <span>Draw rooms to your measurements</span>
          </button>
          <button data-new="Home-template" onClick={() => create("Home")}>
            <strong>Home furnishing</strong>
            <span>Two furnished rooms</span>
          </button>
          <button data-new="Shop-template" onClick={() => create("Shop")}>
            <strong>Shop layout</strong>
            <span>Sales floor, stockroom &amp; fixtures</span>
          </button>
          <button data-new="Shop-blank" onClick={() => create(blank("Shop"))}>
            <strong>Blank shop</strong>
            <span>Start with an empty store</span>
          </button>
        </div>
      </fieldset>
      <p className="template-note">
        Illustrative layouts. Check measurements against your space before
        ordering furniture.
      </p>
    </div>
  );
}
