import { createLocation, flattenTree, removeLocation } from "./location";
import type {
  FurnitureColor,
  FurnitureKind,
  Item,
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
  fridge: { name: "냉장고", w: 2, h: 2, z: 3.1 },
  drawer: { name: "서랍장", w: 2, h: 1, z: 1.8 },
  wardrobe: { name: "옷장", w: 3, h: 1, z: 3.3 },
  shelf: { name: "선반", w: 2, h: 1, z: 2.8 },
  cabinet: { name: "수납장", w: 2, h: 1, z: 1.5 },
  desk: { name: "책상", w: 3, h: 2, z: 1.4 },
  etc: { name: "기타", w: 1, h: 1, z: 0.8 },
};

/** 가구를 처음 나누는 단 수와, 나눌 수 있는 최대 단 수 */
export const DEFAULT_SLOTS = 2;
export const MAX_SLOTS = 10;

/** 가구 색 이름. 실제 색은 furnitureParts.ts의 SKIN */
export const FURNITURE_COLORS: Record<FurnitureColor, string> = {
  white: "화이트",
  black: "블랙",
  wood: "우드",
  pink: "핑크",
  mint: "민트",
  sky: "하늘",
};

/** 가구 색. 고르지 않았으면 나무색, 냉장고는 흰색 (009) */
export const colorOf = (p: Placement): FurnitureColor =>
  p.color ?? (p.kind === "fridge" ? "white" : "wood");

const SCALE = 0.9; // 차지하는 칸보다 작게 그려 가구 사이에 여백을 둔다

/** 실제로 그리는 상자. 차지하는 칸의 가운데에 SCALE만큼 줄여 놓는다. z1은 높이 */
export function drawnBox(p: Placement): Rect & { z1: number } {
  const [w, h] = [p.w * SCALE, p.h * SCALE];
  return {
    x: p.x + (p.w - w) / 2,
    y: p.y + (p.h - h) / 2,
    w,
    h,
    z1: FURNITURE[p.kind ?? "etc"].z,
  };
}

/** 위치 이름에 가구 이름이 들어 있으면 그 종류 ("서랍장1" → 서랍장). 없으면 기타 */
export const guessKind = (name: string): FurnitureKind =>
  (Object.keys(FURNITURE) as FurnitureKind[]).find((k) =>
    name.includes(FURNITURE[k].name),
  ) ?? "etc";

/** 새 가구의 기본 이름: 서랍장1, 서랍장2 … 번호 없는 "서랍장"이 있으면 2부터 */
export function nextName(names: string[], kind: FurnitureKind): string {
  const base = FURNITURE[kind].name;
  let n = names.includes(base) ? 2 : 1;
  while (names.includes(`${base}${n}`)) n++;
  return `${base}${n}`;
}

/** 가구의 칸이 count개가 되도록 뒤에 더할 칸. 이름은 쓰지 않은 가장 작은 번호 */
export function newSlots(
  locations: Location[],
  id: string,
  count: number,
): Location[] {
  const all = [...locations];
  const slots = () => all.filter((l) => l.parentId === id);
  while (slots().length < count) {
    const names = slots().map((l) => l.name);
    let n = 1;
    while (names.includes(String(n))) n++;
    all.push(createLocation(all, String(n), id));
  }
  return all.slice(locations.length);
}

/** 가구를 count단으로 나눈다. 줄일 때는 뒤 칸부터 없애고, 그 칸에 재고가 있으면 null */
export function setSlotCount(
  locations: Location[],
  items: Item[],
  id: string,
  count: number,
): Location[] | null {
  let next: Location[] | null = locations;
  for (const slot of flattenTree(locations, id).slice(count))
    next = next && removeLocation(next, items, slot.id);
  return next && [...next, ...newSlots(next, id, count)];
}

/**
 * 이전 데이터를 새 이름·칸 규칙(008)으로 한 번 바꾼다. id는 그대로라 재고는 영향이 없다.
 * - 가구 "1번 서랍장" → "서랍장1"
 * - 칸 "윗서랍·가운데 서랍·아랫서랍" → 순서대로 "1·2·3". 직접 지은 다른 이름은 그대로
 * - 칸이 없는 가구는 기본 단 수로 나눈다
 */
export function upgradeLocations(locations: Location[]): Location[] {
  const rename = (l: Location): string => {
    const siblings = flattenTree(locations, l.parentId).filter(
      (s) => s.depth === l.depth,
    );
    let name = l.name;
    if (l.depth === 1) name = name.replace(/^(\d+)번\s*(\D.*)$/, "$2$1");
    if (l.depth === 2 && SLOT_POSITION.test(name))
      name = String(siblings.findIndex((s) => s.id === l.id) + 1);
    return siblings.some((s) => s.name === name) ? l.name : name;
  };
  const renamed = locations.map((l) => ({ ...l, name: rename(l) }));
  return [
    ...renamed,
    ...renamed
      .filter((l) => l.depth === 1 && !renamed.some((s) => s.parentId === l.id))
      .flatMap((l) => newSlots(renamed, l.id, DEFAULT_SLOTS)),
  ];
}
// "위생용품"처럼 위로 시작하는 다른 이름은 걸리지 않게 끝까지 맞춘다
const SLOT_POSITION =
  /^(맨\s*)?(위|윗|위쪽|가운데|중간|아래|아랫|아래쪽)\s*(서랍|칸|단|선반)?$/;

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
 * 방의 빈 자리에 새 가구를 놓는다. 가구가 곧 위치라 위치도 칸과 함께 만든다 (007).
 * 기본 크기가 안 들어가면 1×1로, 그것도 안 되면 null
 */
export function addFurniture(
  locations: Location[],
  layout: Placement[],
  roomId: string,
  kind: FurnitureKind,
  name: string,
): { added: Location[]; placement: Placement } | null {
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
  return {
    added: [location, ...newSlots([location], location.id, DEFAULT_SLOTS)],
    placement: { locationId: location.id, ...spot, kind },
  };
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
