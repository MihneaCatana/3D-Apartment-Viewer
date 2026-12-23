import NewProduct from "./NewProduct.tsx";
import type { startEditor } from "../editor.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import { makeItem, type ItemType, type Variant } from "../../plan/model.ts";
import {
  loadProductPhoto,
  saveProductPhoto,
} from "../../persistence/storage.ts";
import FurniturePreview from "../../rendering/three/bed-preview.tsx";
import { productImages } from "../../rendering/three/product-images.ts";
import "./furniture-viewer.css";

function price(v: Variant) {
  return v.price === undefined
    ? "Unpriced"
    : v.price.toLocaleString(undefined, {
        style: "currency",
        currency: v.currency,
      });
}

function Product({
  type,
  initial,
  back,
  place,
}: {
  type: ItemType;
  initial: Variant;
  back: () => void;
  place: (v: Variant) => void;
}) {
  const [variant, choose] = useState(initial);
  const item = useMemo(
    () => makeItem(type, variant, { x: 0, y: 0 }),
    [type, variant],
  );
  const [photo, setPhoto] = useState<Blob>();
  const [url, setUrl] = useState("");
  const [showPhoto, show] = useState(false);
  const [error, fail] = useState("");
  const [busy, lock] = useState(true);
  useEffect(() => {
    loadProductPhoto(type.id)
      .then(setPhoto)
      .catch(() => fail("Unable to load photo."))
      .finally(() => lock(false));
  }, [type]);
  useEffect(() => {
    const src = photo ? URL.createObjectURL(photo) : "";
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [photo]);
  async function update(file?: File) {
    lock(true);
    fail("");
    try {
      if (file) {
        if (
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 10000000
        )
          throw Error();
        const bitmap = await createImageBitmap(file);
        bitmap.close();
      }
      await saveProductPhoto(type.id, file);
      setPhoto(file);
      show(!!file);
    } catch {
      fail(
        "Could not save. Check device storage or try a JPG, PNG or WebP under 10 MB.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <div className="fv-product">
      <div className="fv-media">
        {showPhoto && url ? (
          <img src={url} alt={type.name + " reference"} />
        ) : (
          <FurniturePreview item={item} standalone />
        )}
      </div>
      <div className="fv-info">
        <button onClick={back}>← All products</button>
        <p>
          {type.collection} / {type.category}
        </p>
        <h1>{type.name}</h1>
        <strong>{price(variant)}</strong>
        <p>
          {variant.sku && "SKU " + variant.sku + " · "}
          {variant.width} × {variant.depth} mm
        </p>
        <h3>Size and finish</h3>
        {type.variants.map((v) => (
          <button
            className="fv-option"
            key={v.id}
            aria-pressed={variant === v}
            onClick={() => {
              choose(v);
              show(false);
            }}
          >
            <i style={{ background: v.color }} />
            {v.name}
            <small>
              {v.width} × {v.depth} mm
            </small>
          </button>
        ))}
        <button className="primary" onClick={() => place(variant)}>
          Place in apartment
        </button>
        {variant.photoModel ? (
          <>
            <h3>Model photos</h3>
            <p>
              Height {variant.photoModel.height} mm · Approximate reconstruction
            </p>
            <div className="fv-views">
              {variant.photoModel.views.map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt={["Front", "Right side", "Back", "Top"][i]}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            <h3>Reference photo</h3>
            <p>
              One photo per product, saved on this device only. The 3D model
              stays unchanged.
            </p>
            {photo ? (
              <>
                <button onClick={() => show(!showPhoto)}>
                  {showPhoto ? "View in 3D" : "View photo"}
                </button>
                <button disabled={busy} onClick={() => update()}>
                  Remove photo
                </button>
              </>
            ) : (
              <input
                type="file"
                aria-label="Add reference photo"
                disabled={busy}
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void update(file);
                  e.target.value = "";
                }}
              />
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </div>
  );
}

export default function FurnitureViewer({
  catalog,
  onClose,
  editor,
}: {
  catalog: ItemType[];
  onClose: () => void;
  editor: NonNullable<ReturnType<typeof startEditor>>;
}) {
  const [creating, create] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [selected, select] = useState<{ type: ItemType; initial: Variant }>();
  const [query, search] = useState("");
  const [group, filter] = useState("");
  const [category, narrow] = useState("");
  const [order, sort] = useState("");
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  useEffect(() => {
    try {
      return productImages(list.current!, catalog);
    } catch {
      setFallback(true);
    }
  }, [catalog]);
  const collection = catalog.filter((t) => !group || group === t.collection);
  const terms = query.trim().toLowerCase().split(/\s+/);
  const results = new Map<ItemType, Variant>();
  for (const t of collection) {
    if (category && t.category !== category) continue;
    const match = t.variants.find((v) =>
      terms.every((word) =>
        [t.name, t.category, v.name, v.sku]
          .join(" ")
          .toLowerCase()
          .includes(word),
      ),
    );
    if (match) results.set(t, match);
  }
  const products = [...catalog].sort((a, b) =>
    order
      ? a.name.localeCompare(b.name)
      : Number(a.collection === "Shop") - Number(b.collection === "Shop"),
  );
  return (
    <dialog
      ref={dialog}
      className="furniture-viewer"
      aria-label="Furniture viewer"
      onClose={onClose}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" && (selected || creating)) {
          create(false);
          e.preventDefault();
          select(undefined);
        }
      }}
    >
      <div className="furniture-tools">
        <a className="brand" href="#" aria-label="Forma home" title="Choose a viewer">forma</a>
        <button onClick={() => dialog.current?.close()}>
          Apartment viewer →
        </button>
      </div>
      <div ref={list} className="fv-list" hidden={!!selected || creating}>
        <button className="primary fv-add" onClick={() => create(true)}>
          + Add product
        </button>
        <h1>Furniture catalogue</h1>
        <p>Illustrative models and demo prices</p>
        <div className="fv-filters">
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search products, finishes or SKU"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label="Collection"
            value={group}
            onChange={(e) => {
              filter(e.target.value);
              narrow("");
            }}
          >
            <option value="">All collections</option>
            <option>Home</option>
            <option>Shop</option>
          </select>
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => narrow(e.target.value)}
          >
            <option value="">All categories</option>
            {[...new Set(collection.map((t) => t.category))].sort().map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Sort products"
            value={order}
            onChange={(e) => sort(e.target.value)}
          >
            <option value="">Featured</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
        <p role="status">
          {results.size} {results.size === 1 ? "product" : "products"}
        </p>
        {!results.size && (
          <button
            onClick={() => {
              search("");
              filter("");
              narrow("");
            }}
          >
            Clear search and filters
          </button>
        )}
        <div className="fv-grid">
          {products.map((type) => {
            const initial = results.get(type) ?? type.variants[0];
            return (
              <button
                key={type.id}
                hidden={!results.has(type)}
                className="fv-card"
                onClick={() => select({ type, initial })}
              >
                {fallback ? (
                  <div style={{ background: initial.color }} />
                ) : (
                  <img data-product={type.id} alt="" />
                )}
                <small>{type.category}</small>
                <b>{type.name}</b>
                <span>
                  {type.variants.length > 1 &&
                  !query.trim() &&
                  type.variants.every(
                    (v) =>
                      v.price !== undefined && v.currency === initial.currency,
                  )
                    ? "From " +
                      price(
                        type.variants.reduce((a, b) =>
                          a.price! < b.price! ? a : b,
                        ),
                      )
                    : price(initial)}
                </span>
                <div className="fv-swatches">
                  {type.variants.slice(0, 5).map((v) => (
                    <i key={v.id} style={{ background: v.color }} />
                  ))}
                  {type.variants.length > 5 && "+" + (type.variants.length - 5)}
                </div>
              </button>
            );
          })}
        </div>
      </div>
      {creating && (
        <NewProduct
          cancel={() => create(false)}
          save={async (type) => {
            await editor.addProduct(type);
            create(false);
            filter("");
            search("");
            narrow("");
            select({ type, initial: type.variants[0] });
          }}
        />
      )}
      {selected && (
        <Product
          {...selected}
          place={(v) => {
            dialog.current?.close();
            editor.placeProduct(selected.type, v);
          }}
          back={() => select(undefined)}
        />
      )}
    </dialog>
  );
}


