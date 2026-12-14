import {assertFixedRooms,roomLocked,wallFixed,setWallLocks} from "./room-locks.ts";
import { decorShapes } from "./decor.ts";
import { catalogue as defaults } from "./catalogue.ts";

import {
  blank,
  starter,
  clone,
  uid,
  rectangle,
  normalizeWalls,
  makeItem,
  distance,
  area,
  netArea,
  project,
  validOpening,
  moveJunction,
  validatePlan,
  validateCatalogue,
  itemLines,
  estimate,
  inside,
  corners,
} from "./model.ts";

import type { Plan, ItemType, Variant, Point, Wall, Item } from "./model.ts";

import {
  scene,
  symbol,
  esc,
  metres,
  bounds,
  vector,
  download,
  csv,
  printPlan,
} from "./render.ts";

import * as storage from "./storage.ts";
import {
  extent,
  handles,
  translateSelection,
  resizeRoom,
  resizeItem,
  splitWall,
  joinWalls,
  deleteSelection,
  duplicateSelection,
  alignItems,
  resizeOpening,
  moveConnectedPoint,
  insertOpening,
  type Handle,
} from "./editing.ts";
import { selectionOverlay } from "./editor-overlays.ts";
import { resolveObjectPlacements, snapFixture } from "./placement.ts";
import { buildRoomLayout, roomLayouts, type RoomLayoutKind } from './room-layouts.ts';
import { serviceKinds, servicePosition, type ServiceKind } from './services.ts';
import { floorPresets } from "./flooring.ts";
import { apartment, type ApartmentSize } from "./apartments.ts";
import { ApartmentChooser } from "./apartment-chooser.tsx";
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import {
  customizeItem,
  planningCopy,
  materialPresets,
  applyMaterial,
  copyLook,
  pasteLook,
  type CopiedLook,
} from "./appearance.ts";

export type EditorState = {
  catalog: ItemType[];
  plan: Plan;
  selected: string[];
  tool: string;
  collection: "Shop" | "Home";
  search: string;
  category: string;
  activeType: string;
  activeVariant: string;
  tab: string;
  grid: number;
  snap: boolean;
  labels: boolean;
  canUndo: boolean;
  canRedo: boolean;
  selectionScope: string;
  repeatPlacement: boolean;
  panelOpen: boolean;
  wallThickness: number;
  objectSection: "transform" | "appearance";
  hasCopiedLook: boolean;
};
export let readState: () => EditorState;
export let editBed3D:(id:string,action:string,value?:string)=>boolean;
let started = false;
export function startEditor(onUpdate: (state: EditorState) => void) {
  if (started) return;
  started = true;
  let catalog = clone(defaults),
    plan = starter("Shop", catalog),
    selected: string[] = [],
    tool = "select",
    collection: "Shop" | "Home" = "Shop",
    search = "",
    category = "All",
    activeType = "shelving",
    activeVariant = "",
    tab = "catalogue";

  let view = { x: -1700, y: -1700, w: 16000, h: 11500 },
    grid = 100,
    snap = true,
    labels = true,
    pending: Point[] = [],
    hover: Point | null = null,
    history: Plan[] = [],
    future: Plan[] = [],
    saveTimer: ReturnType<typeof setTimeout>,
    saveQueue = Promise.resolve(),
    saveRevision=0,
    pointerStart: Point | null = null,
    dragStart: Plan | null = null,
    dragKind = "",
    dragId = "",
    dragMoved = false,
    space = false,
    panStart: { x: number; y: number; view: typeof view } | null = null,
    calibrating = false,
    selectionScope = "all",
    repeatPlacement = false,
    panelOpen = true,
    wallThickness = 150,
    objectSection: "transform" | "appearance" = "transform",
    copiedLook: CopiedLook | null = null,
    dragHandle: Handle = "se",
    junctionSource: Point | null = null,
    marqueeStart: Point | null = null,
    marqueeAdd = false,
    snapTarget: Point | null = null,
    dragError = "",
    gestureStart: { x: number; y: number } | null = null,
    duplicateBefore: Plan | null = null;

  readState = () => ({
    catalog,
    plan,
    selected,
    tool,
    collection,
    search,
    category,
    activeType,
    activeVariant,
    tab,
    grid,
    snap,
    labels,
    canUndo: !!history.length,
    canRedo: !!future.length,
    selectionScope,
    repeatPlacement,
    panelOpen,
    wallThickness,
    objectSection,
    hasCopiedLook: !!copiedLook,
  });
  const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
    document.querySelector<T>(s)!;

  const canvas = $<SVGSVGElement & HTMLElement>("#canvas");

  const dialog = $<HTMLDialogElement>("#dialog");
  let templateRoot: Root | null = null;
  dialog.addEventListener("close", () => {
    templateRoot?.unmount();
    templateRoot = null;
  });

  function toast(s: string) {
    $("#toast").textContent = s;
    $("#toast").classList.add("visible");
    setTimeout(() => $("#toast").classList.remove("visible"), 4500);
  }

  function commit(next: Plan, before = plan) {
    assertFixedRooms(before,next);
    resolveObjectPlacements(next, before);
    validatePlan(next);
    history.push(clone(before));
    if (history.length > 100) history.shift();
    future = [];
    plan = next;
    plan.updatedAt = new Date().toISOString();
    scheduleSave();
    render();
  }

  function change(fn: (p: Plan) => void) {
    const selectionBefore = [...selected],
      toolBefore = tool;
    try {
      const next = clone(plan);
      fn(next);
      validatePlan(next);
      commit(next);
      return true;
    } catch (e) {
      selected = selectionBefore;
      tool = toolBefore;
      toast((e as Error).message);
      render();
      return false;
    }
  }

  editBed3D=(id,action,value)=>change(p=>{
    const i=p.items.find(q=>q.id===id);if(!i||i.shape!=="bed")throw Error("Select a bed first.");
    if(i.locked)throw Error("Unlock the bed in 2D before editing it.");
    if(action==='customize'){planningCopy(i);return;}
    if(i.variant.fixed)throw Error("Create a custom copy first.");
    i.appearance||={};
    if(action==='preset'){const preset=materialPresets.find(q=>q.id===value);if(!preset)throw Error('Choose a finish.');i.variant.color=preset.color;i.appearance.material=preset.material;i.appearance.surfaceFinish=preset.id;i.appearance.accentColor=preset.accentColor;}
    else if(action==='color')i.variant.color=String(value);
    else if(action==='accentColor'||action==='legColor')i.appearance[action]=String(value);
    else if(action==='legMaterial')i.appearance.legMaterial=value as 'wood'|'metal';
    else if(action==='headboard')i.appearance.headboard=value as 'plain'|'channel'|'tufted';
    else if(action==='pillows')i.appearance.detailCount=Number(value);
    else if(action==='saveA'||action==='saveB'){i.bedChoices||={};i.bedChoices[action==='saveA'?'A':'B']={color:i.variant.color,appearance:clone(i.appearance)};}
    else if(action==='applyA'||action==='applyB'){const c=i.bedChoices?.[action==='applyA'?'A':'B'];if(!c)throw Error('Save this option first.');i.variant.color=c.color;i.appearance=clone(c.appearance);}
    else throw Error('Unknown bed setting.');
  });

  function scheduleSave() {
    const revision=++saveRevision;
    clearTimeout(saveTimer);
    $("#save-status").textContent = "Saving…";
    const snapshot = clone(plan);
    saveTimer = setTimeout(() => {
      saveQueue = saveQueue
        .then(() => storage.save(snapshot))
        .then(() => {
          if(revision===saveRevision)$("#save-status").textContent = "Saved on this device";
        })
        .catch(() => {
          if(revision!==saveRevision)return;
          $("#save-status").textContent = "Save failed · export a backup";
          toast(
            "Local storage is unavailable or full. Export your project to keep a copy.",
          );
        });
    }, 350);
  }

  function fit() {
    view = bounds(plan);
    renderCanvas();
  }
  function focusSelection() {
    const points = [
      ...plan.rooms
        .filter((r) => selected.includes(r.id))
        .flatMap((r) => r.points),
      ...plan.walls
        .filter((w) => selected.includes(w.id))
        .flatMap((w) => [w.a, w.b]),
      ...plan.items.filter((i) => selected.includes(i.id)).flatMap(corners),
      ...plan.dimensions
        .filter((d) => selected.includes(d.id))
        .flatMap((d) => [d.a, d.b]),
    ];
    if (!points.length) return;
    const b = extent(points),
      pad = Math.max(600, (b.width + b.height) * 0.12);
    view = {
      x: b.x - pad,
      y: b.y - pad,
      w: Math.max(2000, b.width + pad * 2),
      h: Math.max(2000, b.height + pad * 2),
    };
    renderCanvas();
  }

  function render() {
    const ids = new Set(
      [
        ...plan.items,
        ...plan.walls,
        ...plan.rooms,
        ...plan.openings,
        ...plan.dimensions,
        ...(plan.services || []),
      ].map((v) => v.id),
    );
    selected = selected.filter((id) => ids.has(id));
    onUpdate(readState());
    renderCanvas();
  }
  function renderCatalogue() {
    onUpdate(readState());
  }
  function renderCanvas() {
    canvas.setAttribute("viewBox", `${view.x} ${view.y} ${view.w} ${view.h}`);
    $("#drawing").innerHTML =
      `<rect x="${view.x}" y="${view.y}" width="${view.w}" height="${view.h}" fill="url(#grid)"/>${scene(plan, selected, labels, true, pxSize())}`;
    if (tool === "select")
      $("#drawing").insertAdjacentHTML(
        "beforeend",
        selectionOverlay(plan, selected, pxSize()),
      );
    $("#canvas-help").textContent = calibrating
      ? "Click two points on the image with a known distance"
      : {
          select:
            "Drag to move · Drag past a wall to change rooms · Objects stay separated · Shift-click selects more",
          "box-select":
            "Drag a box around elements · Shift adds to the selection",
          "shape-rect":
            "Click to add a resizable rectangle · Drag its handles to change the size",
          "shape-ellipse":
            "Click to add a resizable circle · Drag its handles to make an ellipse",
          room: "Drag a rectangle to draw a room · Snap to existing corners to share walls",
          wall: "Click to draw connected walls · Snap onto a wall or corner to connect · Enter finishes · Esc cancels the tool",
          door: "Click a wall to place a door",
          window: "Click a wall to place a window",
          measure: "Click two points to add a dimension",
          pan: "Drag to move around the plan",
          column:
            "Click to place a locked 400 × 400 mm column · unlock in Properties to resize",
          place:
            "Click to place clear of walls · Then drag to reposition · Keep placing adds multiple copies",
        }[tool] || "";
    if (tool === "split-wall")
      $("#canvas-help").textContent =
        "Click where you want the new corner on the selected wall. Press Esc to cancel.";
    if (dragError) $("#canvas-help").textContent = dragError;
    $("#zoom-label").textContent = Math.round((16000 / view.w) * 100) + "%";
    const target = (pxSize() * 100) / 1000,
      metres =
        [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50]
          .filter((v) => v <= target)
          .at(-1) || 0.1;
    const rule = document.querySelector<HTMLElement>("#scale-rule");
    if (rule) rule.style.width = `${(metres * 1000) / pxSize()}px`;
    const scaleLabel = document.querySelector("#scale-value");
    if (scaleLabel) scaleLabel.textContent = `${metres} m`;
    canvas.style.cursor =
      [
        "place",
        "room",
        "wall",
        "measure",
        "door",
        "window",
        "box-select",
      ].includes(tool) ||
      tool.startsWith("shape-") ||
      calibrating
        ? "crosshair"
        : tool === "pan"
          ? "grab"
          : "default";
    canvas.dataset.mode = tool;
    renderPreview();
  }

  function objectPreview(shape: string, v: Variant, at: Point) {
    const item = makeItem(
      {
        id: "preview",
        name: "Preview",
        collection,
        category: "Preview",
        shape,
        variants: [],
      },
      v,
      at,
    );
    item.id = "placement-preview";
    try {
      resolveObjectPlacements({ ...plan, items: [...plan.items, item] }, plan);
      return `<g data-placement-preview transform="translate(${item.x} ${item.y}) rotate(${item.rotation})" opacity=".65">${symbol(shape, v.width, v.depth, v.color, v.footprint, {}, "placement-ghost")}</g>`;
    } catch {
      return `<g transform="translate(${at.x} ${at.y})" stroke="#9c392e" stroke-width="${pxSize() * 2}" fill="none"><circle r="${pxSize() * 12}"/><path d="M${-pxSize() * 5} ${-pxSize() * 5}l${pxSize() * 10} ${pxSize() * 10}m0 ${-pxSize() * 10}l${-pxSize() * 10} ${pxSize() * 10}"/></g>`;
    }
  }
  function renderPreview() {
    let s = "";
    if (hover && pending.length) {
      const a = pending[pending.length - 1];
      s =
        tool === "room"
          ? `<rect x="${Math.min(a.x, hover.x)}" y="${Math.min(a.y, hover.y)}" width="${Math.abs(a.x - hover.x)}" height="${Math.abs(a.y - hover.y)}" fill="#b85e3c22" stroke="#b85e3c" stroke-width="18"/>`
          : `<path d="M${a.x} ${a.y}L${hover.x} ${hover.y}" stroke="#b85e3c" stroke-width="22" stroke-dasharray="60 40"/>`;
    }
    if (tool === "place" && hover) {
      const t = catalog.find((t) => t.id === activeType);
      if (t) {
        const v =
          t.variants.find((v) => v.id === activeVariant) || t.variants[0];
        s += objectPreview(t.shape, v, hover);
      }
    }
    if ((tool.startsWith("shape-") || tool === "column") && hover)
      s += objectPreview(
        tool === "column" ? "rect" : tool.slice(6),
        {
          id: "preview",
          name: "Preview",
          width: tool === "column" ? 400 : 1000,
          depth:
            tool === "column" ? 400 : tool === "shape-ellipse" ? 1000 : 600,
          color: "#b8c8b5",
          fixed: false,
        },
        hover,
      );
    if (marqueeStart && hover) {
      const b = extent([marqueeStart, hover]);
      s += `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" fill="#254f4618" stroke="#254f46" stroke-width="${pxSize() * 1.5}" stroke-dasharray="${pxSize() * 5} ${pxSize() * 3}"/>`;
    }
    if (snapTarget)
      s += `<g stroke="#254f46" stroke-width="${pxSize() * 2}" fill="white"><circle cx="${snapTarget.x}" cy="${snapTarget.y}" r="${pxSize() * 7}"/><path d="M${snapTarget.x - pxSize() * 12} ${snapTarget.y}h${pxSize() * 24}M${snapTarget.x} ${snapTarget.y - pxSize() * 12}v${pxSize() * 24}"/></g>`;
    $("#preview").innerHTML = s;
  }

  function field(
    label: string,
    key: string,
    value: unknown,
    type = "number",
    extra = "",
  ) {
    return `<label class="field">${label}<input data-field="${key}" type="${type}" value="${esc(value)}" ${type === "number" ? 'step="any"' : ""} ${extra}></label>`;
  }

  function renderInspector() {
    onUpdate(readState());
  }
  function setTool(t: string) {
    if (dragStart) plan = duplicateBefore || dragStart;
    duplicateBefore = null;
    resetGesture();
    snapTarget = null;
    tool = t;
    pending = [];
    selected = [];
    calibrating = false;
    if (t !== "place") tab = "catalogue";
    render();
  }

  function screenPoint(e: MouseEvent): Point {
    const pt = new DOMPoint(e.clientX, e.clientY);
    const m = canvas.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }

  function snapped(p: Point, bypass = false, excluded: Point[] = []) {
    snapTarget = null;
    if (!snap || bypass) return p;
    const threshold = pxSize() * 12;
    const snappingPlan = dragStart || plan;
    const candidates = snappingPlan.walls
      .flatMap((w) => [w.a, w.b])
      .filter((q) => !excluded.some((a) => distance(a, q) < 1));
    const endpoint = candidates
      .map((q) => ({ q, d: distance(p, q) }))
      .sort((a, b) => a.d - b.d)[0];
    if (endpoint && endpoint.d < threshold) {
      snapTarget = { ...endpoint.q };
      return { ...endpoint.q };
    }
    if (["wall", "room", "select"].includes(tool)) {
      const nearest = snappingPlan.walls
        .filter(
          (w) =>
            !excluded.some((q) => distance(w.a, q) < 1) &&
            !excluded.some((q) => distance(w.b, q) < 1),
        )
        .map((w) => project(p, w))
        .sort((a, b) => distance(p, a.p) - distance(p, b.p))[0];
      if (nearest && distance(p, nearest.p) < threshold) {
        snapTarget = nearest.p;
        return { ...nearest.p };
      }
    }
    return {
      x: Math.round(p.x / grid) * grid,
      y: Math.round(p.y / grid) * grid,
    };
  }

  function zoom(f: number, anchor?: Point) {
    const centre = anchor || { x: view.x + view.w / 2, y: view.y + view.h / 2 };
    const oldW = view.w,
      oldH = view.h;
    view.w = Math.max(2000, Math.min(100000, view.w * f));
    view.h = oldH * (view.w / oldW);
    view.x = centre.x - ((centre.x - view.x) * view.w) / oldW;
    view.y = centre.y - ((centre.y - view.y) * view.h) / oldH;
    renderCanvas();
  }
  function pxSize() {
    const m = canvas.getScreenCTM();
    return m ? 1 / Math.hypot(m.a, m.b) : view.w / (canvas.clientWidth || 800);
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
  function setSelection(ids: string[]) {
    selected = ids;
    tab = "catalogue";
    tool = "select";
    render();
  }
  function applyEdit(next: Plan) {
    try {
      validatePlan(next);
      commit(next);
    } catch (e) {
      toast((e as Error).message);
    }
  }
  function hitAllowed(kind: string) {
    return (
      selectionScope === "all" ||
      (selectionScope === "furniture" &&
        ["item", "rotate", "resize", "resize-fixed"].includes(kind)) ||
      (selectionScope === "structure" &&
        [
          "room",
          "wall",
          "opening",
          "junction",
          "room-resize",
          "opening-resize",
        ].includes(kind))
    );
  }
  function pickBox(a: Point, b: Point) {
    const box = extent([a, b]),
      contains = (q: Point) =>
        q.x >= box.x &&
        q.x <= box.x + box.width &&
        q.y >= box.y &&
        q.y <= box.y + box.height;
    return [
      ...(selectionScope !== "structure"
        ? plan.items.filter((i) => corners(i).every(contains)).map((i) => i.id)
        : []),
      ...(selectionScope !== "furniture"
        ? plan.walls
            .filter((w) => contains(w.a) && contains(w.b))
            .map((w) => w.id)
        : []),
      ...(selectionScope === "all"
        ? plan.dimensions
            .filter((d) => contains(d.a) && contains(d.b))
            .map((d) => d.id)
        : []),
    ];
  }
  function finishPlacement(id: string) {
    if (!repeatPlacement) {
      tool = "select";
      selected = [id];
      tab = "catalogue";
    }
    pending = [];
  }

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
    if (tool === "pan" || space || e.button === 1) {
      panStart = { x: e.clientX, y: e.clientY, view: { ...view } };
      return;
    }
    if (tool === "split-wall") {
      const w = plan.walls.find((w) => selected.includes(w.id));
      if (!w || distance(project(raw, w).p, raw) > pxSize() * 24)
        return toast("Click on the selected wall to add its corner.");
      try {
        const next = splitWall(plan, w.id, raw);
        tool = "select";
        commit(next);
      } catch (error) {
        toast((error as Error).message);
      }
      return;
    }
    if (calibrating) {
      pending.push(raw);
      if (pending.length === 2) {
        const len = distance(pending[0], pending[1]);
        pending = [];
        calibrating = false;
        if (len < 10) return toast("Choose two distinct points.");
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
      return;
    }
    if (tool === "room") {
      pending = [p];
      return;
    }
    if (tool === "wall") {
      if (pending.length >= 3 && equalNear(p, pending[0])) {
        if (
          change((next) => {
            next.rooms.push({
              id: uid(),
              name: `Room ${next.rooms.length + 1}`,
              points: clone(pending),
            });
            addWall(next, pending[pending.length - 1], pending[0]);
          })
        ) {
          pending = [];
          if (!repeatPlacement) tool = "select";
          render();
        }
        return;
      }
      if (
        pending.length &&
        !change((next) => addWall(next, pending[pending.length - 1], p))
      )
        return;
      pending.push(p);
      renderCanvas();
      return;
    }
    if (tool === "measure") {
      pending.push(p);
      if (pending.length === 2) {
        const id = uid();
        change((next) => {
          next.dimensions.push({ id, a: pending[0], b: pending[1] });
          finishPlacement(id);
        });
        pending = [];
      }
      return;
    }
    if (tool === "door" || tool === "window") {
      const nearest = plan.walls
        .map((w) => ({ w, ...project(raw, w) }))
        .sort((a, b) => distance(a.p, raw) - distance(b.p, raw))[0];
      if (!nearest || distance(nearest.p, raw) > pxSize() * 24)
        return toast("Click a wall to attach this opening.");
      const o = {
        id: uid(),
        wallId: nearest.w.id,
        t: nearest.t,
        width: tool === "door" ? 900 : 1200,
        kind: tool as "door" | "window",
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
      return;
    }
    if (tool === "column") {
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
      return;
    }
    if (tool === "place") {
      const t = catalog.find((t) => t.id === activeType);
      if (t) {
        const i = makeItem(
          t,
          t.variants.find((v) => v.id === activeVariant) || t.variants[0],
          p,
        );
        change((next) => {
          next.items.push(i);
          if(snap&&!e.altKey)snapFixture(next,i.id);
          finishPlacement(i.id);
        });
      }
      return;
    }
    if(tool.startsWith('service-')){
      const kind=tool.slice(8) as ServiceKind, nearest=plan.walls.map(w=>({w,...project(p,w)})).sort((a,b)=>distance(a.p,p)-distance(b.p,p))[0];
      const q={id:uid(),kind,x:p.x,y:p.y,note:'',locked:false,visible:true,...(nearest&&distance(nearest.p,p)<Math.min(400,pxSize()*20)?{wallId:nearest.w.id,t:nearest.t}: {})};
      change(next=>{(next.services ||= []).push(q);tool='select';selected=[q.id];tab='catalogue';pending=[];});return;
    }
    if (tool.startsWith("shape-")) {
      const shape = tool.slice(6),
        i = makeItem(
          {
            id: "planning-" + shape,
            name: shape === "rect" ? "Planning rectangle" : "Planning ellipse",
            collection,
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
      return;
    }
    const target = (e.target as Element).closest(
      "[data-kind]",
    ) as SVGElement | null;
    const kind =
        target?.dataset.kind === "wall-move"
          ? "wall"
          : target?.dataset.kind || "",
      id = target?.dataset.id || "";
    if (
      tool === "box-select" ||
      (e.shiftKey && (!target || kind === "room")) ||
      !hitAllowed(kind) ||
      !target
    ) {
      marqueeStart = raw;
      marqueeAdd = e.shiftKey;
      if (!marqueeAdd) selected = [];
      render();
      return;
    }
    if ((kind === 'wall' || kind === 'junction') && wallFixed(plan,id)) {
      selected=e.shiftKey?(selected.includes(id)?selected.filter(q=>q!==id):[...selected,id]):selected.includes(id)?selected:[id];tab='catalogue';render();toast('This wall is fixed. Select Unlock wall above the plan to edit it.');return;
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
      dragStart = clone(plan);
      return;
    }
    selected = e.shiftKey
      ? selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id]
      : selected.includes(id)
        ? selected
        : [id];
    tab = "catalogue";
    if ((kind === "room" && roomLocked(plan.rooms.find(r=>r.id===id)!)) || (kind === "item" && plan.items.find((i) => i.id === id)?.locked) || (kind==='service' && plan.services?.find(s=>s.id===id)?.locked)) {
      render();
      return;
    }
    if (
      ["item", "room", "wall", "dimension", "opening", "service"].includes(kind) &&
      selected.includes(id)
    ) {
      if (e.altKey && kind === "item") {
        const before = clone(plan),
          copy = duplicateSelection(plan, selected, { x: 0, y: 0 });
        plan = copy.plan;
        selected = copy.ids;
        dragStart = before;
        dragKind = "duplicate-drag";
        // The drag source already contains the copies; keep the original as the undo transaction.
        duplicateBefore = before;
        dragStart = clone(plan);
      } else {
        dragStart = clone(plan);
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
            .filter((w) => selected.includes(w.id))
            .flatMap((w) => [w.a, w.b])
            .concat(
              dragStart.rooms
                .filter((r) => selected.includes(r.id))
                .flatMap((r) => r.points),
            )
        : [];
    hover = snapped(raw, e.altKey, excluded);
    if (panStart) {
      const scale = pxSize();
      view.x = panStart.view.x - (e.clientX - panStart.x) * scale;
      view.y = panStart.view.y - (e.clientY - panStart.y) * scale;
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
      let next: Plan;
      try {
        const id = selected[0];
        if (dragKind === "rotate") {
          next = clone(dragStart);
          const i = next.items.find((i) => i.id === dragId)!;
          const angle =
            (Math.atan2(raw.y - i.y, raw.x - i.x) * 180) / Math.PI + 90;
          i.rotation =
            (snap || e.shiftKey) && !e.altKey
              ? Math.round(angle / 15) * 15
              : angle;
        } else if (dragKind === "resize")
          next = resizeItem(
            dragStart,
            dragId,
            dragHandle,
            raw,
            e.shiftKey,
            false,
            snap && !e.altKey ? grid : 0,
          );
        else if (dragKind === "room-resize") {
          const room = dragStart.rooms.find((r) => r.id === dragId)!,
            b = extent(room.points),
            [sx, sy] = handles[dragHandle];
          const x = sx === -1 ? Math.min(hover.x, b.x + b.width - 500) : b.x,
            y = sy === -1 ? Math.min(hover.y, b.y + b.height - 500) : b.y;
          const width =
              sx === -1
                ? b.x + b.width - x
                : sx === 1
                  ? Math.max(500, hover.x - b.x)
                  : b.width,
            height =
              sy === -1
                ? b.y + b.height - y
                : sy === 1
                  ? Math.max(500, hover.y - b.y)
                  : b.height;
          next = resizeRoom(dragStart, dragId, { x, y, width, height });
        } else if (dragKind === "junction")
          next = moveConnectedPoint(dragStart, junctionSource!, hover);
        else if (dragKind === "opening-resize")
          next = resizeOpening(dragStart, id, Number(dragId), raw);
        else if (dragKind === "dimension-end") {
          next = clone(dragStart);
          const d = next.dimensions.find((d) => d.id === id)!;
          if (dragId === "0") d.a = { ...hover };
          else d.b = { ...hover };
        } else if(dragKind==='service'){
          next=clone(dragStart);const s=next.services!.find(q=>q.id===dragId)!;
          const nearest=next.walls.map(w=>({w,...project(raw,w)})).sort((a,b)=>distance(a.p,raw)-distance(b.p,raw))[0];
          s.x=raw.x;s.y=raw.y;
          if(nearest&&distance(nearest.p,raw)<Math.min(400,pxSize()*20)){s.wallId=nearest.w.id;s.t=nearest.t;}else{delete s.wallId;delete s.t;}
        } else if (dragKind === "opening") {
          next = clone(dragStart);
          const o = next.openings.find((o) => o.id === dragId)!;
          const candidates = next.walls
            .map((w) => ({ w, ...project(raw, w) }))
            .sort((a, b) => distance(raw, a.p) - distance(raw, b.p));
          const nearest = candidates.find((q) =>
            validOpening(next, { ...o, wallId: q.w.id, t: q.t }),
          );
          if (!nearest || distance(nearest.p, raw) > pxSize() * 60)
            throw Error("Move the opening onto a wall with enough space.");
          o.wallId = nearest.w.id;
          o.t = nearest.t;
        } else {
          let delta = {
            x: hover.x - pointerStart.x,
            y: hover.y - pointerStart.y,
          };
          if (e.shiftKey) {
            if (Math.abs(delta.x) >= Math.abs(delta.y)) delta.y = 0;
            else delta.x = 0;
          }
          next = translateSelection(dragStart, selected, delta);
        }
        if(dragKind==='item' && selected.length===1 && snap&&!e.altKey)snapFixture(next,dragId);
        assertFixedRooms(dragStart,next);
        resolveObjectPlacements(next, dragStart);
        validatePlan(next);
        plan = next;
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
      selected = marqueeAdd ? [...new Set([...selected, ...hits])] : hits;
      tool = "select";
      resetGesture();
      render();
      return;
    }
    if (tool === "room" && pending.length && pointerStart) {
      const a = pending[0],
        b = snapped(screenPoint(e), e.altKey),
        id = uid();
      pending = [];
      change((next) => {
        const previousWalls = new Set(next.walls.map((w) => w.id));
        rectangle(next, a, b, `Room ${next.rooms.length + 1}`);
        next.walls
          .filter((w) => !previousWalls.has(w.id))
          .forEach((w) => (w.thickness = wallThickness));
        selected = repeatPlacement
          ? []
          : [next.rooms[next.rooms.length - 1].id];
        if (!repeatPlacement) tool = "select";
      });
    }
    if (dragStart) {
      const before = duplicateBefore || dragStart;
      if (dragError) {
        plan = before;
        toast(dragError);
        render();
      } else if (dragMoved || duplicateBefore) {
        try {
          validatePlan(plan);
          commit(plan, before);
        } catch (error) {
          plan = before;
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
    if (dragStart) plan = duplicateBefore || dragStart;
    duplicateBefore = null;
    pending = [];
    resetGesture();
    render();
  });
  canvas.addEventListener("dblclick", (e: MouseEvent) => {
    if (tool !== "select") return;
    const target = (e.target as Element).closest(
      "[data-kind]",
    ) as SVGElement | null;
    if (target?.dataset.kind === "wall") {
      try {
        const next = splitWall(
          plan,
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
        t = catalog.find((t) => t.id === typeId);
      if (!t) return;
      const v = t.variants.find((v) => v.id === variantId) || t.variants[0],
        i = makeItem(t, v, snapped(screenPoint(e)));
      change((next) => {
        next.items.push(i);
        if(snap&&!e.altKey)snapFixture(next,i.id);
        selected = [i.id];
        activeType = t.id;
        activeVariant = v.id;
        tool = "select";
        tab = "catalogue";
      });
    } catch (error) {
      toast((error as Error).message);
    }
  });

  function equalNear(a: Point, b: Point) {
    return distance(a, b) < Math.max(1, pxSize() * 10);
  }
  function addWall(p: Plan, a: Point, b: Point) {
    if (distance(a, b) < 100)
      throw Error("A wall must be at least 100 mm long.");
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
        thickness: wallThickness,
        height: 2700,
      });
    normalizeWalls(p);
  }
  function openDialog(html: string, init?: () => void) {
    templateRoot?.unmount();
    templateRoot = null;
    dialog.classList.remove("template-dialog");
    $("#dialog-content").innerHTML =
      `<button class="dialog-close" data-action="close-dialog" aria-label="Close dialog">×</button>${html}`;
    $("#dialog-content h2").id = "dialog-title";
    dialog.showModal();
    init?.();
  }

  function chooseFile(accept: string, callback: (f: File) => Promise<void>) {
    const input = $<HTMLInputElement>("#file-input");
    input.accept = accept;
    input.value = "";
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) return;
      const limit = accept.startsWith("image/") ? 6e6 : 16e6;
      if (f.size > limit)
        return toast(`Choose a file smaller than ${limit / 1e6} MB.`);
      try {
        await callback(f);
      } catch (e) {
        toast((e as Error).message);
      }
    };
    input.click();
  }

  async function flushSave() {
    clearTimeout(saveTimer);
    await saveQueue;
    await storage.save(clone(plan));
  }

  async function library() {
    const renderProjects = async () => {
      const plans = await storage.list();
      openDialog(
        `<h2>Your projects</h2><p class="muted">Saved on this browser and device. Export JSON backups to move projects elsewhere.</p><div class="project-list">${plans
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .map((p) => `<div class="project-entry"><button class="project-open" data-open="${esc(p.id)}"><svg viewBox="${Object.values(bounds(p)).join(" ")}" aria-hidden="true">${scene(p, [], false)}</svg><span><strong>${esc(p.name)}</strong><small>${p.preset} &middot; ${p.items.length} objects &middot; ${new Date(p.updatedAt).toLocaleString()}</small></span></button><button class="project-delete" data-delete-project="${esc(p.id)}" aria-label="Delete ${esc(p.name)}" title="Delete project"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg></button></div>`)
          .join("") || "<p>No saved projects yet.</p>"}</div><button data-action="duplicate-project">Duplicate current project</button>`,
        () => {
          document.querySelectorAll<HTMLElement>("[data-open]").forEach((b) => b.onclick = () => {
            const project = plans.find((p) => p.id === b.dataset.open);
            if (project) { load(project); dialog.close(); }
          });
          document.querySelectorAll<HTMLButtonElement>("[data-delete-project]").forEach((b) => b.onclick = async () => {
            const project = plans.find((p) => p.id === b.dataset.deleteProject);
            if (!project || !window.confirm(`Delete "${project.name}" from this device? This cannot be undone.`)) return;
            try { await storage.remove(project.id); await renderProjects(); }
            catch { toast("Could not delete this project. It is still saved."); }
          });
        },
      );
    };
    try { await flushSave(); await renderProjects(); }
    catch { toast("Project storage is unavailable. Export your current plan as JSON."); }
  }

  function load(p: Plan) {
    clearTimeout(saveTimer);
    plan = validatePlan(clone(p));
    plan.updatedAt = new Date().toISOString();
    selected = [];
    tab = "catalogue";
    panelOpen = true;
    history = [];
    future = [];
    collection = plan.preset;
    activeType = catalog.find((t) => t.collection === collection)?.id || "";
    activeVariant = "";
    tool = "select";
    pending = [];
    fit();
    scheduleSave();
    render();
  }

  function customForm(addVariant = false) {
    const type = catalog.find((t) => t.id === activeType);
    openDialog(
      `<h2>${addVariant ? "Add product variant" : "Create an object type"}</h2><p class="muted">Add real dimensions. Leave price and SKU empty for generic planning objects.</p><form id="custom-form">${!addVariant ? `${field("Object name", "name", "", "text", 'required maxlength="100"')}<div class="field-grid"><label class="field">Collection<select name="collection"><option>Shop</option><option ${collection === "Home" ? "selected" : ""}>Home</option></select></label><label class="field">Top-view symbol<select name="shape">${["rect", "ellipse", "polygon", "shelf", "sofa", "bed", "table", "chair", "cabinet", "rack", "counter", "fridge", "bin", "bath", ...decorShapes].map((s) => `<option>${s}</option>`).join("")}</select></label></div>` : `<p>For ${esc(type?.name)}</p>`}${field("Variant name", "variantName", "", "text", 'required maxlength="100"')}${field("Polygon points · optional x,y pairs from 0 to 1", "footprint", "", "text", 'placeholder="0,0 1,0 1,0.5 0.5,1 0,1"')}<div class="field-grid">${field("Width · mm", "width", 1000, "number", 'min="10" max="100000" required')}${field("Depth · mm", "depth", 600, "number", 'min="10" max="100000" required')}${field("Finish", "color", "#b8c8b5", "color")}${field("SKU · optional", "sku", "", "text", 'maxlength="100"')}${field("Price · optional", "price", "", "number", 'min="0"')}${field("Currency", "currency", "EUR", "text", 'pattern="[A-Z]{3}" maxlength="3"')}</div><label class="check"><input type="checkbox" name="fixed" checked> Fixed product dimensions</label><button class="primary wide">${addVariant ? "Save variant" : "Create object"}</button></form>`,
      () => {
        $("#custom-form").onsubmit = async (e) => {
          e.preventDefault();
          const val = (s: string) =>
            $<HTMLInputElement>(`[data-field="${s}"]`).value;
          const v: Variant = {
            id: uid(),
            name: val("variantName"),
            width: Number(val("width")),
            depth: Number(val("depth")),
            color: val("color"),
            fixed: $<HTMLInputElement>('[name="fixed"]').checked,
            ...(val("footprint")
              ? {
                  footprint: val("footprint")
                    .trim()
                    .split(/\s+/)
                    .map((p) => {
                      const [x, y] = p.split(",").map(Number);
                      return { x, y };
                    }),
                }
              : {}),
            ...(val("sku") ? { sku: val("sku") } : {}),
            ...(val("price")
              ? { price: Number(val("price")), currency: val("currency") }
              : {}),
          };
          const next = clone(catalog);
          if (addVariant)
            next.find((t) => t.id === activeType)!.variants.push(v);
          else {
            const t: ItemType = {
              id: uid(),
              name: val("name"),
              collection: $<HTMLSelectElement>('[name="collection"]').value as
                "Shop" | "Home",
              category: "Custom",
              shape: $<HTMLSelectElement>('[name="shape"]').value,
              variants: [v],
            };
            next.push(t);
            activeType = t.id;
            collection = t.collection;
          }
          try {
            validateCatalogue(next);
            await storage.saveCatalogue(next);
            catalog = next;
            activeVariant = v.id;
            selected = [];
            dialog.close();
            render();
            toast("Catalogue saved on this device.");
          } catch (e) {
            toast("Could not save catalogue: " + (e as Error).message);
          }
        };
      },
    );
  }

  async function action(a: string) {
    try {
      switch (a) {
        case "close-dialog":
          dialog.close();
          break;
        case "place":
          setTool("place");
          break;
        case "custom":
          customForm();
          break;
        case "add-variant":
          customForm(true);
          break;
        case "library":
          await library();
          break;
        case "new":
          openDialog(
            '<div id="new-plan-choices"><h2>Start a plan</h2></div>',
            () => {
              dialog.classList.add("template-dialog");
              templateRoot = createRoot($("#new-plan-choices"));
              flushSync(() =>
                templateRoot!.render(createElement(ApartmentChooser)),
              );
              document
                .querySelectorAll<HTMLElement>("[data-apartment]")
                .forEach((b) => {
                  b.onclick = async () => {
                    try {
                      b.setAttribute("disabled", "");
                      const next = apartment(
                        Number(b.dataset.apartment) as ApartmentSize,
                      );
                      await storage.save(plan);
                      load(next);
                      dialog.close();
                    } catch (error) {
                      b.removeAttribute("disabled");
                      toast((error as Error).message);
                    }
                  };
                });
              document.querySelectorAll<HTMLElement>("[data-new]").forEach(
                (b) =>
                  (b.onclick = async () => {
                    await storage.save(plan);
                    const [preset, kind] = b.dataset.new!.split("-");
                    load(
                      kind === "blank"
                        ? blank(preset as "Shop" | "Home")
                        : starter(preset as "Shop" | "Home", [
                            ...catalog,
                            ...defaults.filter(
                              (d) => !catalog.some((t) => t.id === d.id),
                            ),
                          ]),
                    );
                    dialog.close();
                  }),
              );
            },
          );
          break;

        case 'room-layout': {
          const room=plan.rooms.find(r=>selected.includes(r.id));if(!room)break;
          let candidate: ReturnType<typeof buildRoomLayout>|null=null;
          openDialog(`<h2>Kitchen &amp; bathroom layouts</h2><p class="muted">Choose a starting layout for ${esc(room.name)}. The preview checks space around existing objects and doors.</p><div class="button-stack">${roomLayouts.map(r=>`<button data-layout="${r.id}"><strong>${esc(r.name)}</strong> · ${esc(r.description)}</button>`).join('')}</div><div id="layout-preview" aria-live="polite"><p class="muted">Choose a layout to preview it.</p></div><button class="primary wide" id="apply-layout" disabled>Add layout</button>`,()=>{
            const apply=$<HTMLButtonElement>('#apply-layout');
            document.querySelectorAll<HTMLElement>('[data-layout]').forEach(button=>button.onclick=()=>{
              try {
                candidate=buildRoomLayout(plan,room.id,button.dataset.layout as RoomLayoutKind,catalog);
                const b=extent(room.points),margin=500;
                $('#layout-preview').innerHTML=`<svg role="img" aria-label="Layout preview" viewBox="${b.x-margin} ${b.y-margin} ${b.width+2*margin} ${b.height+2*margin}" style="width:100%;height:230px;background:#f4f2ed">${scene(candidate.plan,[],false)}</svg>`;
                apply.disabled=false;
              }catch(e){candidate=null;apply.disabled=true;$('#layout-preview').textContent=(e as Error).message;}
            });
            apply.onclick=()=>{if(!candidate)return;try{commit(candidate.plan);selected=candidate.insertedIds;dialog.close();render();}catch(e){toast((e as Error).message);}};
          });break;
        }
        case 'service-menu':
          openDialog(`<h2>Add utility point</h2><p class="muted">Choose a point, then click the plan. Click near a wall to attach it.</p><div class="button-stack">${serviceKinds.map(k=>`<button data-service-kind="${k.id}">${esc(k.name)}</button>`).join('')}</div>`,()=>{
            document.querySelectorAll<HTMLElement>('[data-service-kind]').forEach(b=>b.onclick=()=>{dialog.close();setTool('service-'+b.dataset.serviceKind);toast('Click the plan to place the utility point.');});
          });break;

        case "duplicate-project": {
          await storage.save(plan);
          const p = clone(plan);
          p.id = uid();
          p.name += " — copy";
          load(p);
          dialog.close();
          toast("Created an independent project copy.");
          break;
        }

        case "undo":
          if (history.length) {
            future.push(clone(plan));
            plan = history.pop()!;
            selected = [];
            scheduleSave();
            render();
          }
          break;
        case "redo":
          if (future.length) {
            history.push(clone(plan));
            plan = future.pop()!;
            scheduleSave();
            render();
          }
          break;

        case "fit":
          fit();
          break;
        case "zoom-in":
          zoom(0.8);
          break;
        case "zoom-out":
          zoom(1.25);
          break;

        case "rotate":
          change((p) =>
            p.items
              .filter((i) => selected.includes(i.id) && !i.locked)
              .forEach((i) => (i.rotation = (i.rotation + 90) % 360)),
          );
          break;

        case "customize-object": {
          const id = selected[0];
          if (id) {
            const next = customizeItem(plan, id);
            objectSection = "appearance";
            commit(next);
          }
          break;
        }
        case "remove-floor":
          change((p) => {
            const room = p.rooms.find((r) => selected.includes(r.id));
            if (room) delete room.floor;
          });
          break;
        case "reset-appearance":
          change((p) => {
            const item = p.items.find((i) => selected.includes(i.id));
            if (item && !item.locked) {
              const fixture = item.appearance?.fixture;
              if (fixture) item.appearance = {fixture}; else delete item.appearance;
              delete item.label;
            }
          });
          break;
        case "copy-look": {
          const item = plan.items.find((i) => selected.includes(i.id));
          if (item) {
            copiedLook = copyLook(item);
            renderInspector();
            toast("Appearance copied. Select another object to apply it.");
          }
          break;
        }
        case "paste-look":
          if (copiedLook && selected.length) {
            objectSection = "appearance";
            commit(pasteLook(plan, selected, copiedLook));
          }
          break;
        case "convert":
          change((p) => {
            const i = p.items.find((i) => selected.includes(i.id));
            if (i && !i.locked) {
              i.variant = {
                ...i.variant,
                id: uid(),
                name: i.variant.name + " · custom",
                fixed: false,
              };
              delete i.variant.sku;
              delete i.variant.price;
              delete i.variant.currency;
            }
          });
          break;

        case "duplicate": {
          if (!selected.length) break;
          const result = duplicateSelection(plan, selected);
          selected = result.ids;
          commit(result.plan);
          if (selected.some((id) => plan.rooms.some((r) => r.id === id))) fit();
          break;
        }
        case "delete":
        case "delete-label": {
          if (!selected.length) break;
          if (
            selected.every((id) => plan.items.find((i) => i.id === id)?.locked)
          ) {
            toast("Unlock the selected objects before deleting them.");
            break;
          }
          const next = deleteSelection(plan, selected, a === "delete-label");
          selected = [];
          commit(next);
          break;
        }
        case "select-all":
          setSelection([
            ...plan.items
              .filter(() => selectionScope !== "structure")
              .map((i) => i.id),
            ...plan.walls
              .filter(() => selectionScope !== "furniture")
              .map((w) => w.id),
            ...plan.dimensions
              .filter(() => selectionScope === "all")
              .map((d) => d.id),
          ]);
          break;
        case "clear-selection":
          selected = [];
          render();
          break;
        case "toggle-wall-lock":
          change(p=>{const walls=p.walls.filter(w=>selected.includes(w.id));const locked=walls.every(w=>wallFixed(p,w.id));setWallLocks(p,walls.map(w=>w.id),!locked);});break;
        case "save-bed-a": case "save-bed-b": case "apply-bed-a": case "apply-bed-b": {
          const command=({'save-bed-a':'saveA','save-bed-b':'saveB','apply-bed-a':'applyA','apply-bed-b':'applyB'} as Record<string,string>)[a];
          if(selected[0])editBed3D(selected[0],command);break;
        }
        case "toggle-room-lock":
          change(p=>{const room=p.rooms.find(r=>selected.includes(r.id));if(room)room.locked=!roomLocked(room);});break;
        case "lock-selected":
          change((p) => {
            const items = p.items.filter((i) => selected.includes(i.id)),rooms=p.rooms.filter(r=>selected.includes(r.id));
            const locked=items.every(i=>i.locked)&&rooms.every(roomLocked);
            items.forEach(i=>i.locked=!locked);rooms.forEach(r=>r.locked=!locked);
          });
          break;
        case "connect":
          applyEdit(joinWalls(plan, selected));
          break;
        case "draw-room":
          setTool("room");
          break;
        case "open-library":
          tool = "select";
          pending = [];
          selected = [];
          tab = "library";
          panelOpen = true;
          render();
          $("#search").focus();
          break;
        case "toggle-panel":
          panelOpen = !panelOpen;
          render();
          break;
        case "focus-selection":
          focusSelection();
          break;
        case "wall-corner":
          tool = "split-wall";
          render();
          break;
        case "wall-door":
        case "wall-window": {
          const w = plan.walls.find((w) => selected.includes(w.id));
          if (w) {
            const next = insertOpening(
              plan,
              w.id,
              a === "wall-door" ? "door" : "window",
            );
            selected = [next.openings.at(-1)!.id];
            tool = "select";
            tab = "catalogue";
            commit(next);
          }
          break;
        }
        case "help":
          openDialog(
            `<h2>Planner shortcuts</h2><p class="muted">Click a tool to draw. Select elements to drag, resize, or enter exact dimensions in Properties.</p><dl class="shortcut-list"><dt>V / S</dt><dd>Select / box select</dd><dt>W / B</dt><dd>Connected walls / rectangular room</dd><dt>D / N</dt><dd>Door / window</dd><dt>C</dt><dd>Open the catalogue</dd><dt>M / H</dt><dd>Measure / pan</dd><dt>Space + drag</dt><dd>Pan temporarily</dd><dt>Shift + drag</dt><dd>Constrain movement or preserve resize proportions</dd><dt>Alt + drag</dt><dd>Duplicate furniture; ignore snapping</dd><dt>Ctrl/Cmd + Z</dt><dd>Undo</dd><dt>Delete / Escape</dt><dd>Remove / cancel current edit</dd></dl>`,
          );
          break;
        case "split": {
          const w = plan.walls.find((w) => selected.includes(w.id));
          if (w)
            applyEdit(
              splitWall(plan, w.id, {
                x: (w.a.x + w.b.x) / 2,
                y: (w.a.y + w.b.y) / 2,
              }),
            );
          break;
        }
        case "align-left":
        case "align-right":
        case "align-top":
        case "align-bottom":
        case "align-centre-x":
        case "align-centre-y":
          applyEdit(alignItems(plan, selected, a.slice(6)));
          break;
        case "add-rectangle":
          setTool("shape-rect");
          break;
        case "add-circle":
          setTool("shape-ellipse");
          break;

        case "hinge":
          change((p) => {
            const o = p.openings.find((o) => selected.includes(o.id));
            if (o) o.hinge = o.hinge === "right" ? "left" : "right";
          });
          break;
        case "flip":
          change((p) => {
            const o = p.openings.find((o) => selected.includes(o.id));
            if (o) o.flip = !o.flip;
          });
          break;

        case "csv":
          download(
            plan.name + "-items.csv",
            "\uFEFF" + csv(plan),
            "text/csv;charset=utf-8",
          );
          break;

        case "export":
          openDialog(
            `<h2>Export ${esc(plan.name)}</h2><p class="muted">Keep an editable backup or share a dimensioned layout and item list.</p><div class="button-stack"><button data-action="json">Editable project · JSON</button><button data-action="png">Plan image · PNG</button><button data-action="print">Plan & item list · print / PDF</button><button data-action="csv">Item list · CSV</button></div><p class="muted">Print uses scale to fit; dimensions remain labelled. Project JSON includes your reference image and object snapshots.</p>`,
          );
          break;

        case "json":
          download(plan.name + ".forma.json", JSON.stringify(plan, null, 2));
          break;

        case "print":
          printPlan(plan);
          break;

        case "png": {
          const image = new Image();
          const url = URL.createObjectURL(
            new Blob([vector(plan)], { type: "image/svg+xml" }),
          );
          image.onload = () => {
            const c = document.createElement("canvas");
            c.width = 2400;
            c.height = Math.round((2400 * image.height) / image.width);
            c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
            c.toBlob((b) => {
              if (b) download(plan.name + ".png", b);
              else toast("Image export failed. Try print/PDF.");
              URL.revokeObjectURL(url);
            }, "image/png");
          };
          image.onerror = () => {
            URL.revokeObjectURL(url);
            toast("Could not render export image.");
          };
          image.src = url;
          break;
        }

        case "import":
          chooseFile(".json", async (f) => {
            const p = validatePlan(JSON.parse(await f.text()));
            await storage.save(plan);
            p.id = uid();
            load(p);
            toast(
              "Imported as a new project. Original projects are preserved.",
            );
          });
          break;

        case "catalogue-export":
          download(
            "forma-catalogue.json",
            JSON.stringify({ version: 1, types: catalog }, null, 2),
          );
          break;

        case "catalogue-import":
          chooseFile(".json", async (f) => {
            const incoming = validateCatalogue(JSON.parse(await f.text()));
            openDialog(
              `<h2>Import ${incoming.length} object types</h2><p>Merge updates matching type IDs. Replace changes the library; placed items in saved projects keep their own snapshots.</p><div class="button-stack"><button id="merge-catalogue">Merge with current catalogue</button><button id="replace-catalogue">Replace catalogue</button></div>`,
              () => {
                const apply = async (merge: boolean) => {
                  const next = merge
                    ? [
                        ...catalog.filter(
                          (t) => !incoming.some((n) => n.id === t.id),
                        ),
                        ...incoming,
                      ]
                    : incoming;
                  await storage.saveCatalogue(next);
                  catalog = next;
                  activeType = catalog[0]?.id || "";
                  dialog.close();
                  render();
                };
                $("#merge-catalogue").onclick = () =>
                  void apply(true).catch((e) => toast(e.message));
                $("#replace-catalogue").onclick = () =>
                  void apply(false).catch((e) => toast(e.message));
              },
            );
          });
          break;

        case "image":
          chooseFile("image/png,image/jpeg,image/webp", async (f) => {
            const data = await new Promise<string>((resolve, reject) => {
              const r = new FileReader();
              r.onload = () => resolve(String(r.result));
              r.onerror = reject;
              r.readAsDataURL(f);
            });
            const img = new Image();
            await new Promise<void>((resolve, reject) => {
              img.onload = () =>
                img.naturalWidth * img.naturalHeight <= 40000000
                  ? resolve()
                  : reject(
                      Error("Choose an image with at most 40 megapixels."),
                    );
              img.onerror = () =>
                reject(Error("Choose a valid PNG, JPEG or WebP image."));
              img.src = data;
            });
            change(
              (p) =>
                (p.underlay = {
                  data,
                  x: 0,
                  y: 0,
                  width: 10000,
                  height: (10000 * img.height) / img.width,
                  opacity: 0.45,
                }),
            );
            selected = [];
            render();
            toast("Reference image added. Use Calibrate scale in Properties.");
          });
          break;

        case "calibrate":
          calibrating = true;
          pending = [];
          renderCanvas();
          break;

        case "remove-image":
          change((p) => delete p.underlay);
          break;
      }
    } catch (e) {
      toast((e as Error).message);
    }
  }

  document.addEventListener("click", (e) => {
    const target = (e.target as Element).closest(
      "button",
    ) as HTMLButtonElement | null;
    if (!target) return;
    if (target.dataset.action) void action(target.dataset.action);
    if (target.dataset.tool) setTool(target.dataset.tool);
    if (target.dataset.collection) {
      collection = target.dataset.collection as "Shop" | "Home";
      category = "All";
      activeType = catalog.find((t) => t.collection === collection)?.id || "";
      activeVariant = "";
      selected = [];
      render();
    }
    if (target.dataset.objectSection) {
      objectSection = target.dataset.objectSection as typeof objectSection;
      renderInspector();
    }
    if (target.dataset.materialPreset && selected[0]) {
      try {
        commit(applyMaterial(plan, selected[0], target.dataset.materialPreset));
      } catch (error) {
        toast((error as Error).message);
      }
    }
    if (target.dataset.objectColor) {
      change((p) => {
        const item = p.items.find((i) => selected.includes(i.id));
        if (item && !item.locked && !item.variant.fixed)
          item.variant.color = target.dataset.objectColor!;
      });
    }
    if (target.dataset.type) {
      activeType = target.dataset.type;
      activeVariant = "";
      selected = [];
      tab = "library";
      panelOpen = true;
      setTool("place");
    }
    if (target.dataset.category) {
      category = target.dataset.category;
      renderCatalogue();
    }
    if (target.dataset.selectElement) {
      selected = [target.dataset.selectElement];
      tab = "catalogue";
      panelOpen = true;
      focusSelection();
      render();
    }
    if (target.dataset.roomColor) {
      change((p) => {
        const room = p.rooms.find((r) => selected.includes(r.id));
        if (room) room.color = target.dataset.roomColor;
      });
    }
    if (target.dataset.floorPreset) {
      change((p) => {
        const room = p.rooms.find((r) => selected.includes(r.id)),
          preset = floorPresets.find(
            (f) => f.id === target.dataset.floorPreset,
          );
        if (room && preset) room.floor = clone(preset.floor);
      });
    }
    if (target.dataset.tab) {
      panelOpen = true;
      tab = target.dataset.tab;
      render();
    }
  });

  document.addEventListener("change", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.id === "wall-thickness") {
      wallThickness = Number(el.value);
      render();
      return;
    }
    if (el.id === "selection-scope") {
      selectionScope = el.value;
      selected = [];
      render();
      return;
    }
    if (el.id === "repeat-placement") {
      repeatPlacement = el.checked;
      return;
    }
    if (el.id === "element-picker") {
      tool = "select";
      pending = [];
      selected = el.value ? [el.value] : [];
      tab = "catalogue";
      render();
      return;
    }
    if (el.id === "project-name") {
      change((p) => (p.name = el.value.trim() || "Untitled plan"));
      return;
    }
    if (el.id === "category") {
      category = el.value;
      renderCatalogue();
      return;
    }
    if (el.id === "snap") {
      snap = el.checked;
      return;
    }
    if (el.id === "grid-size") {
      grid = Number(el.value);
      render();
      return;
    }
    if (el.id === "labels") {
      labels = el.checked;
      renderCanvas();
      return;
    }
    if (el.id === "catalogue-variant") {
      activeVariant = el.value;
      renderInspector();
      renderCatalogue();
      renderPreview();
      return;
    }
    if (el.id === "instance-variant") {
      change((p) => {
        const i = p.items.find((i) => selected.includes(i.id))!;
        const v = catalog
          .find((t) => t.id === i.typeId)
          ?.variants.find((v) => v.id === el.value);
        if (v && !i.locked) {
          i.variant = clone(v);
          if (v.fixed) delete i.appearance;
        }
      });
      return;
    }
    if (el.id === "lock-item") {
      change((p) => {
        const i = p.items.find((i) => selected.includes(i.id));
        if (i) i.locked = el.checked;
      });
      return;
    }
    if(el.id==='service-locked'||el.id==='service-visible'){
      change(p=>{const s=p.services?.find(q=>selected.includes(q.id));if(s){if(el.id==='service-locked')s.locked=el.checked;else s.visible=el.checked;}});return;
    }
    if(el.id==='clearance-enabled'){
      change(p=>{const i=p.items.find(q=>selected.includes(q.id));if(i&&!i.locked)i.clearance={enabled:el.checked,depth:i.clearance?.depth||600};});return;
    }
    if (el.id === "appearance-mirrored" || el.id === "appearance-show-label") {
      change((p) => {
        const item = p.items.find((i) => selected.includes(i.id));
        if (!item || item.locked || item.variant.fixed) return;
        item.appearance ||= {};
        if (el.id === "appearance-mirrored")
          item.appearance.mirrored = el.checked;
        else item.appearance.showLabel = el.checked;
      });
      return;
    }
    if (!el.dataset.field || el.closest("dialog")) return;
    const key = el.dataset.field,
      value =
        el.type === "number" || el.type === "range"
          ? Number(el.value)
          : el.value;
    if (typeof value === "number" && !Number.isFinite(value))
      return toast("Enter a finite number.");
    try {
      let next = clone(plan);
      const i = next.items.find((i) => selected.includes(i.id)),
        w = next.walls.find((w) => selected.includes(w.id)),
        r = next.rooms.find((r) => selected.includes(r.id)),
        o = next.openings.find((o) => selected.includes(o.id)),
        d = next.dimensions.find((d) => selected.includes(d.id)),
        service = next.services?.find(q=>selected.includes(q.id));
      if (key === "opacity" && next.underlay)
        next.underlay.opacity = Number(value);
      else if(service&&!service.locked && key.startsWith('service')){
        if(key==='serviceKind')service.kind=String(value) as ServiceKind;
        if(key==='serviceNote')service.note=String(value);
        if(key==='serviceOffset'&&service.wallId){const wall=next.walls.find(w=>w.id===service.wallId)!,len=distance(wall.a,wall.b);if(Number(value)<0||Number(value)>len)throw Error('Offset must be within the attached wall.');service.t=Number(value)/len;Object.assign(service,servicePosition(service,next));}
        if(key==='serviceX'||key==='serviceY'){const q=servicePosition(service,next);Object.assign(service,q);delete service.wallId;delete service.t;if(key==='serviceX')service.x=Number(value);else service.y=Number(value);}
      }
      else if (i && !i.locked) {
        if(['quoteSku','quotePrice','quoteCurrency'].includes(key)){
          i.quote ||= {currency:'EUR'};
          if(key==='quoteSku'){if(el.value.trim())i.quote.sku=el.value.trim();else delete i.quote.sku;}
          if(key==='quotePrice'){if(el.value.trim())i.quote.price=Number(value);else delete i.quote.price;}
          if(key==='quoteCurrency')i.quote.currency=String(value).trim().toUpperCase();
        }
        else if(key==='clearanceDepth'){
          const depth=Number(value);if(depth<100||depth>5000)throw Error('Clearance depth must be 100–5000 mm.');i.clearance={enabled:true,depth};
        }
        else if (
          [
            "material", "legColor", "legMaterial",
            "accentColor",
            "outlineColor",
            "form",
            "detailCount", "headboard",
            "itemLabel",
            "fixture",
            "frontColor", "topColor", "hardwareColor",
          ].includes(key)
        ) {
          if (i.variant.fixed)
            throw Error(
              "Choose Customize this object before changing its appearance.",
            );
          if (key === 'fixture') {
            i.appearance ||= {};
            if (value) i.appearance.fixture = String(value) as 'sink'|'hob'|'basin';
            else delete i.appearance.fixture;
          } else if (key === "itemLabel") {
            if (String(value).trim()) i.label = String(value).trim();
            else delete i.label;
          } else {
            i.appearance ||= {};
            if(key === "material") delete i.appearance.surfaceFinish;
            (i.appearance as any)[key] =
              key === "detailCount" ? Number(value) : value;
          }
        } else if (["width", "depth", "color"].includes(key)) {
          if (i.variant.fixed)
            throw Error(
              "Convert the product to a custom object before changing its dimensions or finish.",
            );
          (i.variant as any)[key] = value;
        } else if (["x", "y", "rotation"].includes(key))
          (i as any)[key] = value;
      } else if (w) {
        if(wallFixed(plan,w.id))throw Error("Unlock this wall before editing it.");
        if (key === "thickness") w.thickness = Number(value);
        else if (key === "wallHeight") w.height = Number(value);
        else if (key === "wallOffset") {
          const l = distance(w.a, w.b);
          next = translateSelection(next, [w.id], {
            x: (-(w.b.y - w.a.y) * Number(value)) / l,
            y: ((w.b.x - w.a.x) * Number(value)) / l,
          });
        } else {
          const old = key.startsWith("a") ? { ...w.a } : { ...w.b };
          let dest = { ...old };
          if (key === "wallLength") {
            const l = distance(w.a, w.b);
            dest = {
              x: w.a.x + ((w.b.x - w.a.x) * Number(value)) / l,
              y: w.a.y + ((w.b.y - w.a.y) * Number(value)) / l,
            };
            next = moveJunction(next, w.b, dest);
          } else {
            if (key.endsWith("x")) dest.x = Number(value);
            else dest.y = Number(value);
            next = moveJunction(next, old, dest);
          }
        }
      } else if (r && key === "roomName") r.name = String(value);
      else if (r && key === "roomColor") r.color = String(value);
      else if (
        r?.floor &&
        [
          "floorColor",
          "floorSecondary",
          "floorRotation",
          "floorScale",
        ].includes(key)
      ) {
        if (key === "floorColor") r.floor.color = String(value);
        if (key === "floorSecondary") r.floor.secondaryColor = String(value);
        if (key === "floorRotation") r.floor.rotation = Number(value);
        if (key === "floorScale") r.floor.scale = Number(value) / 100;
      } else if (
        r &&
        ["roomWidth", "roomDepth", "roomX", "roomY"].includes(key)
      ) {
        const b = extent(r.points);
        if (key === "roomX" || key === "roomY")
          next = translateSelection(next, [r.id], {
            x: key === "roomX" ? Number(value) - b.x : 0,
            y: key === "roomY" ? Number(value) - b.y : 0,
          });
        else
          next = resizeRoom(next, r.id, {
            ...b,
            width: key === "roomWidth" ? Number(value) : b.width,
            height: key === "roomDepth" ? Number(value) : b.height,
          });
      } else if (d && ["dimAx", "dimAy", "dimBx", "dimBy"].includes(key)) {
        const point = key[3] === "A" ? d.a : d.b;
        if (key.endsWith("x")) point.x = Number(value);
        else point.y = Number(value);
      } else if (o) {
        if (key === "openingWidth") o.width = Number(value);
        if (key === "openingPosition") o.t = Number(value) / 100;
      }
      validatePlan(next);
      commit(next);
    } catch (e) {
      toast((e as Error).message);
      renderInspector();
    }
  });

  $("#search").addEventListener("input", (e) => {
    search = (e.target as HTMLInputElement).value;
    renderCatalogue();
  });

  document.addEventListener("keydown", (e) => {
    if ((e.target as Element).matches("input,select,textarea") || dialog.open)
      return;
    if (
      (e.target as Element).closest(".inspector-tabs") &&
      [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
      ].includes(e.key)
    ) {
      e.preventDefault();
      const tabs = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          ".inspector-tabs [data-tab]",
        ),
      );
      const current = tabs.indexOf(e.target as HTMLButtonElement),
        index =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? tabs.length - 1
              : e.key === "ArrowLeft"
                ? (current - 1 + tabs.length) % tabs.length
                : e.key === "ArrowRight"
                  ? (current + 1) % tabs.length
                  : current;
      if (tabs[index]) {
        tab = tabs[index].dataset.tab!;
        panelOpen = true;
        render();
        tabs[index].focus();
      }
      return;
    }
    const ctrl = e.ctrlKey || e.metaKey;
    if (!ctrl && e.key.toLowerCase() === "c") {
      e.preventDefault();
      void action("open-library");
      return;
    }
    if (e.key === "?") {
      e.preventDefault();
      void action("help");
      return;
    }
    if (
      e.code === "Space" &&
      (e.target === canvas || e.target === document.body)
    ) {
      space = true;
      e.preventDefault();
    }
    if (ctrl && e.key.toLowerCase() === "z") {
      e.preventDefault();
      void action(e.shiftKey ? "redo" : "undo");
      return;
    }
    if (ctrl && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void action("json");
      return;
    }
    if (ctrl && e.key.toLowerCase() === "d") {
      e.preventDefault();
      void action("duplicate");
      return;
    }
    if (ctrl && e.key.toLowerCase() === "a") {
      e.preventDefault();
      void action("select-all");
      return;
    }
    if (e.key === "Enter" && tool === "wall") {
      pending = [];
      setTool("select");
      return;
    }
    if (e.key === "Escape") {
      selected = [];
      setTool("select");
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      void action("delete");
    }
    if (e.key === "r") void action("rotate");
    const tools: Record<string, string> = {
      v: "select",
      b: "room",
      w: "wall",
      d: "door",
      n: "window",
      m: "measure",
      h: "pan",
      o: "column",
      s: "box-select",
    };
    if (!ctrl && tools[e.key.toLowerCase()])
      setTool(tools[e.key.toLowerCase()]);
    if (e.key === "f") fit();
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      const d = e.shiftKey ? grid : 10;
      if (selected.length)
        try {
          applyEdit(
            translateSelection(plan, selected, {
              x: e.key === "ArrowRight" ? d : e.key === "ArrowLeft" ? -d : 0,
              y: e.key === "ArrowDown" ? d : e.key === "ArrowUp" ? -d : 0,
            }),
          );
        } catch (error) {
          toast((error as Error).message);
        }
    }
  });

  document.addEventListener("keyup", (e) => {
    if (e.code === "Space") space = false;
  });
  window.addEventListener("blur", () => (space = false));

  window.addEventListener("beforeunload", () => {
    clearTimeout(saveTimer);
    void storage.save(clone(plan));
  });

  async function init() {
    try {
      const saved = await storage.loadCatalogue();
      if (saved) {
        catalog = validateCatalogue(saved);
        // Upgrade older starter-derived libraries without replacing customer entries.
        if (defaults.slice(0,16).every(d=>catalog.some(t=>t.id===d.id)))
          catalog = [...catalog, ...defaults.slice(16).filter(d=>!catalog.some(t=>t.id===d.id))];
      }
      const projects = await storage.list();
      if (projects.length)
        plan = validatePlan(
          projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0],
        );
      else
        plan = starter("Shop", [
          ...catalog,
          ...defaults.filter((d) => !catalog.some((t) => t.id === d.id)),
        ]);
    } catch {
      toast("Local storage could not be opened. Keep project JSON backups.");
    }
    collection = plan.preset;
    activeType = catalog.find((t) => t.collection === collection)?.id || "";
    activeVariant = "";
    fit();
    render();
    scheduleSave();
  }

  new ResizeObserver(() => renderCanvas()).observe(canvas);
  void init();
}

