import { expect, it } from "vitest";
import type { Placement } from "../core/types";
import { furnitureParts } from "./furnitureParts";

const desk: Placement = {
  locationId: "d",
  kind: "desk",
  x: 1,
  y: 1,
  w: 3,
  h: 2,
  front: "left",
};

it("앞면을 돌려도 가구가 차지하는 칸을 벗어나지 않는다", () => {
  for (const p of [desk, { ...desk, w: 2, h: 3, front: "right" as const }])
    for (const b of furnitureParts(p, 3)) {
      expect(b.x).toBeGreaterThanOrEqual(p.x);
      expect(b.z).toBeGreaterThanOrEqual(p.y);
      expect(b.x + b.w).toBeLessThanOrEqual(p.x + p.w);
      expect(b.z + b.d).toBeLessThanOrEqual(p.y + p.h);
    }
});
