import { resolution as n } from "../../plan/items/photo-model.ts";

export async function readPhoto(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10000000
  )
    throw Error("Use JPG, PNG or WebP up to 10 MB per view.");
  const image = await createImageBitmap(file);
  const c = document.createElement("canvas");
  const scale = Math.min(1, 768 / Math.max(image.width, image.height));
  c.width = Math.max(1, Math.round(image.width * scale));
  c.height = Math.max(1, Math.round(image.height * scale));
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(image, 0, 0, c.width, c.height);
  image.close();
  return c;
}

export function projectPhoto(source: HTMLCanvasElement, tolerance: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(source, 0, 0, 256, 256);
  const pixels = ctx.getImageData(0, 0, 256, 256).data;
  const bg = [0, 1, 2].map(
    (channel) =>
      [0, 255, 65280, 65535]
        .map((i) => pixels[i * 4 + channel])
        .sort((a, b) => a - b)[1],
  );
  const foreground = (i: number) =>
    !tolerance ||
    Math.hypot(
      pixels[i] - bg[0],
      pixels[i + 1] - bg[1],
      pixels[i + 2] - bg[2],
    ) > tolerance;
  let left = 256,
    right = 0,
    top = 256,
    bottom = 0;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      if (!foreground((y * 256 + x) * 4)) continue;
      left = Math.min(x, left);
      right = Math.max(right, x + 1);
      top = Math.min(y, top);
      bottom = Math.max(bottom, y + 1);
    }
  if (right <= left || bottom <= top)
    throw Error(
      "No outline found. Lower background removal or use a contrasting background.",
    );
  const w = right - left,
    h = bottom - top;
  let mask = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let hits = 0;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          if (
            foreground(
              (Math.floor(top + ((y + (j + 0.5) / 4) * h) / n) * 256 +
                Math.floor(left + ((x + (i + 0.5) / 4) * w) / n)) *
                4,
            )
          )
            hits++;
      mask += hits >= 7 ? "1" : "0";
    }
  c.width = c.height = 448;
  ctx.drawImage(
    source,
    (left * source.width) / 256,
    (top * source.height) / 256,
    (w * source.width) / 256,
    (h * source.height) / 256,
    0,
    0,
    448,
    448,
  );
  const view = c.toDataURL("image/jpeg", 0.84);
  return { view, mask };
}
