import { useRef } from "react";
import "./styles/start.css";

const viewers = [
  {
    id: "apartment",
    title: "Apartment viewer",
    description:
      "Edit a floor plan, arrange furniture and walk through your space in 3D.",
  },
  {
    id: "furniture",
    title: "Furniture viewer",
    description:
      "Browse the catalogue, rotate pieces in 3D and place them in your plan.",
  },
];

export function StartScreen() {
  const guide = useRef<HTMLDialogElement>(null);
  return (
    <div className="start-screen">
      <div className="start-bar">
        <span className="start-logo">forma</span>
        <button onClick={() => guide.current?.showModal()}>
          <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9.5" />
            <path d="M9.3 9a2.8 2.8 0 1 1 4.3 2.4Q12 12.3 12 14m0 3v.1" />
          </svg>
          Quick guide
        </button>
      </div>
      <main className="start-content">
        <h1>Choose your viewer</h1>
        <div className="start-options">
          {viewers.map(({ id, title, description }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-labelledby={id}
              aria-describedby={id + "-intro"}
            >
              <div className="start-art">
                <img src={`./${id}.svg`} alt="" />
              </div>
              <div className="start-caption">
                <div>
                  <h2 id={id}>{title}</h2>
                  <p id={id + "-intro"}>{description}</p>
                </div>
                <svg
                  width="44"
                  height="44"
                  viewBox="0 0 44 44"
                  aria-hidden="true"
                >
                  <path d="M13 22h18m-7-7 7 7-7 7" />
                </svg>
              </div>
            </a>
          ))}
        </div>
        <p className="start-note">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="13" rx="2" />
            <path d="M8 21h8m-4-4v4" />
          </svg>
          Projects are saved in this browser on this device.
        </p>
      </main>
      <dialog ref={guide} className="start-guide" aria-labelledby="guide-title">
        <h2 id="guide-title">Quick guide</h2>
        <h3>Plan an apartment</h3>
        <p>
          Apartment viewer opens your latest project or a furnished two-room
          apartment. Choose <b>New plan</b> for a different layout or{" "}
          <b>Projects</b> to reopen a saved one.
        </p>
        <p>
          Choose <b>Edit rooms</b> to rename or resize a room. Select{" "}
          <b>Add furniture</b>, choose a piece and click the plan to place it.
          Drag it to move it, then choose <b>View in 3D</b> to look around.
        </p>
        <h3>Try a piece of furniture</h3>
        <p>
          In Furniture viewer, search for a product and open it. Drag the
          preview to rotate it. Choose <b>Place in apartment</b>, then click the
          plan where you want it.
        </p>
        <h3>Switch viewers</h3>
        <p>
          Select the <i>forma</i> logo to return here. Use <b>Export plan</b> in
          Apartment viewer to keep a backup.
        </p>
        <button className="primary" onClick={() => guide.current?.close()}>
          Got it
        </button>
      </dialog>
    </div>
  );
}
