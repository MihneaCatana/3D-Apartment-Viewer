export const resolution = 64;
export type PhotoModel = {
  height: number;
  views: string[];
  masks: [string, string];
};

export function validPhotoModel(m: PhotoModel) {
  return (
    !!m &&
    Number.isInteger(m.height) &&
    m.height >= 10 &&
    m.height <= 10000 &&
    Array.isArray(m.views) &&
    m.views.length >= 2 &&
    m.views.length <= 4 &&
    m.views.every(
      (v) =>
        typeof v === "string" &&
        v.length <= 350000 &&
        /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(v),
    ) &&
    Array.isArray(m.masks) &&
    m.masks.length === 2 &&
    m.masks.every(
      (s) =>
        typeof s === "string" &&
        s.length === resolution ** 2 &&
        /^[01]+$/.test(s),
    ) &&
    blocks(m.masks).length > 0
  );
}

// Intersect the two orthographic silhouettes layer by layer. Bound the number
// of intervals so noise in a photograph cannot generate thousands of tiny parts.
function runs(mask: string, row: number) {
  const line = mask.slice(row * resolution, (row + 1) * resolution);
  const spans = Array.from(line.matchAll(/1+/g), (m) => [
    m.index!,
    m.index! + m[0].length,
  ]);
  while (spans.length > 3) {
    let best = 0;
    for (let i = 1; i < spans.length - 1; i++)
      if (spans[i + 1][0] - spans[i][1] < spans[best + 1][0] - spans[best][1])
        best = i;
    spans[best][1] = spans[best + 1][1];
    spans.splice(best + 1, 1);
  }
  return spans;
}
export function blocks([front, side]: PhotoModel["masks"]) {
  const result: {
    left: number;
    right: number;
    top: number;
    bottom: number;
    near: number;
    far: number;
  }[] = [];
  for (let y = 0; y < resolution; y++) {
    for (const [left, right] of runs(front, y))
      for (const [near, far] of runs(side, y)) {
        const prior = result
          .slice(-18)
          .find(
            (b) =>
              b.bottom === y &&
              b.left === left &&
              b.right === right &&
              b.near === near &&
              b.far === far,
          );
        if (prior) prior.bottom++;
        else result.push({ left, right, near, far, top: y, bottom: y + 1 });
      }
  }
  return result;
}
