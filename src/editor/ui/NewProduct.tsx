import { useState } from "react";
import { makeItem, uid, type ItemType } from "../../plan/model.ts";
import {
  validPhotoModel,
  type PhotoModel,
} from "../../plan/items/photo-model.ts";
import FurniturePreview from "../../rendering/three/bed-preview.tsx";
import { readPhoto, projectPhoto } from "./photo-processing.ts";

const labels = ["Front", "Right side", "Back", "Top"];
export default function NewProduct({
  save,
  cancel,
}: {
  save: (type: ItemType) => Promise<void>;
  cancel: () => void;
}) {
  const [images, setImages] = useState<HTMLCanvasElement[]>([]);
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const [draft, preview] = useState<ReturnType<typeof makeItem>>();
  const [type, setType] = useState<ItemType>();
  const [threshold, adjust] = useState(55);
  function invalidate() {
    preview(undefined);
    setType(undefined);
    fail("");
  }
  async function upload(files: File[]) {
    invalidate();
    if (files.length + images.length > 4)
      return fail("Choose up to four views.");
    lock(true);
    try {
      setImages([...images, ...(await Promise.all(files.map(readPhoto)))]);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
    }
  }
  function generate(form: HTMLFormElement) {
    fail("");
    try {
      const data = new FormData(form);
      const name = String(data.get("name")).trim();
      if (!name) throw Error("Enter a product name.");
      const photos = images.map((img) => projectPhoto(img, threshold));
      const photoModel: PhotoModel = {
        height: Number(data.get("Height")),
        views: photos.map((p) => p.view),
        masks: [photos[0].mask, photos[1].mask],
      };
      if (!validPhotoModel(photoModel))
        throw Error(
          "No shared shape found. Check the views and lower background removal.",
        );
      const variant = {
        id: uid(),
        name: "Photo model",
        width: Number(data.get("Width")),
        depth: Number(data.get("Depth")),
        color: "#bca58b",
        fixed: true,
        photoModel,
      };
      const next: ItemType = {
        name,
        id: uid(),
        collection: "Home",
        category: String(data.get("category")).trim() || "Custom",
        shape: "rect",
        variants: [variant],
      };
      setType(next);
      preview(makeItem(next, variant, { x: 0, y: 0 }));
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <div className="fv-product">
      <div className="fv-media">
        {draft ? (
          <FurniturePreview item={draft} standalone />
        ) : (
          <div className="fv-guide">
            <h1>New product</h1>
            <p>
              Photograph the entire piece straight on against a plain
              contrasting background. Keep the camera level and shadows faint.
            </p>
            <p>
              Start with the front and right side. Add a back view and then a
              top view for more detail. The model approximates the outline from
              the first two photos.
            </p>
          </div>
        )}
      </div>
      <form
        className="fv-info fv-create"
        onChange={invalidate}
        onSubmit={(e) => {
          e.preventDefault();
          if (images.length >= 2) generate(e.currentTarget);
        }}
      >
        <button type="button" disabled={busy} onClick={cancel}>
          ← Catalogue
        </button>
        <label>
          Product name
          <input name="name" required maxLength={100} />
        </label>
        <label>
          Home category
          <input name="category" defaultValue="Custom" maxLength={60} />
        </label>
        <div className="fv-sizes">
          {["Width", "Depth", "Height"].map((k) => (
            <label key={k}>
              {k} (mm)
              <input type="number" required min={10} max={10000} name={k} />
            </label>
          ))}
        </div>
        <label>
          Product photos (2–4)
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            disabled={busy || images.length === 4}
            onChange={(e) => {
              void upload(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </label>
        {images.map((img, i) => (
          <div className="fv-shot" key={i}>
            <img src={img.toDataURL("image/jpeg", 0.6)} alt={labels[i]} />
            <b>{labels[i]}</b>
            {i > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  invalidate();
                  const next = [...images];
                  [next[i], next[i - 1]] = [next[i - 1], next[i]];
                  setImages(next);
                }}
              >
                Move up
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                invalidate();
                setImages(images.filter((v) => v !== img));
              }}
            >
              Remove
            </button>
          </div>
        ))}
        <label>
          Background removal · {threshold}
          <input
            type="range"
            min="0"
            max="200"
            value={threshold}
            onChange={(e) => adjust(+e.target.value)}
          />
        </label>
        <p>
          Lower this if parts disappear. Zero uses the full frames as a solid
          box. Only processed photos are saved and included in JSON exports.
        </p>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy || images.length < 2} type="submit">
          Generate 3D preview
        </button>
        {type && (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={async () => {
              lock(true);
              try {
                await save(type);
              } catch (e) {
                fail((e as Error).message);
                lock(false);
              }
            }}
          >
            Save product
          </button>
        )}
      </form>
    </div>
  );
}
