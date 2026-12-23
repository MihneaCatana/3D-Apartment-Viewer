import { handleDrawingPress } from "./drawing-tools.ts";
import { updateDrag } from "./drag-update.ts";
import {
  clone,
  distance,
  makeItem,
  project,
  rectangle,
  validatePlan,
} from "../plan/model.ts";
import type { ItemType, Plan, Point } from "../plan/model.ts";
import { duplicateSelection, splitWall, type Handle } from "../plan/geometry/editing.ts";
import { roomLocked, wallFixed } from "../plan/geometry/room-locks.ts";
import { snapFixture } from "../plan/geometry/placement.ts";
import { selectInBox, selectionHitAllowed } from "./selection.ts";
import { snapPoint } from "./snapping.ts";
import type { EditorState } from "./state.ts";

export type GestureState = {
  plan: Plan;
  selected: string[];
  tool: string;
  readonly catalog: ItemType[];
  activeType: string;
  activeVariant: string;
  readonly collection: EditorState["collection"];
  tab: string;
  pending: Point[];
  readonly view: { x: number; y: number; w: number; h: number };
  readonly grid: number;
  readonly snap: boolean;
  calibrating: boolean;
  readonly selectionScope: string;
  readonly repeatPlacement: boolean;
  readonly wallThickness: number;
};

export type GestureControls = {
  canvas: SVGSVGElement;
  dialog: HTMLDialogElement;
  query: <T extends HTMLElement = HTMLElement>(selector: string) => T;
  render: () => void;
  renderCanvas: () => void;
  renderPreview: () => void;
  renderInspector: () => void;
  pxSize: () => number;
  zoom: (factor: number, anchor?: Point) => void;
  change: (edit: (plan: Plan) => void) => boolean;
  commit: (next: Plan, before?: Plan) => void;
  toast: (message: string) => void;
  openDialog: (html: string, init?: () => void) => void;
};

export function attachCanvasGestures(
  state: GestureState,
  controls: GestureControls,
) {
  const {
    canvas,
    query: $,
    render,
    renderCanvas,
    renderPreview,
    renderInspector,
    pxSize,
    zoom,
    change,
    commit,
    toast,
  } = controls;
  let hover: Point | null = null;
  let pointerStart: Point | null = null;
  let dragStart: Plan | null = null;
  let dragKind = "";
  let dragId = "";
  let dragMoved = false;
  let space = false;
  let panStart: { x: number; y: number; view: GestureState["view"] } | null =
    null;
  let dragHandle: Handle = "se";
  let junctionSource: Point | null = null;
  let marqueeStart: Point | null = null;
  let marqueeAdd = false;
  let snapTarget: Point | null = null;
  let dragError = "";
  let gestureStart: Point | null = null;
  let duplicateBefore: Plan | null = null;

  function cancel() {
    if (dragStart) state.plan = duplicateBefore || dragStart;
    duplicateBefore = null;
    resetGesture();
  }

  function screenPoint(e: MouseEvent): Point {
    const pt = new DOMPoint(e.clientX, e.clientY);
    const m = canvas.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }

  function snapped(p: Point, bypass = false, excluded: Point[] = []) {
    const result = snapPoint(p, {
      enabled: state.snap && !bypass,
      plan: dragStart || state.plan,
      excluded,
      threshold: pxSize() * 12,
      tool: state.tool,
      grid: state.grid,
    });
    snapTarget = result.target;
    return result.point;
  }

  function resetGesture() {
    dragStart = null;
    pointerStart = null;
    junctionSource = null;
    marqueeStart = null;
    gestureStart = null;
    panStart = null;
    dragError = "";
    dragKind = "";
  }
  const hitAllowed = (kind: string) =>
    selectionHitAllowed(state.selectionScope, kind);
  const pickBox = (a: Point, b: Point) =>
    selectInBox(state.plan, state.selectionScope, a, b);
  canvas.addEventListener("pointerdown", (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    canvas.focus();
    canvas.setPointerCapture(e.pointerId);
    const raw = screenPoint(e),
      p = snapped(raw, e.altKey);
    pointerStart = p;
    gestureStart = { x: e.clientX, y: e.clientY };
    dragMoved = false;
    dragError = "";
    if (state.tool === "pan" || space || e.button === 1) {
      panStart = { x: e.clientX, y: e.clientY, view: { ...state.view } };
      return;
    }
    if (state.tool === "split-wall") {
      const w = state.plan.walls.find((w) => state.selected.includes(w.id));
      if (!w || distance(project(raw, w).p, raw) > pxSize() * 24)
        return toast("Click on the selected wall to add its corner.");
      try {
        const next = splitWall(state.plan, w.id, raw);
        state.tool = "select";
        commit(next);
      } catch (error) {
        toast((error as Error).message);
      }
      return;
    }
    if (handleDrawingPress(state, controls, raw, p, e.altKey)) return;
    const target = (e.target as Element).closest(
      "[data-kind]",
    ) as SVGElement | null;
    const kind =
        target?.dataset.kind === "wall-move"
          ? "wall"
          : target?.dataset.kind || "",
      id = target?.dataset.id || "";
    if (
      state.tool === "box-select" ||
      (e.shiftKey && (!target || kind === "room")) ||
      !hitAllowed(kind) ||
      !target
    ) {
      marqueeStart = raw;
      marqueeAdd = e.shiftKey;
      if (!marqueeAdd) state.selected = [];
      render();
      return;
    }
    if ((kind === "wall" || kind === "junction") && wallFixed(state.plan, id)) {
      state.selected = e.shiftKey
        ? state.selected.includes(id)
          ? state.selected.filter((q) => q !== id)
          : [...state.selected, id]
        : state.selected.includes(id)
          ? state.selected
          : [id];
      state.tab = "catalogue";
      render();
      toast(
        "This wall is fixed. Select Unlock wall above the plan to edit it.",
      );
      return;
    }
    if (kind === "resize-fixed") {
      toast(
        "Choose Resize freely in the action bar to make this product resizable.",
      );
      return;
    }
    if (
      [
        "rotate",
        "resize",
        "room-resize",
        "junction",
        "opening-resize",
        "dimension-end",
      ].includes(kind)
    ) {
      dragKind = kind;
      dragId =
        kind === "opening-resize" || kind === "dimension-end"
          ? target!.dataset.end!
          : id;
      dragHandle = (target!.dataset.handle || "se") as Handle;
      if (kind === "junction")
        junctionSource = {
          x: Number(target!.dataset.x),
          y: Number(target!.dataset.y),
        };
      dragStart = clone(state.plan);
      return;
    }
    state.selected = e.shiftKey
      ? state.selected.includes(id)
        ? state.selected.filter((x) => x !== id)
        : [...state.selected, id]
      : state.selected.includes(id)
        ? state.selected
        : [id];
    state.tab = "catalogue";
    if (
      (kind === "room" &&
        roomLocked(state.plan.rooms.find((r) => r.id === id)!)) ||
      (kind === "item" && state.plan.items.find((i) => i.id === id)?.locked) ||
      (kind === "service" &&
        state.plan.services?.find((s) => s.id === id)?.locked)
    ) {
      render();
      return;
    }
    if (
      ["item", "room", "wall", "dimension", "opening", "service"].includes(
        kind,
      ) &&
      state.selected.includes(id)
    ) {
      if (e.altKey && kind === "item") {
        const before = clone(state.plan),
          copy = duplicateSelection(state.plan, state.selected, { x: 0, y: 0 });
        state.plan = copy.plan;
        state.selected = copy.ids;
        dragKind = "duplicate-drag";
        // The drag source already contains the copies; keep the original as the undo transaction.
        duplicateBefore = before;
        dragStart = clone(state.plan);
      } else {
        dragStart = clone(state.plan);
        dragKind = kind;
      }
      dragId = id;
    }
    render();
  });

  canvas.addEventListener("pointermove", (e: PointerEvent) => {
    const raw = screenPoint(e);
    const excluded = junctionSource
      ? [junctionSource]
      : dragStart && ["wall", "room"].includes(dragKind)
        ? dragStart.walls
            .filter((w) => state.selected.includes(w.id))
            .flatMap((w) => [w.a, w.b])
            .concat(
              dragStart.rooms
                .filter((r) => state.selected.includes(r.id))
                .flatMap((r) => r.points),
            )
        : [];
    hover = snapped(raw, e.altKey, excluded);
    if (panStart) {
      const scale = pxSize();
      state.view.x = panStart.view.x - (e.clientX - panStart.x) * scale;
      state.view.y = panStart.view.y - (e.clientY - panStart.y) * scale;
      renderCanvas();
      return;
    }
    if (marqueeStart) {
      if (gestureStart)
        dragMoved =
          Math.hypot(e.clientX - gestureStart.x, e.clientY - gestureStart.y) >
          4;
      renderPreview();
      return;
    }
    if (dragStart && pointerStart) {
      if (
        gestureStart &&
        !dragMoved &&
        Math.hypot(e.clientX - gestureStart.x, e.clientY - gestureStart.y) <= 3
      )
        return;
      dragMoved = true;
      try {
        const next = updateDrag({
          dragStart,
          dragKind,
          dragId,
          dragHandle,
          junctionSource,
          pointerStart,
          selected: state.selected,
          raw,
          hover,
          snap: state.snap,
          grid: state.grid,
          shiftKey: e.shiftKey,
          altKey: e.altKey,
          pixelSize: pxSize(),
        });
        state.plan = next;
        dragError = "";
      } catch (error) {
        dragError = (error as Error).message;
      }
      renderCanvas();
      return;
    }
    renderPreview();
  });

  canvas.addEventListener("pointerup", (e: PointerEvent) => {
    if (panStart) {
      resetGesture();
      return;
    }
    if (marqueeStart) {
      const hits = dragMoved ? pickBox(marqueeStart, screenPoint(e)) : [];
      state.selected = marqueeAdd
        ? [...new Set([...state.selected, ...hits])]
        : hits;
      state.tool = "select";
      resetGesture();
      render();
      return;
    }
    if (state.tool === "room" && state.pending.length && pointerStart) {
      const a = state.pending[0],
        b = snapped(screenPoint(e), e.altKey);
      state.pending = [];
      change((next) => {
        const previousWalls = new Set(next.walls.map((w) => w.id));
        rectangle(next, a, b, `Room ${next.rooms.length + 1}`);
        next.walls
          .filter((w) => !previousWalls.has(w.id))
          .forEach((w) => (w.thickness = state.wallThickness));
        state.selected = state.repeatPlacement
          ? []
          : [next.rooms[next.rooms.length - 1].id];
        if (!state.repeatPlacement) state.tool = "select";
      });
    }
    if (dragStart) {
      const before = duplicateBefore || dragStart;
      if (dragError) {
        state.plan = before;
        toast(dragError);
        render();
      } else if (dragMoved || duplicateBefore) {
        try {
          validatePlan(state.plan);
          commit(state.plan, before);
        } catch (error) {
          state.plan = before;
          toast((error as Error).message);
          render();
        }
      } else renderInspector();
    }
    duplicateBefore = null;
    resetGesture();
    snapTarget = null;
    renderPreview();
  });
  canvas.addEventListener("pointercancel", () => {
    cancel();
    state.pending = [];
    render();
  });
  canvas.addEventListener("dblclick", (e: MouseEvent) => {
    if (state.tool !== "select") return;
    const target = (e.target as Element).closest(
      "[data-kind]",
    ) as SVGElement | null;
    if (target?.dataset.kind === "wall") {
      try {
        const next = splitWall(
          state.plan,
          target.dataset.id!,
          screenPoint(e as unknown as PointerEvent),
        );
        commit(next);
        toast("Corner added. Drag the new endpoint to reshape or connect.");
      } catch (error) {
        toast((error as Error).message);
      }
    } else if (target?.dataset.kind === "room")
      $<HTMLInputElement>('[data-field="roomName"]')?.focus();
  });
  canvas.addEventListener(
    "wheel",
    (e: WheelEvent) => {
      e.preventDefault();
      zoom(e.deltaY > 0 ? 1.1 : 0.9, screenPoint(e));
    },
    { passive: false },
  );
  document.addEventListener("dragstart", (e: DragEvent) => {
    const card = (e.target as Element).closest<HTMLElement>("[data-type]");
    if (card && e.dataTransfer) {
      e.dataTransfer.setData(
        "application/x-forma-object",
        JSON.stringify({
          typeId: card.dataset.type,
          variantId: card.dataset.variant,
        }),
      );
      e.dataTransfer.effectAllowed = "copy";
    }
  });
  canvas.addEventListener("dragover", (e: DragEvent) => {
    if (e.dataTransfer?.types.includes("application/x-forma-object")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      hover = snapped(screenPoint(e));
      renderPreview();
    }
  });
  canvas.addEventListener("drop", (e: DragEvent) => {
    const data = e.dataTransfer?.getData("application/x-forma-object");
    if (!data) return;
    e.preventDefault();
    try {
      const { typeId, variantId } = JSON.parse(data),
        t = state.catalog.find((t) => t.id === typeId);
      if (!t) return;
      const v = t.variants.find((v) => v.id === variantId) || t.variants[0],
        i = makeItem(t, v, snapped(screenPoint(e)));
      change((next) => {
        next.items.push(i);
        if (state.snap && !e.altKey) snapFixture(next, i.id);
        state.selected = [i.id];
        state.activeType = t.id;
        state.activeVariant = v.id;
        state.tool = "select";
        state.tab = "catalogue";
      });
    } catch (error) {
      toast((error as Error).message);
    }
  });

  return {
    cancelToolGesture() {
      cancel();
      snapTarget = null;
    },
    setSpacePan(held: boolean) {
      space = held;
    },
    get dragError() {
      return dragError;
    },
    preview() {
      return { hover, marqueeStart, snapTarget };
    },
  };
}
