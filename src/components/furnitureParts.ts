import { project } from "../core/iso";
import { colorOf, drawnBox, frontOf } from "../core/layout";
import type { FurnitureColor, Placement } from "../core/types";

/** 가구를 이루는 상자 하나. 방 안 좌표이고 y가 높이, r은 모서리를 둥글리는 정도 */
export type Part = {
  color: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  r?: number;
};

/**
 * 가구를 화면에서 본 모양. 상자마다 겉모양(육각형)을 이어 붙인 SVG 경로라 책상 다리 사이는 비어 있다.
 * 누르는 영역과 테두리에 쓴다. top은 가장 위에 있는 점
 */
export function silhouette(parts: Part[]) {
  const shapes = parts.map(({ x, y, z, w, h, d }) => [
    project(x, z, y + h),
    project(x + w, z, y + h),
    project(x + w, z, y),
    project(x + w, z + d, y),
    project(x, z + d, y),
    project(x, z + d, y + h),
  ]);
  return {
    path: shapes
      .map(
        (s) => `M${s.map((v) => v.map((n) => n.toFixed(3)).join()).join("L")}Z`,
      )
      .join(""),
    top: shapes.flat().reduce((a, b) => (b[1] < a[1] ? b : a)),
  };
}

/** 가구 색: 몸체 · 윗판과 문 · 다리와 받침 · 손잡이 · 윗판 위에 쓰는 글자. 3D 그림, 상세 창, 색 고르기 단추가 함께 쓴다 */
export const SKIN: Record<
  FurnitureColor,
  { body: string; top: string; dark: string; knob: string; ink: string }
> = {
  white: {
    body: "#e9e4da",
    top: "#faf7f0",
    dark: "#4a443d",
    knob: "#4a443d",
    ink: "#2b2320",
  },
  black: {
    body: "#47474d",
    top: "#5b5b62",
    dark: "#2c2c30",
    knob: "#e6dfd0",
    ink: "#ffffff",
  },
  wood: {
    body: "#bb8c64",
    top: "#cfa57c",
    dark: "#946a4a",
    knob: "#efe4d0",
    ink: "#2b2320",
  },
  pink: {
    body: "#e3aebb",
    top: "#f3c8d2",
    dark: "#946a4a",
    knob: "#fbf3ea",
    ink: "#2b2320",
  },
  mint: {
    body: "#9cc7b2",
    top: "#bbdccb",
    dark: "#946a4a",
    knob: "#fbf3ea",
    ink: "#2b2320",
  },
  sky: {
    body: "#9dbcd8",
    top: "#bfd6ea",
    dark: "#946a4a",
    knob: "#fbf3ea",
    ink: "#2b2320",
  },
};
const GAP = "#5d4433"; // 문·서랍 사이 틈
const BOOKS = ["#5f7148", "#fbf6ea", "#c96f4a", "#d9a441", "#8aa3b5"];

/** slots는 나눈 단 수. 서랍장·책상의 서랍과 선반의 단 수가 된다 */
export function furnitureParts(p: Placement, slots: number): Part[] {
  const n = Math.max(1, slots);
  const { x, y, w, h, z1: H } = drawnBox(p);
  const left = frontOf(p) === "left";
  // 앞면이 왼쪽 아래를 보게 만들고, 오른쪽 아래면 90도 돌려 놓는다. L은 앞면 폭, D는 깊이
  const [L, D] = left ? [w, h] : [h, w];
  const parts: Part[] = [];
  const box = (
    color: string,
    bx: number,
    by: number,
    bz: number,
    bw: number,
    bh: number,
    bd: number,
    r?: number,
  ) =>
    parts.push(
      left
        ? { color, x: x + bx, y: by, z: y + bz, w: bw, h: bh, d: bd, r }
        : {
            color,
            x: x + bz,
            y: by,
            z: y + L - bx - bw,
            w: bd,
            h: bh,
            d: bw,
            r,
          },
    );
  const { body, top, dark, knob } = SKIN[colorOf(p)];
  const gap = colorOf(p) === "black" ? "#1d1d20" : GAP;

  const legs = (height: number, s = 0.13) => {
    for (const lx of [0.04, L - s - 0.04])
      for (const lz of [0.04, D - s - 0.04])
        box(dark, lx, 0, lz, s, height, s, 0.03);
  };
  /** 앞면에 서랍 count개. 틈이 보이게 뒤에 어두운 판을 댄다 */
  const drawers = (
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    count: number,
  ) => {
    box(gap, dx, dy, D - 0.1, dw, dh, 0.04, 0.01);
    const each = dh / count;
    const s = Math.min(0.025, each * 0.1); // 틈
    const grip = Math.min(0.42, dw * 0.4);
    const thick = Math.min(0.07, each * 0.35);
    for (let i = 0; i < count; i++) {
      const at = dy + i * each;
      box(top, dx + 0.025, at + s, D - 0.1, dw - 0.05, each - s * 2, 0.08);
      box(
        knob,
        dx + (dw - grip) / 2,
        at + (each - thick) / 2,
        D - 0.04,
        grip,
        thick,
        0.07,
      );
    }
  };
  /** 앞면에 여닫이문. 테두리가 도드라지고 손잡이는 두 문이 만나는 쪽 */
  const doors = (dx: number, dy: number, dw: number, dh: number) => {
    box(gap, dx, dy, D - 0.12, dw, dh, 0.04, 0.01);
    const n = Math.max(1, Math.round(dw / 1.1));
    const each = dw / n;
    const s = Math.min(0.13, each / 5); // 문틀 폭
    for (let i = 0; i < n; i++) {
      const [u, v, uw, vh] = [
        dx + i * each + 0.02,
        dy + 0.02,
        each - 0.04,
        dh - 0.04,
      ];
      box(body, u + 0.02, v + 0.02, D - 0.11, uw - 0.04, vh - 0.04, 0.05, 0.01);
      for (const a of [u, u + uw - s])
        box(top, a, v, D - 0.11, s, vh, 0.09, 0.02);
      for (const b of [v, v + vh - s])
        box(top, u + s - 0.02, b, D - 0.11, uw - s * 2 + 0.04, s, 0.09, 0.02);
      const grip = Math.min(0.4, vh * 0.25);
      box(
        knob,
        i % 2 ? u + s / 2 - 0.03 : u + uw - s / 2 - 0.03,
        v + (vh - grip) / 2,
        D - 0.03,
        0.06,
        grip,
        0.06,
      );
    }
  };

  switch (p.kind) {
    case "fridge": {
      box(dark, 0.08, 0, 0.08, L - 0.16, 0.12, D - 0.2);
      box(body, 0, 0.1, 0, L, H - 0.1, D - 0.1, 0.08);
      box(gap, 0.04, 0.16, D - 0.12, L - 0.08, H - 0.24, 0.05, 0.01);
      const cut = 0.1 + (H - 0.1) * 0.34;
      box(top, 0, 0.12, D - 0.09, L, cut - 0.14, 0.09, 0.04);
      const half = L / 2 - 0.012;
      for (const dx of [0, L - half])
        box(top, dx, cut, D - 0.09, half, H - cut, 0.09, 0.04);
      const tall = (H - cut) * 0.45;
      for (const dx of [L / 2 - 0.17, L / 2 + 0.1])
        box(knob, dx, cut + (H - cut) * 0.22, D - 0.01, 0.07, tall, 0.07);
      box(knob, L * 0.28, cut - 0.24, D - 0.01, L * 0.44, 0.07, 0.07);
      break;
    }
    case "drawer":
      legs(0.24);
      box(body, 0, 0.2, 0, L, H - 0.3, D - 0.06);
      box(top, -0.04, H - 0.12, -0.02, L + 0.08, 0.12, D + 0.04);
      drawers(0.07, 0.27, L - 0.14, H - 0.45, n);
      break;
    case "wardrobe":
      box(dark, 0.05, 0, 0.05, L - 0.1, 0.14, D - 0.12);
      box(body, 0, 0.12, 0, L, H - 0.24, D - 0.08);
      box(top, -0.05, H - 0.14, -0.02, L + 0.1, 0.14, D + 0.06);
      drawers(0.06, 0.18, L - 0.12, 0.55, 1);
      doors(0.06, 0.76, L - 0.12, H - 0.96);
      break;
    case "shelf": {
      const s = 0.1;
      box(body, 0, 0, 0, L, H, 0.06, 0.02); // 뒤판
      for (const a of [0, L - s]) box(top, a, 0, 0, s, H, D);
      const each = (H - s) / n;
      for (let i = 0; i <= n; i++)
        box(top, 0.02, i * each, 0, L - 0.04, s, D - 0.02);
      // 책. 칸마다 다른 쪽에 모아 꽂는다
      for (let i = 0; i < n; i++) {
        const room = L - s * 2 - 0.1;
        const count = Math.min(Math.floor((room * 0.65) / 0.12), 7);
        const from = i % 2 ? L - s - 0.05 - count * 0.12 : s + 0.05;
        for (let b = 0; b < count; b++)
          box(
            BOOKS[(b + i * 2) % BOOKS.length],
            from + b * 0.12,
            i * each + s,
            D * 0.3,
            0.11,
            Math.min(each - s, 0.65) * (0.65 + ((b * 3 + i) % 4) * 0.08),
            D * 0.55,
            0.015,
          );
      }
      break;
    }
    case "cabinet":
      legs(0.22);
      box(body, 0, 0.18, 0, L, H - 0.28, D - 0.08);
      box(top, -0.04, H - 0.12, -0.02, L + 0.08, 0.12, D + 0.05);
      doors(0.06, 0.24, L - 0.12, H - 0.42);
      break;
    case "desk": {
      const under = H - 0.12;
      const unit = Math.min(1, L * 0.45); // 서랍 쪽 폭
      box(top, 0, under, 0, L, 0.12, D, 0.04);
      for (const lz of [0.06, D - 0.2])
        box(body, 0.06, 0, lz, 0.14, under, 0.14, 0.03);
      box(body, 0.1, under - 0.22, 0.09, L - unit - 0.1, 0.22, 0.06, 0.02);
      box(body, L - unit, 0.08, 0.05, unit - 0.05, under - 0.08, D - 0.15);
      drawers(L - unit + 0.05, 0.13, unit - 0.15, under - 0.18, n);
      break;
    }
    default: {
      // 뚜껑 있는 상자
      const lid = H - 0.2;
      box(body, 0.03, 0, 0.03, L - 0.06, lid, D - 0.08, 0.05);
      box(top, 0, lid, 0, L, 0.2, D, 0.05);
      box(knob, L / 2 - 0.16, lid * 0.55, D - 0.07, 0.32, 0.08, 0.05);
    }
  }
  return parts;
}
