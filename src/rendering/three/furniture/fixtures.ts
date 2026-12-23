import * as T from "three";
import type { Builder } from "./parts.ts";
export const toilet: Builder = ({
  g,
  w,
  d,
  oval,
  ceramic,
  bowl,
  add,
  rb,
  chrome,
}) => {
  oval(g, w * 0.65, 0.37, d * 0.56, 0, 0.185, d * 0.08, ceramic);
  bowl(g, w * 0.92, d * 0.7, 0.35, ceramic);
  const seat = add(
    g,
    new T.TorusGeometry(1, 0.11, 12, 56),
    ceramic,
    0,
    0.445,
    d * 0.07,
  );
  seat.rotation.x = -Math.PI / 2;
  seat.scale.set(w * 0.405, d * 0.29, 0.15);
  rb(w * 0.87, 0.58, d * 0.24, 0, 0.4, -d * 0.34, ceramic, 0.045);
  rb(w * 0.89, 0.035, d * 0.26, 0, 0.71, -d * 0.34, ceramic, 0.015);
  rb(0.07, 0.008, 0.04, 0, 0.731, -d * 0.34, chrome);
};
export const basin: Builder = ({ g, w, d, rb, ceramic, bowl, tap }) => {
  rb(w * 0.33, 0.78, d * 0.38, 0, 0.39, 0, ceramic, 0.055);
  bowl(g, w * 0.96, d * 0.92, 0.78, ceramic);
  tap(0.83);
};
export const bath: Builder = ({ g, w, d, add, ceramic, tap }) => {
  // A hollow inner bowl and broad ceramic rim, rather than a filled blue rectangle.
  const profile = [
    [0, 0],
    [0.25, 0],
    [0.4, 0.04],
    [0.49, 0.4],
    [0.5, 0.51],
    [0.47, 0.53],
    [0.44, 0.49],
    [0.37, 0.12],
    [0.22, 0.09],
    [0, 0.09],
  ].map(([x, y]) => new T.Vector2(x, y));
  const tub = add(g, new T.LatheGeometry(profile, 64), ceramic, 0, 0, 0);
  tub.scale.set(w, 1, d);
  tap(0.51, -d * 0.47);
};

export const shower: Builder = ({ rb, w, d, ceramic, chrome, material }) => {
  rb(w, 0.08, d, 0, 0.04, 0, ceramic);
  const glass = material("#a9ccd0", "glass");
  rb(w, 1.9, 0.012, 0, 1.03, -d / 2 + 0.009, glass, 0.003);
  rb(0.012, 1.9, d, -w / 2 + 0.009, 1.03, 0, glass, 0.003);
  for (const x of [-1, 1])
    rb(0.024, 1.92, 0.024, x * (w / 2 - 0.014), 1.04, -d / 2 + 0.015, chrome);
  rb(0.024, 1.92, 0.024, -w / 2 + 0.014, 1.04, d / 2 - 0.014, chrome);
  rb(0.027, 1.55, 0.027, 0, 1.22, -d * 0.45, chrome);
  rb(0.027, 0.027, d * 0.31, 0, 1.99, -d * 0.31, chrome);
  rb(0.22, 0.03, 0.22, 0, 1.97, -d * 0.16, chrome);
  rb(0.25, 0.049, 0.07, 0, 1, -d * 0.45, chrome);
  rb(0.12, 0.008, 0.12, 0, 0.081, 0, chrome);
};
