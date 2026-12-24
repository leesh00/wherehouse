import type { Placement } from "./types";

type Rect = Pick<Placement, "x" | "y" | "w" | "h">;

const COS30 = Math.sqrt(3) / 2;

/**
 * 격자 좌표(칸)를 비스듬히 내려다본 화면 좌표로 바꾼다 (008).
 * x는 오른쪽 아래, y는 왼쪽 아래, z(높이)는 위로 간다. 원점은 방의 안쪽 모서리
 */
export const project = (x: number, y: number, z = 0): [number, number] => [
  (x - y) * COS30,
  (x + y) / 2 - z,
];

/** project의 반대. 화면에서 움직인 만큼이 바닥에서 몇 칸인지 */
export const unproject = (sx: number, sy: number): [number, number] => [
  sy + sx / (2 * COS30),
  sy - sx / (2 * COS30),
];

/** a가 b보다 뒤(안쪽)에 있어 먼저 그려야 하는지. 화면에서 좌우로 비켜난 둘은 순서가 상관없다 */
const isBehind = (a: Rect, b: Rect) =>
  (a.x + a.w <= b.x || a.y + a.h <= b.y) &&
  !(b.x + b.w <= a.x || b.y + b.h <= a.y);

/** 뒤에서 앞으로 그릴 순서. 좌표 합으로 정렬하면 긴 가구에서 앞뒤가 뒤집혀 하나씩 비교한다 */
export function sortBackToFront<T extends Rect>(rects: T[]): T[] {
  const rest = [...rects];
  const result: T[] = [];
  while (rest.length) {
    const i = rest.findIndex((r) => !rest.some((o) => isBehind(o, r)));
    // 가구끼리 겹쳐 순서를 정할 수 없으면(-1) 남은 것 중 첫 번째
    result.push(...rest.splice(Math.max(i, 0), 1));
  }
  return result;
}
