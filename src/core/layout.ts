import { createLocation, flattenTree } from "./location";
import type {
  FurnitureColor,
  FurnitureKind,
  Location,
  Placement,
} from "./types";

type Size = { w: number; h: number };
type Rect = Pick<Placement, "x" | "y" | "w" | "h">;

/** 집 전체 격자 (1칸 = 50cm, 12m × 8m) */
export const HOUSE: Size = { w: 24, h: 16 };
export const ROOM_SIZE: Size = { w: 6, h: 5 };
export const ROOM_MIN = 2;

/** w·h는 바닥에서 차지하는 칸, z는 그림의 높이(칸) */
export const FURNITURE: Record<
  FurnitureKind,
  Size & { name: string; z: number }
> = {
  fridge: { name: "냉장고", w: 2, h: 2, z: 2.7 },
  drawer: { name: "서랍장", w: 2, h: 1, z: 1.4 },
  wardrobe: { name: "옷장", w: 3, h: 1, z: 3 },
  shelf: { name: "선반", w: 2, h: 1, z: 2.4 },
  cabinet: { name: "수납장", w: 2, h: 1, z: 1.3 },
  desk: { name: "책상", w: 3, h: 2, z: 1.2 },
  etc: { name: "기타", w: 1, h: 1, z: 0.75 },
};

/** 가구 색 이름. 실제 색은 globals.css의 data-color */
export const FURNITURE_COLORS: Record<FurnitureColor, string> = {
  white: "화이트",
  black: "블랙",
  wood: "우드",
  pink: "핑크",
  mint: "민트",
  sky: "하늘",
};

/** 위치 이름에 가구 이름이 들어 있으면 그 종류 ("1번 서랍장" → 서랍장). 없으면 기타 */
export const guessKind = (name: string): FurnitureKind =>
  (Object.keys(FURNITURE) as FurnitureKind[]).find((k) =>
    name.includes(FURNITURE[k].name),
  ) ?? "etc";

/** 겹치면 true. 변만 맞붙는 것은 겹침이 아니다 */
export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** 영역 안에 완전히 들어가는지 */
export const fitsIn = (r: Rect, area: Size) =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= area.w && r.y + r.h <= area.h;

/** 영역 밖으로 나가지 않게 (x, y)로 옮긴다. 겹치는지는 overlaps로 따로 본다 */
export const moveWithin = <T extends Rect>(
  r: T,
  x: number,
  y: number,
  area: Size,
): T => ({
  ...r,
  x: Math.max(0, Math.min(x, area.w - r.w)),
  y: Math.max(0, Math.min(y, area.h - r.h)),
});

/** 가구 앞면이 보이는 쪽 */
export const frontOf = (p: Placement): "left" | "right" =>
  p.front ?? (p.w >= p.h ? "left" : "right");

/** 앞면을 다른 쪽으로 90도 돌린다. 방이 좁아 돌릴 수 없으면 null */
export function rotate(p: Placement, area: Size): Placement | null {
  if (p.h > area.w || p.w > area.h) return null;
  const front: Placement["front"] = frontOf(p) === "left" ? "right" : "left";
  return moveWithin({ ...p, w: p.h, h: p.w, front }, p.x, p.y, area);
}

/** 방 크기를 바꾼다. 줄여서 가구가 방 밖으로 나가면 null */
export function resizeRoom(
  floor: Placement,
  furniture: Rect[],
  { w, h }: Size,
): Placement | null {
  if (w < ROOM_MIN || h < ROOM_MIN || w > HOUSE.w || h > HOUSE.h) return null;
  if (!furniture.every((f) => fitsIn(f, { w, h }))) return null;
  return moveWithin({ ...floor, w, h }, floor.x, floor.y, HOUSE);
}

/** 위→아래, 왼쪽→오른쪽으로 훑어 처음 들어가는 빈 자리. 없으면 null */
export function findFreeSpot(
  taken: Rect[],
  size: Size,
  area: Size,
): Rect | null {
  for (let y = 0; y + size.h <= area.h; y++) {
    for (let x = 0; x + size.w <= area.w; x++) {
      const r = { x, y, w: size.w, h: size.h };
      if (!taken.some((t) => overlaps(r, t))) return r;
    }
  }
  return null;
}

/**
 * 방의 빈 자리에 새 가구를 놓는다. 가구가 곧 위치라 위치도 함께 만든다 (007).
 * 기본 크기가 안 들어가면 1×1로, 그것도 안 되면 null
 */
export function addFurniture(
  locations: Location[],
  layout: Placement[],
  roomId: string,
  kind: FurnitureKind,
  name: string,
): { location: Location; placement: Placement } | null {
  const floor = layout.find((p) => p.locationId === roomId);
  if (!floor) return null;
  const inRoom = new Set(
    locations.filter((l) => l.parentId === roomId).map((l) => l.id),
  );
  const taken = layout.filter((p) => inRoom.has(p.locationId));
  const spot =
    findFreeSpot(taken, FURNITURE[kind], floor) ??
    findFreeSpot(taken, FURNITURE.etc, floor);
  if (!spot) return null;
  const location = createLocation(locations, name, roomId);
  return { location, placement: { locationId: location.id, ...spot, kind } };
}

/**
 * 위치 목록과 배치를 맞춘다.
 * - 없어진 위치, 가구 안 칸(depth 2)의 배치는 버린다
 * - 배치 없는 방은 집 안 빈 자리에 기본 크기로(빈 자리가 없으면 다른 방과 겹쳐서),
 *   배치 없는 가구는 이름으로 종류를 맞춰 자기 방 안 빈 자리에 기본 크기(안 되면 1×1)로 놓는다
 * - 방에 자리가 없는 가구는 놓지 않는다 (꾸미기에서 자리를 비우면 놓인다)
 * 바뀐 것이 없으면 받은 배열을 그대로 돌려준다
 */
export function autoPlace(
  locations: Location[],
  layout: Placement[],
): Placement[] {
  const byId = new Map(locations.map((l) => [l.id, l]));
  const kept = layout.filter((p) => (byId.get(p.locationId)?.depth ?? 2) < 2);
  const placed = new Set(kept.map((p) => p.locationId));
  const result = [...kept];

  for (const loc of flattenTree(locations)) {
    if (loc.depth > 1 || placed.has(loc.id)) continue;
    const area =
      loc.depth === 0
        ? HOUSE
        : result.find((p) => p.locationId === loc.parentId);
    if (!area) continue; // 부모 방이 놓이지 못함
    const siblings = result.filter(
      (p) => byId.get(p.locationId)?.parentId === loc.parentId,
    );
    const kind = guessKind(loc.name);
    const sizes =
      loc.depth === 0 ? [ROOM_SIZE] : [FURNITURE[kind], FURNITURE.etc];
    let spot: Rect | null = null;
    for (const s of sizes) if ((spot = findFreeSpot(siblings, s, area))) break;
    // 방의 집 안 좌표는 화면에 쓰지 않으므로(008) 다른 방과 겹쳐도 된다
    if (loc.depth === 0) spot ??= { x: 0, y: 0, ...ROOM_SIZE };
    if (!spot) continue;
    result.push(
      loc.depth === 0
        ? { locationId: loc.id, ...spot }
        : { locationId: loc.id, ...spot, kind },
    );
  }

  return result.length === layout.length && kept.length === layout.length
    ? layout
    : result;
}
