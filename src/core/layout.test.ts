import { describe, expect, it } from "vitest";
import {
  addFurniture,
  autoPlace,
  findFreeSpot,
  fitsIn,
  guessKind,
  HOUSE,
  moveWithin,
  overlaps,
  resizeRoom,
  rotate,
} from "./layout";
import { DEFAULT_LOCATIONS } from "./location";
import type { Location, Placement } from "./types";

const room = (id: string, order = 0): Location => ({
  id,
  name: id,
  parentId: null,
  depth: 0,
  order,
});
const child = (id: string, parentId: string, depth = 1): Location => ({
  id,
  name: id,
  parentId,
  depth,
  order: 0,
});

describe("overlaps / fitsIn", () => {
  it("변만 맞붙으면 겹침이 아니다", () => {
    const a = { x: 0, y: 0, w: 2, h: 2 };
    expect(overlaps(a, { x: 2, y: 0, w: 2, h: 2 })).toBe(false);
    expect(overlaps(a, { x: 1, y: 1, w: 2, h: 2 })).toBe(true);
  });

  it("영역 밖으로 나가면 false", () => {
    expect(fitsIn({ x: 22, y: 0, w: 2, h: 2 }, HOUSE)).toBe(true);
    expect(fitsIn({ x: 23, y: 0, w: 2, h: 2 }, HOUSE)).toBe(false);
    expect(fitsIn({ x: -1, y: 0, w: 1, h: 1 }, HOUSE)).toBe(false);
  });
});

describe("findFreeSpot", () => {
  it("위→아래, 왼쪽→오른쪽 순서로 첫 빈 자리", () => {
    const taken = [{ x: 0, y: 0, w: 2, h: 1 }];
    expect(findFreeSpot(taken, { w: 1, h: 1 }, { w: 3, h: 2 })).toEqual({
      x: 2,
      y: 0,
      w: 1,
      h: 1,
    });
  });

  it("자리가 없으면 null", () => {
    expect(
      findFreeSpot(
        [{ x: 0, y: 0, w: 2, h: 2 }],
        { w: 1, h: 1 },
        { w: 2, h: 2 },
      ),
    ).toBeNull();
  });
});

describe("autoPlace", () => {
  it("기본 방 3개를 왼쪽부터 6×5로 나란히 놓는다", () => {
    expect(autoPlace(DEFAULT_LOCATIONS, [])).toEqual([
      { locationId: "room", x: 0, y: 0, w: 6, h: 5 },
      { locationId: "kitchen", x: 6, y: 0, w: 6, h: 5 },
      { locationId: "bathroom", x: 12, y: 0, w: 6, h: 5 },
    ]);
  });

  it("가구는 자기 방 안 빈 자리에 1×1 기타로, 칸(depth 2)은 놓지 않는다", () => {
    const locations = [
      room("a"),
      child("d1", "a"),
      child("d2", "a"),
      child("slot", "d1", 2),
    ];
    const layout: Placement[] = [
      { locationId: "a", x: 3, y: 3, w: 2, h: 2 },
      { locationId: "d1", x: 0, y: 0, w: 1, h: 1, kind: "drawer" },
    ];
    expect(autoPlace(locations, layout)).toEqual([
      ...layout,
      { locationId: "d2", x: 1, y: 0, w: 1, h: 1, kind: "etc" },
    ]);
  });

  it("이름으로 가구 종류와 크기를 맞추고, 자리가 좁으면 1×1로 놓는다", () => {
    expect(guessKind("1번 서랍장")).toBe("drawer");
    expect(guessKind("싱크대 하부장")).toBe("etc");

    const desk = { ...child("d", "a"), name: "책상" };
    const inRoom = (w: number, h: number) =>
      autoPlace([room("a"), desk], [{ locationId: "a", x: 0, y: 0, w, h }])[1];
    expect(inRoom(6, 5)).toMatchObject({ w: 3, h: 2, kind: "desk" });
    expect(inRoom(2, 2)).toMatchObject({ w: 1, h: 1, kind: "desk" });
  });

  it("없어진 위치와 칸의 배치는 버린다", () => {
    const locations = [room("a"), child("d1", "a"), child("slot", "d1", 2)];
    const keep: Placement = { locationId: "a", x: 0, y: 0, w: 6, h: 5 };
    const furniture: Placement = { locationId: "d1", x: 0, y: 0, w: 1, h: 1 };
    expect(
      autoPlace(locations, [
        keep,
        furniture,
        { locationId: "gone", x: 6, y: 0, w: 6, h: 5 },
        { locationId: "slot", x: 0, y: 0, w: 1, h: 1 },
      ]),
    ).toEqual([keep, furniture]);
  });

  it("집에 빈 자리가 없어도 새 방은 기본 크기로 놓는다", () => {
    const full: Placement = { locationId: "big", x: 0, y: 0, w: 24, h: 16 };
    expect(autoPlace([room("big"), room("b", 1)], [full])).toEqual([
      full,
      { locationId: "b", x: 0, y: 0, w: 6, h: 5 },
    ]);
  });

  it("바뀐 게 없으면 같은 배열을 돌려준다", () => {
    const layout = autoPlace(DEFAULT_LOCATIONS, []);
    expect(autoPlace(DEFAULT_LOCATIONS, layout)).toBe(layout);
  });
});

describe("moveWithin", () => {
  it("옮기되 방 밖으로는 나가지 않는다", () => {
    const desk = { locationId: "a", x: 0, y: 0, w: 3, h: 2 };
    const area = { w: 6, h: 5 };
    expect(moveWithin(desk, 2, 1, area)).toEqual({ ...desk, x: 2, y: 1 });
    expect(moveWithin(desk, 9, 9, area)).toEqual({ ...desk, x: 3, y: 3 });
    expect(moveWithin(desk, -4, -1, area)).toEqual(desk);
  });
});

describe("addFurniture", () => {
  const rooms = [room("a")];
  const floor = { locationId: "a", x: 0, y: 0, w: 3, h: 2 };

  it("빈 자리에 기본 크기로 놓고 그 방 아래 위치를 만든다", () => {
    const added = addFurniture(rooms, [floor], "a", "shelf", " 책장 ");
    expect(added?.location).toMatchObject({
      name: "책장",
      parentId: "a",
      depth: 1,
    });
    expect(added?.placement).toEqual({
      locationId: added?.location.id,
      x: 0,
      y: 0,
      w: 2,
      h: 1,
      kind: "shelf",
    });
  });

  it("기본 크기가 안 들어가면 1×1, 꽉 찼으면 null", () => {
    const locations = [...rooms, child("b", "a")];
    const b = { locationId: "b", x: 0, y: 0, w: 2, h: 2 };
    expect(
      addFurniture(locations, [floor, b], "a", "wardrobe", "옷장")?.placement,
    ).toMatchObject({ x: 2, y: 0, w: 1, h: 1, kind: "wardrobe" });
    expect(
      addFurniture(locations, [floor, { ...b, w: 3 }], "a", "etc", "상자"),
    ).toBeNull();
  });
});

describe("resizeRoom", () => {
  const floor = { locationId: "a", x: 20, y: 0, w: 4, h: 4 };
  const desk = { x: 0, y: 1, w: 3, h: 2 };

  it("크기를 바꾸고, 집 밖으로 나가면 좌표를 안으로 민다", () => {
    expect(resizeRoom(floor, [desk], { w: 3, h: 3 })).toMatchObject({
      x: 20,
      w: 3,
      h: 3,
    });
    expect(resizeRoom(floor, [desk], { w: 6, h: 4 })).toMatchObject({
      x: 18,
      w: 6,
    });
  });

  it("가구가 방 밖으로 나가거나 최소·최대 크기를 벗어나면 null", () => {
    expect(resizeRoom(floor, [desk], { w: 2, h: 4 })).toBeNull();
    expect(resizeRoom(floor, [], { w: 1, h: 4 })).toBeNull();
    expect(resizeRoom(floor, [], { w: 25, h: 4 })).toBeNull();
  });
});

describe("rotate", () => {
  const area = { w: 4, h: 5 };

  it("가로·세로와 앞면 방향을 바꾸고, 벽에 닿으면 안으로 민다", () => {
    const shelf: Placement = { locationId: "a", x: 0, y: 4, w: 2, h: 1 };
    const turned = rotate(shelf, area);
    expect(turned).toEqual({ ...shelf, y: 3, w: 1, h: 2, front: "right" });
    expect(turned && rotate(turned, area)).toMatchObject({
      w: 2,
      h: 1,
      front: "left",
    });
  });

  it("정사각형도 앞면이 바뀌고, 방이 좁으면 null", () => {
    const fridge: Placement = { locationId: "a", x: 0, y: 0, w: 2, h: 2 };
    expect(rotate(fridge, area)?.front).toBe("right");
    expect(rotate({ ...fridge, w: 1, h: 5 }, area)).toBeNull();
  });
});
