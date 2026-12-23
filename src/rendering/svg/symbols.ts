import type { Appearance, Point } from "../../plan/model.ts";

const safeId = (id: string) =>
  "finish-" +
  Array.from(id)
    .map((c) => c.codePointAt(0)!.toString(16))
    .join("-");
const tone = (hex: string, amount: number) =>
  "#" +
  [1, 3, 5]
    .map((k) => {
      const v = parseInt(hex.slice(k, k + 2), 16);
      return Math.round(v + (amount > 0 ? 255 - v : v) * amount)
        .toString(16)
        .padStart(2, "0");
    })
    .join("");

export const defaultOutline = (color: string) => tone(color, -0.42);
export const defaultAccent = (shape: string) =>
  ["rug", "round-rug", "print", "clock", "plant", "floor-lamp", "armchair", "island"].includes(shape)
    ? "#e8e1d4"
    : ["sofa", "chair", "bed"].includes(shape)
      ? "#eee6d8"
      : "#8b7760";

/** Normalized top-view furniture scales to its exact planning footprint. */
export function renderSymbol(
  shape: string,
  w: number,
  d: number,
  color: string,
  footprint?: Point[],
  appearance: Appearance = {},
  instanceId = "preview",
) {
  const a = appearance,
    id = safeId(instanceId),
    material = a.material || "plain",
    accent = a.accentColor || defaultAccent(shape),
    outline = a.outlineColor || defaultOutline(color),
    count = a.detailCount || (shape === "sofa" ? 3 : shape === "shelf" ? 4 : 2),
    stroke = Math.max(0.35, Math.min(0.85, 800 / Math.max(w, d)));
  const gradient = (name: string, c: string) =>
    `<linearGradient id="${id}-${name}" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="${tone(c, 0.15)}"/><stop offset=".42" stop-color="${tone(c, 0.04)}"/><stop offset="1" stop-color="${tone(c, -0.1)}"/></linearGradient>`;
  let texture = "";
  if (material === "fabric")
    texture =
      '<path d="M0 1h4M1 0v4M3 0v4M0 3h4" stroke="#3e443e" stroke-opacity=".045" stroke-width=".25"/>';
  if (material === "wood")
    texture =
      '<path d="M2 0C-1 16 6 28 2 48M8 0C4 18 12 30 8 48M11 0C8 14 15 30 11 48" fill="none" stroke="#5b4130" stroke-opacity=".12" stroke-width=".35"/>';
  if (material === "stone")
    texture =
      '<path d="M-5 2C6 5 8 15 22 18S26 28 42 35M2 27C12 20 24 34 36 30" fill="none" stroke="#6d736e" stroke-opacity=".11" stroke-width=".4"/>';
  if (material === "metal")
    texture =
      '<path d="M0 1h12M0 3h12M0 5h12" stroke="white" stroke-opacity=".13" stroke-width=".25"/>';
  const tile =
    material === "fabric"
      ? [4, 4]
      : material === "wood"
        ? [14, 48]
        : material === "stone"
          ? [36, 36]
          : [12, 6];
  let defs = `<defs>${gradient("body", color)}${gradient("accent", accent)}${gradient("frame", tone(color, -0.1))}${gradient("top", a.topColor || color)}${gradient("front", a.frontColor || accent)}${gradient("hardware", a.hardwareColor || "#a8aaa5")}`;
  if (texture)
    defs += `<pattern id="${id}" width="${tile[0]}" height="${tile[1]}" patternUnits="userSpaceOnUse">${texture}</pattern>`;
  defs += "</defs>";
  const path = (p: string, fill = "body", extra = "") =>
    `<path d="${p}" fill="${fill === "none" ? "none" : fill.startsWith("#") ? fill : `url(#${id}-${fill})`}" ${extra}/>${texture && fill === "body" ? `<path d="${p}" fill="url(#${id})" stroke="none"/>` : ""}`;
  const line = (p: string, opacity = 0.4) =>
    `<path d="${p}" fill="none" stroke-opacity="${opacity}" stroke-width="${stroke * 0.65}"/>`;
  const rounded = (x: number, y: number, b: number, h: number, r: number) =>
    `M${x + r} ${y}H${x + b - r}Q${x + b} ${y} ${x + b} ${y + r}V${y + h - r}Q${x + b} ${y + h} ${x + b - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
  const box = (
    x: number,
    y: number,
    b: number,
    h: number,
    r: number,
    fill = "body",
  ) => path(rounded(x, y, b, h, r), fill);
  // Bowed edges and fine inset piping distinguish upholstery from a cabinet panel.
  const cushion = (
    x: number,
    y: number,
    b: number,
    h: number,
    fill = "body",
    seam = true,
  ) => {
    const r = Math.min(b * 0.16, h * 0.17, 3.2),
      p = `M${x + r} ${y}Q${x + b / 2} ${y - 0.7} ${x + b - r} ${y}Q${x + b} ${y} ${x + b} ${y + r}Q${x + b + 0.7} ${y + h / 2} ${x + b} ${y + h - r}Q${x + b} ${y + h} ${x + b - r} ${y + h}Q${x + b / 2} ${y + h + 0.7} ${x + r} ${y + h}Q${x} ${y + h} ${x} ${y + h - r}Q${x - 0.7} ${y + h / 2} ${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`;
    return (
      path(p, fill) +
      (seam && b > 8 && h > 9
        ? `<path d="${rounded(x + 1.3, y + 1.3, b - 2.6, h - 2.6, Math.max(0.5, r - 0.6))}" fill="none" stroke-width="${stroke * 0.35}" stroke-opacity=".24"/>`
        : "")
    );
  };
  const ellipse = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    fill = "body",
  ) =>
    path(
      `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0`,
      fill,
    );
  let s = "";
  if (shape === "armchair") {
    s =
      box(1, 1, 98, 97, 11, "frame") +
      cushion(14, 24, 72, 74) +
      cushion(1, 1, 98, 23) +
      cushion(1, 16, 15, 81) +
      cushion(84, 16, 15, 81) +
      cushion(25, 21, 50, 17, "accent");
  } else if (shape === "ottoman" || shape === "bench") {
    s = box(1, 1, 98, 98, 8, "frame") + cushion(1, 1, 98, 98);
    for (const x of [25, 50, 75])
      for (const y of [30, 70]) s += ellipse(x, y, 1.1, 1.6, "frame");
  } else if (["round-dining", "bar-stool", "side-table"].includes(shape)) {
    s = ellipse(50, 50, 49, 49, "frame") + ellipse(50, 49, 47, 47);
    if (shape === "bar-stool") s += ellipse(50, 49, 43, 43);
  } else if (shape === "swivel-chair") {
    for (let n = 0; n < 5; n++) {
      const a = (2 * Math.PI * n) / 5;
      s += ellipse(
        50 + 40 * Math.sin(a),
        50 + 40 * Math.cos(a),
        5,
        5,
        "#394342",
      );
    }
    s +=
      cushion(10, 14, 80, 78) +
      box(12, 2, 76, 15, 7, "frame") +
      box(2, 26, 10, 52, 5, "#394342") +
      box(88, 26, 10, 52, 5, "#394342");
  } else if (shape === "coffee-table" || shape === "console") {
    s = box(0, 0, 100, 100, 5) + line(rounded(2, 4, 96, 92, 4));
    if (shape === "console") s += line("M50 88V100M0 88H100");
  } else if (shape === "bookcase") {
    s = box(1, 1, 98, 98, 2, "frame") + box(4, 8, 92, 85, 1, "accent");
    for (let n = 0; n < 10; n++)
      s += box(
        6 + 6 * n,
        16,
        5.8,
        64 + (n % 3) * 4,
        1,
        ["#96543c", "#d6c499", "#456259"][n % 3],
      );
  } else if (
    [
      "tv-unit",
      "nightstand",
      "dresser",
      "sideboard",
      "shoe-cabinet",
      "island",
    ].includes(shape)
  ) {
    s =
      box(0, 0, 100, 100, 2, "frame") +
      box(1, 1, 98, 89, 2, shape === "island" ? "accent" : "body");
    const doors =
      shape === "dresser"
        ? 2
        : ["nightstand", "shoe-cabinet"].includes(shape)
          ? 1
          : 3;
    for (let n = 0; n < doors; n++) {
      const width = 98 / doors;
      s +=
        box(1 + n * width, 90, width, 8, 1) +
        box(1 + (n + 0.34) * width, 96, width * 0.32, 3, 1, "hardware");
    }
    if (shape === "tv-unit")
      s +=
        box(33, 24, 34, 47, 2, "#394342") + box(10, 41, 80, 12, 2, "#192731");
  } else if (shape === "rug") {
    const n = a.detailCount || 3;
    s =
      box(0, 0, 100, 100, 1) +
      box(3, 4, 94, 92, 1, "accent") +
      box(5, 6, 90, 88, 1);
    for (let k = 0; k < n; k++) {
      const x = 50 + 82 * ((k + 0.5) / n - 0.5),
        r = 40 / n;
      s +=
        path(`M${x} 18 l${r} 32 -${r} 32 -${r} -32Z`, "accent") +
        path(`M${x} 28 l${r * 0.7} 22 -${r * 0.7} 22 -${r * 0.7} -22Z`);
    }
  } else if (shape === "round-rug") {
    s = ellipse(50, 50, 50, 50);
    const n = a.detailCount || 3;
    for (let k = 0; k < n; k++) {
      const r = 46 - (16 * k) / n;
      s +=
        ellipse(50, 50, r, r, "accent") +
        ellipse(50, 50, r - 4.5 / n, r - 4.5 / n);
    }
  } else if (shape === "plant") {
    s = ellipse(50, 50, 24, 24, "accent");
    for (let k = 0; k < (a.detailCount || 8); k++)
      s +=
        '<g transform="rotate(' +
        k * 137 +
        ' 50 50)">' +
        path("M50 50Q28 27 50 1Q72 27 50 50Z") +
        line("M50 50V7") +
        "</g>";
  } else if (shape === "floor-lamp") {
    s =
      ellipse(50, 50, 50, 50) +
      ellipse(50, 50, 38, 38, "accent") +
      ellipse(50, 50, 9, 9);
  } else if (shape === "print" || shape === "clock") {
    s = box(0, 0, 100, 100, 2) + box(4, 32, 92, 30, 1, "accent");
  } else if (shape === "sofa") {
    const chaise = a.form === "chaise-left" || a.form === "chaise-right",
      front = chaise ? 65 : 97;
    const shell = chaise
      ? "M7 2H93Q98 2 98 9V58Q98 65 91 65H37V91Q37 98 30 98H8Q2 98 2 91V10Q2 2 7 2Z"
      : rounded(2, 2, 96, 96, 7);
    s = path(shell, "frame");
    const backW = 76 / count;
    for (let k = 0; k < count; k++)
      s += cushion(12 + k * backW, 5, backW - 1.1, 19, "body", false);
    if (chaise && count === 1)
      s += path(
        "M15 26H86Q89 26 89 30V52Q89 57 85 57H34V87Q34 92 29 92H16Q12 92 12 87V30Q12 26 15 26Z",
      );
    else
      for (let k = 0; k < count; k++) {
        const long = chaise && k === 0,
          seatW = chaise ? (long ? 22 : 53 / (count - 1)) : 76 / count,
          sx = chaise
            ? long
              ? 12
              : 36 + ((k - 1) * 53) / (count - 1)
            : 12 + (k * 76) / count;
        s += cushion(sx, 26, seatW - 1.2, long ? 65 : front - 33);
      }
    s +=
      cushion(3.4, 18, 7.5, 75, "body", false) +
      cushion(89.2, 18, 7.5, front - 22, "body", false);
    s += `<g transform="translate(14 24) rotate(-12 6 6)">${cushion(0, 0, 11, 14, "accent", false)}${line("M2 3Q5 5 3 11M8 3Q6 7 8 12", 0.18)}</g>`;
    if (a.form === "chaise-right")
      s = `<g transform="translate(100 0) scale(-1 1)">${s}</g>`;
  } else if (shape === "bed") {
    s =
      box(4, 2, 92, 96, 5, "frame") +
      box(2, 1, 96, 7, 3, "accent") +
      box(7, 10, 86, 85, 5, "body");
    if (a.headboard === "tufted")
      for (let x = 17; x < 90; x += 13)
        s += ellipse(x, 4.5, 1.1, 1.1, "#ffffff");
    if (a.headboard === "channel")
      for (let x = 16; x < 90; x += 13) s += line(`M${x} 2v5`, 0.55);
    for (let k = 0; k < count; k++) {
      const pw = 76 / count - 2;
      s += `<g transform="rotate(${k % 2 ? 3 : -3} ${12 + (k * 76) / count + pw / 2} 22)">${cushion(12 + (k * 76) / count, 13, pw, 18, "accent")}${line(`M${15 + (k * 76) / count} 17q3 5 0 10`, 0.15)}</g>`;
    }
    s += path("M8 35Q28 33 49 36T92 35L93 87Q93 94 87 94H13Q7 94 7 88Z");
    s += path("M8 35Q30 32 50 35T92 35L91 42Q72 39 52 42T8 41Z", "accent");
    s += line(
      "M11 43Q27 41 42 44M55 43Q73 40 88 43M12 51Q10 67 14 78M87 50Q90 69 86 81",
      0.23,
    );
    s += path("M8 78Q25 76 45 79T92 78L92 89Q74 87 52 90T8 89Z", "accent");
    s += line("M13 81Q34 79 50 82T87 81M13 86Q34 84 50 87T87 86", 0.16);
  } else if (shape === "chair") {
    s = path("M9 11Q50 -4 91 11L89 32Q50 20 11 32Z", "accent");
    s += path("M16 28Q50 22 84 28L91 81Q91 94 78 96H22Q9 94 9 81Z", "frame");
    s += path("M20 30Q50 25 80 30L85 78Q87 89 76 90H24Q13 89 15 78Z");
    s += line("M23 33Q50 29 77 33M20 76Q18 85 27 86H73Q82 85 80 76", 0.25);
  } else if (shape === "table") {
    const oval = a.form === "ellipse",
      r = a.form === "rounded" ? 22 : 8;
    s = oval ? ellipse(50, 51, 48, 47, "frame") : box(2, 3, 96, 95, r, "frame");
    s += oval ? ellipse(50, 49, 47, 46) : box(3, 1, 94, 94, r);
    s += oval
      ? `<path d="M10 33A42 39 0 0 1 83 20" fill="none" stroke="white" stroke-opacity=".45" stroke-width=".7"/>`
      : line(`M${4 + r} 4H${96 - r}`, 0.22);
  } else if (shape === "toilet") {
    s =
      box(13, 2, 74, 23, 7, "body") +
      path("M20 21Q50 13 80 21L84 57Q82 95 50 98Q18 95 16 57Z", "body");
    s += path("M26 35Q50 26 74 35L76 57Q74 84 50 87Q26 84 24 57Z", "accent");
    s +=
      path("M31 40Q50 34 69 40L70 57Q69 77 50 79Q31 77 30 57Z", "#f7f6f0") +
      ellipse(50, 11, 3, 2, "#a8aaa5");
  } else if (shape === "shower") {
    s = box(2, 2, 96, 96, 4, "frame") + box(5, 5, 90, 90, 3, "body");
    s +=
      line("M10 10H90V90H10Z", 0.5) +
      ellipse(50, 50, 4, 4, "accent") +
      line("M12 14L43 44M88 14L57 44M12 86L43 56M88 86L57 56", 0.16);
    s += box(8, 8, 84, 4, 1, "accent");
  } else if (shape === "bathtub") {
    s = box(2, 3, 96, 94, 28, "frame") + box(3, 3, 94, 91, 26, "body");
    s += path(
      "M24 15H76Q91 15 91 32V65Q91 82 76 82H24Q9 82 9 65V32Q9 15 24 15Z",
      "accent",
    );
    s +=
      path(
        "M26 22H74Q84 22 84 34V62Q84 74 74 74H26Q16 74 16 62V34Q16 22 26 22Z",
        "#f7f6f0",
      ) +
      ellipse(68, 48, 3, 5, "#a8aaa5") +
      box(46, 5, 8, 12, 2, "#a8aaa5");
  } else if (shape === "basin") {
    s = box(2, 3, 96, 94, 8, "frame") + box(3, 3, 94, 91, 7, "body");
    s += path(
      "M16 26Q50 19 84 26Q90 35 85 66Q82 80 50 82Q18 80 15 66Q10 35 16 26Z",
      "accent",
    );
    s +=
      path(
        "M22 32Q50 27 78 32Q83 41 79 62Q77 73 50 75Q23 73 21 62Q17 41 22 32Z",
        "#f7f6f0",
      ) +
      ellipse(50, 62, 3, 3, "#a8aaa5") +
      box(47, 10, 6, 20, 2, "#a8aaa5");
  } else if (shape === "hob" || shape === "oven") {
    s = box(2, 2, 96, 96, 6, "frame") + box(5, 5, 90, 90, 4, "body");
    for (const [cx, cy, r] of [
      [29, 29, 15],
      [70, 29, 12],
      [29, 70, 12],
      [70, 70, 15],
    ])
      s +=
        ellipse(cx, cy, r, r, "#4d5654") +
        `<circle cx="${cx}" cy="${cy}" r="${r * 0.68}" fill="none" stroke="#c7cfcc" stroke-opacity=".45" stroke-width="1"/>`;
    if (shape === "oven") s += box(18, 91, 64, 4, 1, "accent");
  } else if (shape === "dishwasher") {
    s =
      box(2, 2, 96, 96, 3, "frame") +
      box(4, 3, 92, 85, 2, "body") +
      box(4, 88, 92, 8, 1, "accent") +
      box(29, 91, 42, 2, 1, "frame");
  } else if (shape === "corner") {
    s =
      path("M3 3H97V39H40V97H3Z", "frame") +
      path("M5 5H95V35H36V95H5Z", "body");
    s +=
      line("M37 7V35M7 36H35", 0.4) +
      box(8, 90, 22, 4, 1, "accent") +
      box(70, 30, 22, 4, 1, "accent");
  } else if (shape === "bath") {
    s = box(2, 2, 96, 96, 12, "frame") + box(3, 2, 94, 93, 11, "body");
    s += path(
      "M18 27Q50 18 82 27Q90 36 85 66Q82 81 50 83Q18 81 15 66Q10 36 18 27Z",
      "accent",
    );
    s += path(
      "M23 32Q50 25 77 32Q83 40 79 63Q77 75 50 77Q23 75 21 63Q17 40 23 32Z",
      "#f3f2eb",
    );
    s +=
      ellipse(50, 64, 3, 3, "#aaa99f") +
      box(47, 12, 6, 18, 2, "#a8aaa5") +
      line("M49 14V27", 0.4);
  } else if (shape === "rack") {
    s =
      box(5, 12, 7, 76, 3, "accent") +
      box(88, 12, 7, 76, 3, "accent") +
      box(9, 46, 82, 4, 2, "frame");
    for (let k = 0; k < count; k++) {
      const cx = 16 + ((k + 0.5) * 68) / count,
        bw = Math.min(3, 16 / count);
      // Overhead sections: hanger planes cross the rail; no front-elevation shirt silhouettes.
      s += `<g transform="translate(${cx} 0)">${path(`M-${bw * 0.4} 22Q-${bw * 1.3} 36 -${bw * 0.6} 49Q-${bw * 1.4} 65 -${bw * 0.5} 77L${bw * 0.7} 77Q${bw * 1.5} 64 ${bw * 0.6} 49Q${bw * 1.3} 34 ${bw * 0.5} 22Z`, k % 2 ? "body" : "accent")}${line("M0 26Q-1 49 0 73", 0.3)}</g>`;
    }
    s += box(10, 46, 80, 1.4, 0.6, "frame");
  } else if (shape === "shelf") {
    s = box(1, 1, 98, 98, 2, "frame") + box(4, 5, 92, 90, 1, "accent");
    for (let k = 0; k < count; k++) {
      const bx = 5 + (k * 90) / count,
        bw = 90 / count;
      s += box(bx, 10, bw - 1, 79, 1);
      for (let j = 0; j < 3; j++)
        s += box(
          bx + 2 + (j * (bw - 5)) / 3,
          22 + (j % 2) * 5,
          (bw - 7) / 3,
          49 - (j % 2) * 5,
          0.6,
          j % 2 ? "accent" : "frame",
        );
    }
    s += box(3, 90, 94, 6, 1, "frame");
  } else if (["cabinet", "counter", "fridge"].includes(shape)) {
    s = box(2, 2, 96, 96, 3, "frame") + box(3, 2, 94, 89, 2);
    if (shape === "fridge")
      s +=
        box(7, 8, 86, 64, 2, "accent") + line("M9 13H91M9 19H91M9 25H91", 0.23);
    for (let k = 0; k < count; k++) {
      const bx = 4 + (k * 92) / count,
        bw = 92 / count;
      s +=
        box(bx, 89, bw - 0.8, 7, 1, "accent") +
        box(bx + bw * 0.28, 94, bw * 0.44, 2.2, 1, "frame");
    }
    s += line("M5 5H95", 0.22);
  } else if (shape === "bin") {
    s =
      ellipse(50, 50, 48, 48, "frame") +
      ellipse(50, 49, 44, 44, "accent") +
      ellipse(50, 49, 36, 37);
    s += line(
      "M19 30Q50 13 81 30M16 40Q50 23 84 40M16 52Q50 35 84 52M20 65Q50 49 80 65M28 78Q50 66 72 78",
      0.25,
    );
  } else if (shape === "polygon") {
    const pts = footprint || [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 0.6 },
      { x: 0.5, y: 1 },
      { x: 0, y: 1 },
    ];
    s = path(`M${pts.map((p) => `${p.x * 100} ${p.y * 100}`).join("L")}Z`);
  } else if (
    a.form === "ellipse" ||
    (shape === "ellipse" && a.form !== "rounded")
  )
    s = ellipse(50, 50, 49, 49);
  else s = box(1, 1, 98, 98, a.form === "rounded" ? 20 : 2);
  if (a.fixture && ["counter", "cabinet"].includes(shape)) {
    if (a.fixture === "hob") {
      s += box(12, 12, 76, 65, 5, "#59615e");
      for (const [cx, cy, r] of [
        [32, 29, 11],
        [67, 29, 9],
        [32, 60, 9],
        [67, 60, 11],
      ])
        s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#dce0da" stroke-width="1.2"/><circle cx="${cx}" cy="${cy}" r="${r * 0.7}" fill="none" stroke="#dce0da" stroke-opacity=".5" stroke-width=".7"/>`;
    } else {
      s +=
        box(12, 10, 76, 70, 8, "accent") +
        path(
          "M22 25Q50 18 78 25Q83 31 80 59Q78 70 50 72Q22 70 20 59Q17 31 22 25Z",
          "#f2f3ef",
        ) +
        ellipse(50, 58, 3, 3, "#a8aaa5") +
        box(47, 11, 6, 17, 2, "#a8aaa5");
    }
  }
  return (
    defs +
    `<g data-material="${material}"${a.mirrored ? ' transform="scale(-1 1)"' : ""}><g data-furniture="${shape}" transform="translate(${-w / 2} ${-d / 2}) scale(${w / 100} ${d / 100})" stroke="${outline}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${s}</g></g>`
  );
}
