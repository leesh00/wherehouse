import { describe, expect, it } from "vitest";
import { project, sortBackToFront, unproject } from "./iso";

describe("project", () => {
  it("x는 오른쪽 아래, y는 왼쪽 아래, z는 위로 간다", () => {
    expect(project(0, 0)).toEqual([0, 0]);
    const [xx, xy] = project(2, 0);
    const [yx, yy] = project(0, 2);
    expect(xx).toBeGreaterThan(0);
    expect(yx).toBeCloseTo(-xx);
    expect([xy, yy]).toEqual([1, 1]);
    expect(project(0, 0, 3)).toEqual([0, -3]);
  });
});

describe("sortBackToFront", () => {
  const ids = (r: { id: string }[]) => r.map((v) => v.id).join("");

  it("안쪽 가구부터 그린다", () => {
    const back = { id: "a", x: 0, y: 0, w: 1, h: 1 };
    const mid = { id: "b", x: 0, y: 1, w: 1, h: 1 };
    const front = { id: "c", x: 1, y: 2, w: 1, h: 1 };
    expect(ids(sortBackToFront([front, mid, back]))).toBe("abc");
  });

  it("긴 가구의 뒤에 있는 작은 가구를 먼저 그린다", () => {
    // 좌표 합은 small(5)이 long(1)보다 크지만, small은 long보다 안쪽이다
    const long = { id: "L", x: 0, y: 1, w: 6, h: 1 };
    const small = { id: "S", x: 5, y: 0, w: 1, h: 1 };
    expect(ids(sortBackToFront([long, small]))).toBe("SL");
  });

  it("겹친 가구가 있어도 모두 돌려준다", () => {
    const r = { x: 0, y: 0, w: 2, h: 2 };
    const list = [
      { id: "a", ...r },
      { id: "b", ...r },
    ];
    expect(sortBackToFront(list)).toHaveLength(2);
  });
});

describe("unproject", () => {
  it("project의 반대", () => {
    const [x, y] = unproject(...project(3, -2));
    expect(x).toBeCloseTo(3);
    expect(y).toBeCloseTo(-2);
  });
});
