import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { furnitureWorkshop } from "./furniture/workshop.ts";
import { isRug, wallMounted } from "../../plan/items/decor.ts";
import { studio } from "./furniture/studio.ts";
import type { Item } from "../../plan/model.ts";

export default function FurniturePreview({ item, standalone }: { item: Item; standalone?: boolean }) {
  const host = useRef<HTMLDivElement>(null),
    enlarged = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(false);
  const api = useRef<{
    update: (i: Item) => void;
    mount: (el: HTMLDivElement) => void;
    reset: () => void;
  } | null>(null);
  const rendered = useRef(item);
  useEffect(() => {
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true });
    } catch {
      setError(true);
      return;
    }
    const stage = studio(renderer, { interactive: true });
    const camera = new T.PerspectiveCamera(31, 1, 0.02, 150);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    let frame = 0,
      step = 0,
      disposed = false;
    function draw() {
      frame = 0;
      stage.render(camera, step++);
      if (step < stage.samples) frame = requestAnimationFrame(draw);
    }
    function invalidate() {
      step = 0;
      if (!disposed && !frame) frame = requestAnimationFrame(draw);
    }
    const shop = furnitureWorkshop(invalidate);
    let object = shop.make(item);
    rendered.current = item;
    stage.scene.add(object);
    const bounds = new T.Box3();
    function measure() {
      bounds.setFromObject(object, true);
      stage.fit(bounds);
    }
    measure();
    function reset() {
      const size = bounds.getSize(new T.Vector3());
      bounds.getCenter(controls.target);
      const length = Math.max(size.y, Math.hypot(size.x, size.z));
      const distance =
        Math.max(
          size.y + 0.42 * size.z,
          (size.x + 0.46 * size.z) / camera.aspect,
        ) *
          2.12 +
        length * 0.32;
      camera.position
        .set(
          wallMounted(rendered.current) ? 0.12 : 0.56,
          isRug(rendered.current)
            ? 1.65
            : rendered.current.shape === "bed"
              ? 0.72
              : 0.39,
          1,
        )
        .setLength(distance)
        .add(controls.target);
      controls.minDistance = length * 0.32;
      controls.maxDistance = distance * 3;
      controls.update();
      invalidate();
    }
    controls.addEventListener("change", invalidate);
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, 2, 1600 / width),
      );
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      reset();
    });
    function mount(el: HTMLDivElement) {
      resize.disconnect();
      el.appendChild(renderer.domElement);
      resize.observe(el);
    }
    mount(host.current!);
    function release() {
      stage.scene.remove(object);
      object.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
    }
    api.current = {
      mount,
      reset,
      update(next) {
        const old = rendered.current;
        release();
        object = shop.make(next);
        stage.scene.add(object);
        rendered.current = next;
        measure();
        if (
          next.id !== old.id ||
          old.variant.width !== next.variant.width ||
          old.variant.depth !== next.variant.depth
        )
          reset();
        else invalidate();
      },
    };
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      api.current = null;
      release();
      shop.dispose();
      stage.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  useEffect(() => {
    if (rendered.current !== item) api.current?.update(item);
  }, [item]);
  return (
    <>
      <div
        className="bed-preview3d"
        ref={host}
        aria-label={"3D " + item.typeName + " preview"}
      >
        {error && <span>3D preview needs browser hardware acceleration.</span>}
      </div>
      {standalone ? (
        <div className="furniture-tools">
          <span>Drag to rotate · Scroll or pinch to zoom</span>
          <button onClick={() => api.current?.reset()}>Reset view</button>
        </div>
      ) : !error && (
        <button
          type="button"
          className="expand-product"
          onClick={() => {
            dialog.current!.showModal();
            api.current?.mount(enlarged.current!);
          }}
        >
          Expand 3D preview
        </button>
      )}
      <dialog
        className="product-studio"
        ref={dialog}
        aria-label="Furniture studio"
        onKeyDown={(e) => e.stopPropagation()}
        onClose={() => api.current?.mount(host.current!)}
      >
        <header>
          <strong>{item.label || item.typeName}</strong>
          <span>
            {item.variant.width} &times; {item.variant.depth} mm
          </span>
          <button type="button" onClick={() => api.current?.reset()}>
            Reset view
          </button>
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </header>
        <div ref={enlarged} className="studio-view" />
        <footer>Drag to rotate &middot; Scroll or pinch to zoom</footer>
      </dialog>
    </>
  );
}
