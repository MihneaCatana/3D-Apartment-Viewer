import {
  clone,
  distance,
  makeItem,
  normalizeWalls,
  project,
  uid,
  validOpening,
} from "../plan/model.ts";
import type { Plan, Point } from "../plan/model.ts";
import type { ServiceKind } from "../plan/service-schema.ts";
import { snapFixture } from "../plan/geometry/placement.ts";
import { field } from "./field.ts";
import type { GestureState, GestureControls } from "./gestures.ts";

type DrawingControls = Pick<
  GestureControls,
  | "change"
  | "dialog"
  | "openDialog"
  | "pxSize"
  | "query"
  | "render"
  | "renderCanvas"
  | "toast"
>;

export function handleDrawingPress(
  state: GestureState,
  controls: DrawingControls,
  raw: Point,
  p: Point,
  bypassSnap: boolean,
): boolean {
  const {
    change,
    dialog,
    openDialog,
    pxSize,
    query: $,
    render,
    renderCanvas,
    toast,
  } = controls;

  function finishPlacement(id: string) {
    if (!state.repeatPlacement) {
      state.tool = "select";
      state.selected = [id];
      state.tab = "catalogue";
    }
    state.pending = [];
  }

  if (state.calibrating) {
    state.pending.push(raw);
    if (state.pending.length === 2) {
      const len = distance(state.pending[0], state.pending[1]);
      state.pending = [];
      state.calibrating = false;
      if (len < 10) {
        toast("Choose two distinct points.");
        return true;
      }
      openDialog(
        `<h2>Calibrate reference image</h2><p>What is the real distance between the two points?</p><form id="calibrate-form">${field("Known distance · mm", "known", 1000, "number", 'min="10" required')}<button class="primary">Apply scale</button></form>`,
        () => {
          $("#calibrate-form").onsubmit = (e) => {
            e.preventDefault();
            const mm = Number(
              $<HTMLInputElement>('[data-field="known"]').value,
            );
            if (!Number.isFinite(mm) || mm < 10) return;
            change((p) => {
              if (p.underlay) {
                p.underlay.width *= mm / len;
                p.underlay.height *= mm / len;
              }
            });
            dialog.close();
          };
        },
      );
    }
    return true;
  }
  if (state.tool === "room") {
    state.pending = [p];
    return true;
  }
  if (state.tool === "wall") {
    if (state.pending.length >= 3 && equalNear(p, state.pending[0], pxSize())) {
      if (
        change((next) => {
          next.rooms.push({
            id: uid(),
            name: `Room ${next.rooms.length + 1}`,
            points: clone(state.pending),
          });
          addWall(
            next,
            state.pending[state.pending.length - 1],
            state.pending[0],
            state.wallThickness,
          );
        })
      ) {
        state.pending = [];
        if (!state.repeatPlacement) state.tool = "select";
        render();
      }
      return true;
    }
    if (
      state.pending.length &&
      !change((next) =>
        addWall(
          next,
          state.pending[state.pending.length - 1],
          p,
          state.wallThickness,
        ),
      )
    )
      return true;
    state.pending.push(p);
    renderCanvas();
    return true;
  }
  if (state.tool === "measure") {
    state.pending.push(p);
    if (state.pending.length === 2) {
      const id = uid();
      change((next) => {
        next.dimensions.push({ id, a: state.pending[0], b: state.pending[1] });
        finishPlacement(id);
      });
      state.pending = [];
    }
    return true;
  }
  if (state.tool === "door" || state.tool === "window") {
    const nearest = state.plan.walls
      .map((w) => ({ w, ...project(raw, w) }))
      .sort((a, b) => distance(a.p, raw) - distance(b.p, raw))[0];
    if (!nearest || distance(nearest.p, raw) > pxSize() * 24) {
      toast("Click a wall to attach this opening.");
      return true;
    }
    const o = {
      id: uid(),
      wallId: nearest.w.id,
      t: nearest.t,
      width: state.tool === "door" ? 900 : 1200,
      kind: state.tool as "door" | "window",
      flip: false,
    };
    change((next) => {
      if (!validOpening(next, o))
        throw Error(
          "The opening does not fit here. Move away from the corner or another opening.",
        );
      next.openings.push(o);
      finishPlacement(o.id);
    });
    return true;
  }
  if (state.tool === "column") {
    const i = makeItem(
      {
        id: "column",
        name: "Fixed column",
        collection: "Shop",
        category: "Structure",
        shape: "rect",
        variants: [],
      },
      {
        id: uid(),
        name: "Column",
        width: 400,
        depth: 400,
        color: "#66776b",
        fixed: false,
      },
      p,
    );
    i.locked = true;
    change((next) => {
      next.items.push(i);
      finishPlacement(i.id);
    });
    return true;
  }
  if (state.tool === "place") {
    const t = state.catalog.find((t) => t.id === state.activeType);
    if (t) {
      const i = makeItem(
        t,
        t.variants.find((v) => v.id === state.activeVariant) || t.variants[0],
        p,
      );
      change((next) => {
        next.items.push(i);
        if (state.snap && !bypassSnap) snapFixture(next, i.id);
        finishPlacement(i.id);
      });
    }
    return true;
  }
  if (state.tool.startsWith("service-")) {
    const kind = state.tool.slice(8) as ServiceKind,
      nearest = state.plan.walls
        .map((w) => ({ w, ...project(p, w) }))
        .sort((a, b) => distance(a.p, p) - distance(b.p, p))[0];
    const q = {
      id: uid(),
      kind,
      x: p.x,
      y: p.y,
      note: "",
      locked: false,
      visible: true,
      ...(nearest && distance(nearest.p, p) < Math.min(400, pxSize() * 20)
        ? { wallId: nearest.w.id, t: nearest.t }
        : {}),
    };
    change((next) => {
      (next.services ||= []).push(q);
      state.tool = "select";
      state.selected = [q.id];
      state.tab = "catalogue";
      state.pending = [];
    });
    return true;
  }
  if (state.tool.startsWith("shape-")) {
    const shape = state.tool.slice(6),
      i = makeItem(
        {
          id: "planning-" + shape,
          name: shape === "rect" ? "Planning rectangle" : "Planning ellipse",
          collection: state.collection,
          category: "Planning shapes",
          shape,
          variants: [],
        },
        {
          id: uid(),
          name: "Custom footprint",
          width: 1000,
          depth: shape === "ellipse" ? 1000 : 600,
          color: "#b8c8b5",
          fixed: false,
        },
        p,
      );
    change((next) => {
      next.items.push(i);
      finishPlacement(i.id);
    });
    return true;
  }
  return false;
}

function equalNear(a: Point, b: Point, pixelSize: number) {
  return distance(a, b) < Math.max(1, pixelSize * 10);
}
function addWall(p: Plan, a: Point, b: Point, thickness: number) {
  if (distance(a, b) < 100) throw Error("A wall must be at least 100 mm long.");
  if (
    !p.walls.some(
      (w) =>
        (distance(w.a, a) < 1 && distance(w.b, b) < 1) ||
        (distance(w.a, b) < 1 && distance(w.b, a) < 1),
    )
  )
    p.walls.push({
      id: uid(),
      a: { ...a },
      b: { ...b },
      thickness,
      height: 2700,
    });
  normalizeWalls(p);
}
