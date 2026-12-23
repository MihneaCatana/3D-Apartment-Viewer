import * as T from "three";
import { makeItem, type ItemType } from "../../plan/model.ts";
import { studio } from "./furniture/studio.ts";
import { furnitureWorkshop } from "./furniture/workshop.ts";

// Share one offscreen context across the grid. Render only visible cards.
export function productImages(root: HTMLElement, products: ItemType[]) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setSize(520, 390);
  const stage = studio(renderer, { interactive: true });
  const shop = furnitureWorkshop();
  const camera = new T.PerspectiveCamera(29, 4 / 3, 0.01, 150);
  const queue = new Set<HTMLImageElement>();
  let busy = false,
    closed = false;
  async function draw() {
    if (busy || closed) return;
    busy = true;
    for (const image of queue) {
      queue.delete(image);
      if (closed) break;
      const type = products.find((t) => t.id === image.dataset.product)!;
      const object = shop.make(
        makeItem(type, type.variants[0], { x: 0, y: 0 }),
      );
      stage.scene.add(object);
      try {
        await shop.ready();
        if (closed) break;
        const box = new T.Box3().setFromObject(object, true);
        const center = box.getCenter(new T.Vector3());
        const size = box.getSize(new T.Vector3());
        camera.position
          .set(0.56, type.shape.includes("rug") ? 1.65 : 0.55, 1)
          .setLength(Math.max(size.length() * 1.86, size.y * 2.55))
          .add(center);
        camera.lookAt(center);
        stage.fit(box);
        stage.render(camera, 0);
        image.src = renderer.domElement.toDataURL("image/webp", 0.9);
        observer.unobserve(image);
      } finally {
        stage.scene.remove(object);
        object.traverse((o) => {
          if (o instanceof T.Mesh) o.geometry.dispose();
        });
      }
      await new Promise(requestAnimationFrame);
    }
    busy = false;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const image = entry.target as HTMLImageElement;
        if (entry.isIntersecting && !image.src) queue.add(image);
        else queue.delete(image);
      }
      void draw();
    },
    { root, rootMargin: "150px" },
  );
  root
    .querySelectorAll("img[data-product]")
    .forEach((el) => observer.observe(el));
  return () => {
    closed = true;
    observer.disconnect();
    queue.clear();
    shop.dispose();
    stage.dispose();
    renderer.dispose();
  };
}
