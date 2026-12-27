import { Vector3 } from "three";
import { expect, it } from "vitest";
import { project } from "../core/iso";
import { cameraFor } from "./room3d";

it("3D 카메라가 SVG 좌표와 같은 자리에 그린다", () => {
  const view = { x: -5, y: -4.3, w: 10.4, h: 11 };
  const camera = cameraFor(view);
  for (const [x, y, z] of [
    [0, 0, 0],
    [6, 5, 0],
    [2.5, 1, 1.8],
    [0, 5, 3.9],
  ]) {
    const [sx, sy] = project(x, y, z);
    const ndc = new Vector3(x, z, y).project(camera);
    expect(((ndc.x + 1) / 2) * view.w + view.x).toBeCloseTo(sx, 4);
    expect(((1 - ndc.y) / 2) * view.h + view.y).toBeCloseTo(sy, 4);
  }
});
