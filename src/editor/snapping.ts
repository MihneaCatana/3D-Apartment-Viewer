import { distance, project } from "../plan/model.ts";
import type { Plan, Point } from "../plan/model.ts";

type SnapOptions = {
  enabled: boolean;
  plan: Plan;
  excluded: Point[];
  threshold: number;
  tool: string;
  grid: number;
};

export function snapPoint(p: Point, options: SnapOptions): { point: Point; target: Point | null } {
  const { enabled, plan, excluded, threshold, tool, grid } = options;
  if (!enabled) return { point: p, target: null };
  const candidates = plan.walls
    .flatMap((w) => [w.a, w.b])
    .filter((q) => !excluded.some((a) => distance(a, q) < 1));
  const endpoint = candidates
    .map((q) => ({ q, d: distance(p, q) }))
    .sort((a, b) => a.d - b.d)[0];
  if (endpoint && endpoint.d < threshold) {
    return { point: { ...endpoint.q }, target: { ...endpoint.q } };
  }
  if (["wall", "room", "select"].includes(tool)) {
    const nearest = plan.walls
      .filter((w) =>
        !excluded.some((q) => distance(w.a, q) < 1) &&
        !excluded.some((q) => distance(w.b, q) < 1),
      )
      .map((w) => project(p, w))
      .sort((a, b) => distance(p, a.p) - distance(p, b.p))[0];
    if (nearest && distance(p, nearest.p) < threshold) {
      return { point: { ...nearest.p }, target: nearest.p };
    }
  }
  return { point: { x: Math.round(p.x / grid) * grid, y: Math.round(p.y / grid) * grid }, target: null };
}
