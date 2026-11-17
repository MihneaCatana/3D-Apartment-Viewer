import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { furnitureWorkshop } from "./furniture3d.ts";
import type { Item } from "./model.ts";
/** An isolated object preview; its camera never changes the apartment view. */
export default function BedPreview({ item }: { item: Item }) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const api = useRef<{ update: (i: Item) => void } | null>(null);
  const rendered = useRef(item);
  useEffect(() => {
    const container = host.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setError(true);
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    container.appendChild(renderer.domElement);
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(36, 1, 0.01, 100),
      workshop = furnitureWorkshop();
    let product = workshop.make(item);
    const ownedMaterials = new Set<T.Material>();
    const recordMaterials = (object: T.Object3D) =>
      object.traverse((o) => {
        if (o instanceof T.Mesh)
          for (const m of Array.isArray(o.material) ? o.material : [o.material])
            ownedMaterials.add(m);
      });
    const disposeGeometry = (object: T.Object3D) =>
      object.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
    if (!product) {
      renderer.dispose();
      renderer.domElement.remove();
      workshop.dispose();
      setError(true);
      return;
    }
    scene.add(product);
    recordMaterials(product);
    rendered.current = item;
    api.current = {
      update: (next) => {
        const replacement = workshop.make(next);
        if (!replacement) return;
        scene.remove(product!);
        disposeGeometry(product!);
        product = replacement;
        recordMaterials(product);
        scene.add(product);
        rendered.current = next;
      },
    };
    const envGenerator = new T.PMREMGenerator(renderer),
      studio = new RoomEnvironment(),
      environment = envGenerator.fromScene(studio, 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.45;
    studio.dispose();
    envGenerator.dispose();
    scene.add(new T.HemisphereLight("#fff7e8", "#8d9991", 1.5));
    const light = new T.DirectionalLight("#fff7e8", 2);
    light.position.set(3, 6, 4);
    scene.add(light);
    const size = Math.max(item.variant.width, item.variant.depth) / 1000;
    const target = new T.Vector3(0, 0.42, 0);
    camera.position.set(size * 1.05, size * 0.9, size * 1.2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = size * 0.9;
    controls.maxDistance = size * 4;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.update();
    const resize = new ResizeObserver(() => {
      const w = container.clientWidth,
        h = container.clientHeight;
      if (w && h) {
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    });
    resize.observe(container);
    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      api.current = null;
      disposeGeometry(product!);
      ownedMaterials.forEach((m) => m.dispose());
      workshop.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  useEffect(() => {
    if (rendered.current !== item) api.current?.update(item);
  }, [item]);
  return (
    <div className="bed-preview3d" ref={host} aria-label="3D bed preview">
      {error && (
        <span>
          3D preview is unavailable. Check browser hardware acceleration.
        </span>
      )}
    </div>
  );
}
