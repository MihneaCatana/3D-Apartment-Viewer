import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SSAOPass } from "three/addons/postprocessing/SSAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Plan } from "./model.ts";
import { buildScene } from "./scene3d.ts";
import { canWalk, walkStart } from "./walkthrough.ts";
export function Viewer3D({
  plan,
  onClose,
}: {
  plan: Plan;
  onClose: () => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    api = useRef<
      | {
          mode: (walk: boolean, room?: string) => void;
          move: (key: string, down: boolean) => void;
          walls: (cut: boolean) => void;
          refresh: (next: Plan) => void;
        }
      | undefined
    >(undefined);
  const currentPlan = useRef(plan);
  currentPlan.current = plan;
  const renderedPlan = useRef(plan);
  const cameraMemory = useRef<{
    id: string;
    position: T.Vector3;
    rotation: T.Euler;
    target: T.Vector3;
    walk: boolean;
    yaw: number;
    pitch: number;
    cut: boolean;
  } | null>(null);
  const [walking, setWalking] = useState(false),
    [cut, setCut] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    const container = host.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      setError(
        "3D needs WebGL. Enable hardware acceleration in your browser and reopen this view.",
      );
      return;
    }
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.setClearColor("#e8e8df");
    renderer.outputColorSpace = T.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(52, 1, 0.03, 500);
    let model = buildScene(plan);
    renderedPlan.current = plan;
    scene.add(model.root);
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const contactShadows = new SSAOPass(
      scene,
      camera,
      container.clientWidth,
      container.clientHeight,
      12,
    );
    contactShadows.kernelRadius = 0.22;
    contactShadows.minDistance = 0.0001;
    contactShadows.maxDistance = 0.018;
    composer.addPass(contactShadows);
    composer.addPass(new OutputPass());
    const pmrem = new T.PMREMGenerator(renderer),
      studio = new RoomEnvironment();
    const environment = pmrem.fromScene(studio, 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.45;
    studio.dispose();
    pmrem.dispose();
    scene.add(new T.HemisphereLight("#fff7e6", "#84938a", 1.1));
    const sun = new T.DirectionalLight("#fff4dc", 1.8);
    sun.position.set(7, 18, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -25,
      right: 25,
      top: 25,
      bottom: -25,
      far: 80,
    });
    sun.shadow.bias = -0.001;
    scene.add(sun);
    const light = new T.PointLight("#ffffff", 0.6, 8);
    camera.add(light);
    scene.add(camera);
    const bounds = new T.Box3().setFromObject(model.root),
      center = bounds.isEmpty()
        ? new T.Vector3()
        : bounds.getCenter(new T.Vector3()),
      size = bounds.isEmpty()
        ? new T.Vector3(10, 3, 10)
        : bounds.getSize(new T.Vector3()),
      span = Math.max(size.x, size.z, 5);
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.maxPolarAngle = Math.PI / 2 - 0.03;
    orbit.minDistance = 1;
    orbit.maxDistance = Math.max(span * 5, 30);
    let walk = false,
      yaw = 0,
      pitch = 0,
      drag = false,
      lastX = 0,
      lastY = 0;
    const keys = new Set<string>();
    const overview = () => {
      camera.position.set(
        center.x + span * 0.85,
        span * 0.85,
        center.z + span * 0.85,
      );
      orbit.target.set(center.x, 0, center.z);
      orbit.update();
    };
    const saved = cameraMemory.current;
    if (saved && saved.id === plan.id) {
      camera.position.copy(saved.position);
      camera.rotation.copy(saved.rotation);
      orbit.target.copy(saved.target);
      walk = saved.walk;
      yaw = saved.yaw;
      pitch = saved.pitch;
      model.ceilings.visible = walk;
      model.walls.scale.y = saved.cut ? 0.3 : 1;
      orbit.enabled = !walk;
      if (!walk) orbit.update();
    } else overview();
    api.current = {
      mode: (enabled, roomId) => {
        keys.clear();
        drag = false;
        const room = currentPlan.current.rooms.find((r) => r.id === roomId);
        if (enabled) {
          const start = walkStart(currentPlan.current, room);
          if (!start) {
            setNotice(
              "No clear standing space in this room. Move furniture in the 2D plan first.",
            );
            return;
          }
          camera.position.set(start.x / 1000, 1.65, start.y / 1000);
          yaw = Math.PI / 4;
          pitch = -0.2;
          camera.rotation.set(pitch, yaw, 0, "YXZ");
          setNotice("");
        } else overview();
        model.ceilings.visible = enabled;
        walk = enabled;
        orbit.enabled = !walk;
        setWalking(walk);
      },
      move: (key, down) => {
        if (down) keys.add(key);
        else keys.delete(key);
      },
      refresh: (next) => {
        const previous = model;
        model = buildScene(next);
        model.ceilings.visible = walk;
        model.walls.scale.y = previous.walls.scale.y;
        scene.remove(previous.root);
        scene.add(model.root);
        previous.dispose();
        renderedPlan.current = next;
      },
      walls: (short) => {
        model.walls.scale.y = short ? 0.3 : 1;
      },
    };
    const resize = new ResizeObserver(() => {
      const w = container.clientWidth,
        h = container.clientHeight;
      renderer.setSize(w, h);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    resize.observe(container);
    const down = (e: PointerEvent) => {
      if (!walk) return;
      drag = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!walk || !drag) return;
      yaw -= (e.clientX - lastX) * 0.003;
      pitch = T.MathUtils.clamp(
        pitch - (e.clientY - lastY) * 0.003,
        -1.25,
        1.25,
      );
      camera.rotation.set(pitch, yaw, 0, "YXZ");
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => {
      drag = false;
    };
    const keydown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if ((e.target as HTMLElement)?.closest("input,select,textarea,button"))
        return;
      e.stopImmediatePropagation();
      if (
        walk &&
        [
          "w",
          "a",
          "s",
          "d",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.key)
      ) {
        e.preventDefault();
        keys.add(e.key.toLowerCase());
      }
    };
    const keyup = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const blur = () => {
      keys.clear();
      drag = false;
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerup", up);
    renderer.domElement.addEventListener("pointercancel", up);
    window.addEventListener("keydown", keydown, true);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    const clock = new T.Clock();
    let frame = 0;
    function animate() {
      frame = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.04);
      if (walk) {
        let f =
            Number(keys.has("w") || keys.has("arrowup")) -
            Number(keys.has("s") || keys.has("arrowdown")),
          r =
            Number(keys.has("d") || keys.has("arrowright")) -
            Number(keys.has("a") || keys.has("arrowleft"));
        const len = Math.hypot(f, r) || 1;
        f /= len;
        r /= len;
        const dx = (-Math.sin(yaw) * f + Math.cos(yaw) * r) * dt * 1.5,
          dz = (-Math.cos(yaw) * f - Math.sin(yaw) * r) * dt * 1.5;
        if (
          canWalk(currentPlan.current, {
            x: (camera.position.x + dx) * 1000,
            y: camera.position.z * 1000,
          })
        )
          camera.position.x += dx;
        if (
          canWalk(currentPlan.current, {
            x: camera.position.x * 1000,
            y: (camera.position.z + dz) * 1000,
          })
        )
          camera.position.z += dz;
      } else orbit.update();
      model.updateDoors(camera.position, dt, walk);
      composer.render();
    }
    animate();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cameraMemory.current = {
        id: plan.id,
        position: camera.position.clone(),
        rotation: camera.rotation.clone(),
        target: orbit.target.clone(),
        walk,
        yaw,
        pitch,
        cut: model.walls.scale.y < 1,
      };
      api.current = undefined;
      cancelAnimationFrame(frame);
      resize.disconnect();
      orbit.dispose();
      model.dispose();
      environment.dispose();
      composer.passes.forEach((pass) => pass.dispose());
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      window.removeEventListener("keydown", keydown, true);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      document.body.style.overflow = oldOverflow;
    };
  }, [plan.id, onClose]);
  useEffect(() => {
    if (renderedPlan.current !== plan) api.current?.refresh(plan);
  }, [plan]);
  const mode = (walk: boolean, room?: string) => {
    if (walk && cut) {
      api.current?.walls(false);
      setCut(false);
    }
    api.current?.mode(walk, room);
  };
  return (
    <section
      className="viewer3d"
      role="dialog"
      aria-modal="true"
      aria-label="3D apartment viewer"
    >
      <header className="viewer3d-bar">
        <div>
          <strong>{plan.name}</strong>
          <span>3D view</span>
        </div>
        <nav aria-label="3D navigation">
          <button aria-pressed={!walking} onClick={() => mode(false)}>
            Overview
          </button>
          <button aria-pressed={walking} onClick={() => mode(true)}>
            Walk through
          </button>
          <button
            disabled={walking}
            aria-pressed={cut}
            onClick={() => {
              api.current?.walls(!cut);
              setCut(!cut);
            }}
          >
            Lower walls
          </button>
          <button onClick={onClose}>Back to 2D</button>
        </nav>
      </header>
      <div className="viewer3d-stage" ref={host} />
      {error ? (
        <div className="viewer3d-error" role="alert">
          {error}
        </div>
      ) : (
        <>
          <div className="viewer3d-rooms">
            <span>Go to room</span>
            {plan.rooms.map((r) => (
              <button key={r.id} onClick={() => mode(true, r.id)}>
                {r.name}
              </button>
            ))}
          </div>
          <div className="viewer3d-help" role="status">
            {notice ||
              (walking
                ? "Drag to look · WASD / arrows to walk · Eye height 1.65 m"
                : "Drag to orbit · Scroll to zoom · Right-drag to pan")}
          </div>
          {walking && (
            <div className="viewer3d-pad" aria-label="Walking controls">
              {[
                ["w", "Forward"],
                ["a", "Left"],
                ["s", "Back"],
                ["d", "Right"],
              ].map(([k, label]) => (
                <button
                  key={k}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    api.current?.move(k, true);
                  }}
                  onPointerUp={() => api.current?.move(k, false)}
                  onPointerCancel={() => api.current?.move(k, false)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
