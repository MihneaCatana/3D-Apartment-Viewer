import { serviceKinds } from "../plan/service-schema.ts";
import { netArea } from "../plan/model.ts";
import {
  useRef,
  useEffect,
  useState,
  useCallback,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { startEditor, type EditorState } from "../editor/editor.ts";
import { Action, Icon, tools } from "../editor/ui/shared.tsx";
import { Catalogue } from "../editor/ui/Catalogue.tsx";
import { Inspector } from "../editor/ui/Inspector.tsx";
import { EditActions } from "../editor/ui/EditActions.tsx";
import { PlacementTray } from "../editor/ui/PlacementTray.tsx";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "./styles/style.css";
import "./styles/workspace.css";
import { StartScreen } from "./StartScreen.tsx";

const Viewer3D = lazy(() =>
  import("../rendering/three/viewer3d.tsx").then((m) => ({
    default: m.Viewer3D,
  })),
);
const FurnitureViewer = lazy(() => import("../editor/ui/FurnitureViewer.tsx"));
function currentView() {
  switch (location.hash) {
    case "#shop":
    case "#apartment":
      return "apartment";
    case "#furniture":
      return "furniture";
    default:
      return "home";
  }
}

function App() {
  const editor = useRef<ReturnType<typeof startEditor> | null>(null);
  const [view, setView] = useState(currentView);
  const home = view === "home";
  const [show3D, setShow3D] = useState(false);
  const close3D = useCallback(() => setShow3D(false), []);
  const [s, setState] = useState<EditorState>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    function navigate() {
      document.querySelector<HTMLDialogElement>("#dialog[open]")?.close();
      setShow3D(false);
      setView(currentView());
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (home || editor.current) return;
    editor.current = startEditor(
      (next) =>
        flushSync(() => {
          setState({ ...next });
          setRevision((n) => n + 1);
        }),
      location.hash === "#shop",
    );
  }, [home]);
  // Keep the live editor and its undo history mounted after the first visit.
  if (home && !editor.current) return <StartScreen />;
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
      <header className="project-bar" inert={view !== "apartment"}>
        <a
          className="brand"
          href="#"
          aria-label="Forma home"
          title="Choose a viewer"
        >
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
            disabled={!s?.catalog.length}
            onClick={() => (location.hash = "furniture")}
          >
            Furniture viewer
          </button>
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
        inert={view !== "apartment"}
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
          <div
            className={
              s?.plan.preset === "Home"
                ? "canvas-heading apartment-heading"
                : "canvas-heading"
            }
          >
            <h2 id="canvas-title">{s?.plan.name || "Opening plan…"}</h2>
            <span className="view-mode">2D plan</span>
            {s?.plan.preset === "Home" && (
              <nav className="apartment-tasks" aria-label="Apartment tools">
                <Action id="new">
                  <Icon name="plan" />
                  Create apartment
                </Action>
                <Action
                  id="edit-rooms"
                  className={
                    s.panelOpen &&
                    (s.tab === "plan" ||
                      (s.tab === "catalogue" &&
                        s.plan.rooms.some((r) => r.id === s.selected[0])))
                      ? "current"
                      : ""
                  }
                >
                  <Icon name="room" />
                  Edit rooms
                </Action>
                <Action
                  id="add-furniture"
                  className={
                    s.panelOpen && s.tab === "library" ? "current" : ""
                  }
                >
                  <Icon name="library" />
                  Add furniture
                </Action>
              </nav>
            )}
            <label
              className="wall-preset"
              hidden={
                s?.plan.preset === "Home" && !["room", "wall"].includes(s.tool)
              }
            >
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
              <h1>
                {s?.collection === "Home"
                  ? "Furniture & fixtures"
                  : "Object catalogue"}
              </h1>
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
            {s?.collection === "Home" && (
              <p className="catalogue-tip" role="status">
                {s.tool === "place"
                  ? "Click a clear spot on the plan to place the selected piece. Esc cancels."
                  : "Choose a piece, then click the plan to place it. You can also drag it onto the floor."}
              </p>
            )}
            <label className="search">
              <span>Find an object</span>
              <input
                id="search"
                placeholder={
                  s?.collection === "Home"
                    ? "Search sofas, beds, desks…"
                    : "Search shelves, counters…"
                }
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
      {home && <StartScreen />}
      {view === "furniture" && (
        <Suspense
          fallback={
            <div className="viewer-loading" role="status">
              Loading furniture…
            </div>
          }
        >
          {s ? (
            <FurnitureViewer
              editor={editor.current!}
              catalog={s.catalog}
              onClose={() => (location.hash = "apartment")}
            />
          ) : (
            <div className="viewer-loading" role="status">
              Opening catalogue…
            </div>
          )}
        </Suspense>
      )}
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
