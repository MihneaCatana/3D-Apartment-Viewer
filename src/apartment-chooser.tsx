import { apartment, apartmentTemplates, apartmentArea } from "./apartments.ts";
import { bounds, scene } from "./render.ts";

function preview(p: ReturnType<typeof apartment>) {
  const b = bounds(p);
  return `<svg viewBox="${b.x} ${b.y} ${b.w} ${b.h}">${scene(p, [], false)}</svg>`;
}

export function ApartmentChooser() {
  return (
    <div className="plan-chooser">
      <h2 id="dialog-title">Start a plan</h2>
      <p>
        Your current plan is kept in Projects. Choose an editable starting
        layout.
      </p>
      <h3>Apartments</h3>
      <p className="template-explainer">
        Every apartment includes a furnished kitchen and bathroom. Room count
        includes living rooms and bedrooms; kitchens, bathrooms and entry spaces
        are additional.
      </p>
      <div className="apartment-templates">
        {apartmentTemplates.map((t) => {
          const p = apartment(t.count);
          return (
            <button key={t.count} data-apartment={t.count}>
              <span
                className="apartment-preview"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: preview(p) }}
              />
              <span className="apartment-title">
                <strong>{t.name}</strong>
                <span>{apartmentArea(p).toFixed(0)} m² net</span>
              </span>
              <span className="apartment-description">{t.description}</span>
            </button>
          );
        })}
      </div>
      <h3>Other starting points</h3>
      <div className="new-options">
        <button data-new="Shop-template">
          <strong>Shop layout</strong>
          <span>Sales floor, stockroom &amp; fixtures</span>
        </button>
        <button data-new="Home-template">
          <strong>Home furnishing</strong>
          <span>Two rooms with furniture</span>
        </button>
        <button data-new="Shop-blank">
          <strong>Blank plan</strong>
          <span>Draw your own room or store</span>
        </button>
      </div>
      <p className="template-note">
        Illustrative layouts and furnishings. Adjust dimensions to your space;
        these are not construction drawings.
      </p>
    </div>
  );
}
