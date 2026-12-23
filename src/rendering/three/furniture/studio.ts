import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { progressive } from "../progressive.ts";

// Average linear-light samples from a broad window and the sky. Each sample
// traces the two shadow maps from a different direction. Moving the camera
// discards the old samples and gives an immediate, single-frame preview.
export function studio(renderer: T.WebGLRenderer, { interactive = false } = {}) {
  const scene = new T.Scene();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  const generator = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = generator.fromScene(room, 0.05);
  generator.dispose();
  room.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.22;
  scene.background = new T.Color("#eeeae4");
  scene.add(new T.HemisphereLight("#fbfcff", "#d7bda0", 0.34));
  const ground = new T.Mesh(
    new T.PlaneGeometry(200, 200),
    new T.MeshStandardMaterial({ color: "#dfdcd6", roughness: 0.92 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  function source(color: string, intensity: number, res: number) {
    const light = new T.DirectionalLight(color, intensity);
    light.castShadow = true;
    light.shadow.mapSize.setScalar(res);
    light.shadow.normalBias = 0.002;
    light.shadow.bias = -0.00009;
    light.shadow.radius = 2;
    scene.add(light, light.target);
    return light;
  }
  const key = source("#fff4e5", 2.35, 1024),
    sky = source("#e2ecff", 1.35, 512);
  // Keep lights fixed during orbit and at rest. Only gallery stills accumulate.
  const accumulation = interactive ? null : progressive(renderer, scene);
  let radius = 2;
  function fit(box: T.Box3) {
    radius = Math.max(0.35, box.getSize(new T.Vector3()).length() * 0.56);
    for (const lamp of [key, sky]) {
      box.getCenter(lamp.target.position);
      Object.assign(lamp.shadow.camera, {
        left: -radius,
        right: radius,
        top: radius,
        bottom: -radius,
        near: 0.01,
        far: radius * 8,
      });
      lamp.shadow.camera.updateProjectionMatrix();
    }
  }
  function render(camera: T.PerspectiveCamera, index: number) {
    const angle = index * 2.399963;
    const r = index === 0 ? 0 : Math.sqrt((index * 0.754877666) % 1);
    key.position.set(
      -1.25 + 0.8 * r * Math.cos(angle),
      1.55,
      0.85 + 1.05 * r * Math.sin(angle),
    );
    const elevation =
      index === 0 ? 0.68 : 0.12 + 0.88 * ((index * 0.56984029) % 1);
    const a = index * 1.94161 - 0.86;
    sky.position.set(
      Math.cos(a) * Math.sqrt(1 - elevation ** 2),
      elevation,
      Math.sin(a) * Math.sqrt(1 - elevation ** 2),
    );
    for (const lamp of [key, sky])
      lamp.position.setLength(radius * 3).add(lamp.target.position);
    if (accumulation) accumulation.render(camera, index);
    else renderer.render(scene, camera);
  }
  return {
    scene,
    fit,
    render,
    samples: accumulation?.supported ? 48 : 1,
    dispose() {
      key.shadow.dispose();
      sky.shadow.dispose();
      ground.geometry.dispose();
      ground.material.dispose();
      environment.dispose();
      accumulation?.dispose();
    },
  };
}
