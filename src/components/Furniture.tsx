import { project } from "@/core/iso";
import { FURNITURE, frontOf } from "@/core/layout";
import type { Placement } from "@/core/types";

/** 바닥 x·y·w·h에 놓인, 높이 z0~z1인 상자 */
type Box = Pick<Placement, "x" | "y" | "w" | "h"> & { z0: number; z1: number };
type Point = [number, number];

const SCALE = 0.8; // 차지하는 칸보다 작게 그려 가구 사이에 여백을 둔다

export const points = (...p: Point[]) =>
  p.map((v) => v.map((n) => n.toFixed(3)).join(",")).join(" ");

/** 실제로 그리는 상자. 차지하는 칸의 가운데에 SCALE만큼 줄여 놓는다 */
export function drawnBox(p: Placement): Box {
  const [w, h] = [p.w * SCALE, p.h * SCALE];
  return {
    x: p.x + (p.w - w) / 2,
    y: p.y + (p.h - h) / 2,
    w,
    h,
    z0: 0,
    z1: FURNITURE[p.kind ?? "etc"].z,
  };
}

const grow = (b: Box, d: number, z0: number, z1: number): Box => ({
  x: b.x - d,
  y: b.y - d,
  w: b.w + d * 2,
  h: b.h + d * 2,
  z0,
  z1,
});

/** 색은 바깥의 data-color가 정한다 (globals.css). accent면 강조색 한 가지로 칠한다 */
function Cuboid({ x, y, w, h, z0, z1, accent }: Box & { accent?: boolean }) {
  const [x2, y2] = [x + w, y + h];
  return (
    <>
      <polygon
        fill={accent ? "var(--a)" : "var(--c-front)"}
        points={points(
          project(x, y2, z1),
          project(x2, y2, z1),
          project(x2, y2, z0),
          project(x, y2, z0),
        )}
      />
      <polygon
        fill={accent ? "var(--a)" : "var(--c-side)"}
        points={points(
          project(x2, y2, z1),
          project(x2, y, z1),
          project(x2, y, z0),
          project(x2, y2, z0),
        )}
      />
      <polygon
        fill={accent ? "var(--a)" : "var(--c)"}
        points={points(
          project(x, y, z1),
          project(x2, y, z1),
          project(x2, y2, z1),
          project(x, y2, z1),
        )}
      />
    </>
  );
}

/** 네 귀퉁이의 짧은 다리. 뒤에서 앞으로 그린다 */
function Legs({ b, z1 }: { b: Box; z1: number }) {
  const s = 0.12;
  return [b.y, b.y + b.h - s].flatMap((y) =>
    [b.x, b.x + b.w - s].map((x) => (
      <Cuboid key={`${x},${y}`} x={x} y={y} w={s} h={s} z0={0} z1={z1} accent />
    )),
  );
}

/** 상자 앞면에 그리는 도구. u는 화면 왼쪽→오른쪽, v는 아래→위 (0~1). left면 앞면이 왼쪽 아래 */
function face(b: Box, left: boolean) {
  const at = (u: number, v: number): Point => {
    const z = b.z0 + (b.z1 - b.z0) * v;
    return left
      ? project(b.x + b.w * u, b.y + b.h, z)
      : project(b.x + b.w, b.y + b.h * (1 - u), z);
  };
  return {
    panel: (
      u1: number,
      v1: number,
      u2: number,
      v2: number,
      fill = "var(--c)",
    ) => (
      <polygon
        fill={fill}
        points={points(at(u1, v1), at(u2, v1), at(u2, v2), at(u1, v2))}
      />
    ),
    /** 손잡이. 길이가 0에 가까우면 동그란 손잡이가 된다 */
    handle: (u1: number, v1: number, u2: number, v2: number) => (
      <polyline
        fill="none"
        stroke="var(--a)"
        strokeWidth={0.07}
        points={points(at(u1, v1), at(u2, v2))}
      />
    ),
  };
}

/** 바닥 그림자 */
export function Shadow({ p }: { p: Placement }) {
  const { x, y, w, h } = drawnBox(p);
  const d = 0.14;
  return (
    <polygon
      fill="#000"
      opacity={0.13}
      stroke="none"
      points={points(
        project(x - d, y + d),
        project(x + w, y - d / 2),
        project(x + w + d, y + h + d),
        project(x + d / 2, y + h + d * 1.6),
      )}
    />
  );
}

export function Furniture({ p }: { p: Placement }) {
  const left = frontOf(p) === "left";
  const box = drawnBox(p);
  const { z1 } = box;

  switch (p.kind) {
    case "fridge": {
      const body = { ...box, z0: 0.12 };
      const f = face(body, left);
      return (
        <>
          <Cuboid {...grow(box, -0.06, 0, 0.12)} accent />
          <Cuboid {...body} />
          {f.panel(0.04, 0.34, 0.49, 0.97)}
          {f.panel(0.51, 0.34, 0.96, 0.97)}
          {f.panel(0.04, 0.03, 0.96, 0.31)}
          {f.handle(0.43, 0.48, 0.43, 0.8)}
          {f.handle(0.57, 0.48, 0.57, 0.8)}
          {f.handle(0.3, 0.24, 0.7, 0.24)}
          {f.panel(0.14, 0.72, 0.3, 0.82, "var(--a)")}
        </>
      );
    }
    case "drawer": {
      const body = { ...box, z0: 0.16, z1: z1 - 0.1 };
      const f = face(body, left);
      return (
        <>
          <Legs b={box} z1={0.16} />
          <Cuboid {...body} />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {f.panel(0.05, i / 3 + 0.035, 0.95, i / 3 + 0.3)}
              {f.handle(0.29, i / 3 + 0.17, 0.3, i / 3 + 0.17)}
              {f.handle(0.7, i / 3 + 0.17, 0.71, i / 3 + 0.17)}
            </g>
          ))}
          <Cuboid {...grow(box, 0.05, z1 - 0.1, z1)} />
        </>
      );
    }
    case "wardrobe": {
      const body = { ...box, z0: 0.12, z1: z1 - 0.12 };
      const f = face(body, left);
      return (
        <>
          <Cuboid {...grow(box, -0.04, 0, 0.12)} accent />
          <Cuboid {...body} />
          {[0.03, 0.51].map((u) => (
            <g key={u}>
              {f.panel(u, 0.24, u + 0.46, 0.98)}
              {f.panel(u + 0.07, 0.3, u + 0.39, 0.92, "var(--c-front)")}
              {f.panel(u, 0.02, u + 0.46, 0.21)}
              {f.handle(u + 0.18, 0.12, u + 0.28, 0.12)}
            </g>
          ))}
          {f.handle(0.46, 0.52, 0.46, 0.66)}
          {f.handle(0.54, 0.52, 0.54, 0.66)}
          <Cuboid {...grow(box, 0.05, z1 - 0.12, z1)} />
        </>
      );
    }
    case "shelf": {
      const body = { ...box, z0: 0.1 };
      const f = face(body, left);
      return (
        <>
          <Cuboid {...grow(box, -0.04, 0, 0.1)} accent />
          <Cuboid {...body} />
          {[0, 1, 2].map((i) => {
            const v = i / 3 + 0.03;
            const u = i === 1 ? 0.55 : 0.12; // 가운데 칸은 책을 오른쪽에
            return (
              <g key={i}>
                {f.panel(0.07, v, 0.93, v + 0.27, "var(--c-side)")}
                {f.panel(u, v, u + 0.08, v + 0.2, "var(--a)")}
                {f.panel(u + 0.08, v, u + 0.17, v + 0.16)}
                {f.panel(u + 0.17, v, u + 0.25, v + 0.22, "var(--c-front)")}
              </g>
            );
          })}
        </>
      );
    }
    case "cabinet": {
      const body = { ...box, z0: 0.14, z1: z1 - 0.12 };
      const f = face(body, left);
      return (
        <>
          <Cuboid {...grow(box, -0.05, 0, 0.14)} accent />
          <Cuboid {...body} />
          {[0.03, 0.51].map((u) => (
            <g key={u}>
              {f.panel(u, 0.05, u + 0.46, 0.95)}
              {f.panel(u + 0.07, 0.16, u + 0.39, 0.84, "var(--c-front)")}
            </g>
          ))}
          {f.handle(0.455, 0.68, 0.455, 0.76)}
          {f.handle(0.545, 0.68, 0.545, 0.76)}
          <Cuboid {...grow(box, 0.05, z1 - 0.12, z1)} />
        </>
      );
    }
    case "desk": {
      // 안쪽 다리 + 오른쪽 서랍 + 상판
      const under = z1 - 0.12;
      const len = left ? box.w : box.h;
      const part = (from: number, to: number): Box => {
        const [a, b] = left ? [from, to] : [len - to, len - from];
        return left
          ? { ...box, x: box.x + a, w: b - a, z1: under }
          : { ...box, y: box.y + a, h: b - a, z1: under };
      };
      const leg = part(0.05, 0.17);
      const unit = part(len - Math.min(0.85, len / 2), len - 0.05);
      const f = face(unit, left);
      const pieces = [
        <Cuboid key="leg" {...leg} />,
        <g key="unit">
          <Cuboid {...unit} />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {f.panel(0.1, i / 3 + 0.04, 0.9, i / 3 + 0.3)}
              {f.handle(0.42, i / 3 + 0.17, 0.58, i / 3 + 0.17)}
            </g>
          ))}
        </g>,
      ];
      return (
        <>
          {/* 앞면이 오른쪽이면 서랍이 더 안쪽이라 먼저 그린다 */}
          {left ? pieces : pieces.reverse()}
          <Cuboid {...grow(box, 0.05, under, z1)} />
        </>
      );
    }
    default: {
      // 뚜껑 있는 상자
      const lid = z1 - 0.22;
      const f = face({ ...box, z1: lid }, left);
      return (
        <>
          <Cuboid {...box} z1={lid} />
          {f.panel(0.3, 0.3, 0.7, 0.7)}
          {f.handle(0.42, 0.5, 0.58, 0.5)}
          <Cuboid {...grow(box, 0.05, lid, z1)} />
        </>
      );
    }
  }
}
