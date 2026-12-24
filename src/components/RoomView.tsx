import Link from "next/link";
import FurnitureSheet from "@/components/FurnitureSheet";
import { countExpiry } from "@/core/expiry";
import { sortBackToFront, project } from "@/core/iso";
import { FURNITURE } from "@/core/layout";
import { getItemsInLocation, getRootId } from "@/core/location";
import type { SortKey } from "@/core/sort";
import type { FurnitureKind, Item, Location, Placement } from "@/core/types";

const WALL = 4.6; // 벽 높이 (칸)
const PAD = 0.15;
const LINE = 0.05;

type Tone = "wood" | "metal";
/** 바닥 x·y·w·h에 놓인, 높이 z0~z1인 상자 */
type Box = Pick<Placement, "x" | "y" | "w" | "h"> & { z0: number; z1: number };

const points = (...p: [number, number][]) =>
  p.map((v) => v.map((n) => n.toFixed(3)).join(",")).join(" ");

function Cuboid({ x, y, w, h, z0, z1, tone }: Box & { tone: Tone }) {
  const [x2, y2] = [x + w, y + h];
  return (
    <>
      <polygon
        fill={`var(--${tone}-front)`}
        points={points(
          project(x, y2, z1),
          project(x2, y2, z1),
          project(x2, y2, z0),
          project(x, y2, z0),
        )}
      />
      <polygon
        fill={`var(--${tone}-side)`}
        points={points(
          project(x2, y2, z1),
          project(x2, y, z1),
          project(x2, y, z0),
          project(x2, y2, z0),
        )}
      />
      <polygon
        fill={`var(--${tone}-top)`}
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

/** 상자 앞면 위의 점. u는 화면 왼쪽→오른쪽, v는 아래→위 (0~1). 앞면은 긴 쪽 */
function frontOf(b: Box, wide: boolean) {
  return (u: number, v: number) => {
    const z = b.z0 + (b.z1 - b.z0) * v;
    return wide
      ? project(b.x + b.w * u, b.y + b.h, z)
      : project(b.x + b.w, b.y + b.h * (1 - u), z);
  };
}

function Furniture({ p }: { p: Placement }) {
  const kind: FurnitureKind = p.kind ?? "etc";
  const wide = p.w >= p.h;
  const box: Box = { ...p, z0: 0, z1: FURNITURE[kind].z };
  const at = frontOf(box, wide);
  const line = (u1: number, v1: number, u2: number, v2: number) => (
    <polyline fill="none" points={points(at(u1, v1), at(u2, v2))} />
  );
  const panel = (
    u1: number,
    v1: number,
    u2: number,
    v2: number,
    fill = "none",
  ) => (
    <polygon
      fill={fill}
      points={points(at(u1, v1), at(u2, v1), at(u2, v2), at(u1, v2))}
    />
  );

  switch (kind) {
    case "fridge":
      return (
        <>
          <Cuboid {...box} tone="metal" />
          {line(0, 0.62, 1, 0.62)}
          {line(0.14, 0.7, 0.14, 0.86)}
          {line(0.14, 0.36, 0.14, 0.54)}
        </>
      );
    case "drawer":
      return (
        <>
          <Cuboid {...box} tone="wood" />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {panel(0.06, i / 3 + 0.05, 0.94, i / 3 + 0.29)}
              {line(0.4, i / 3 + 0.17, 0.6, i / 3 + 0.17)}
            </g>
          ))}
        </>
      );
    case "wardrobe":
    case "cabinet":
      return (
        <>
          <Cuboid {...box} tone="wood" />
          {panel(0.05, 0.06, 0.49, 0.94)}
          {panel(0.51, 0.06, 0.95, 0.94)}
          {line(0.44, 0.42, 0.44, 0.58)}
          {line(0.56, 0.42, 0.56, 0.58)}
        </>
      );
    case "shelf":
      return (
        <>
          <Cuboid {...box} tone="wood" />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              {panel(0.07, i / 3 + 0.04, 0.93, i / 3 + 0.3, "var(--wood-side)")}
            </g>
          ))}
        </>
      );
    case "desk": {
      // 왼쪽(안쪽) 다리판 + 오른쪽 서랍 + 상판
      const under = box.z1 - 0.18;
      const part = (from: number, to: number): Box =>
        wide
          ? { ...box, x: p.x + from, w: to - from, z1: under }
          : { ...box, y: p.y + from, h: to - from, z1: under };
      const len = wide ? p.w : p.h;
      const unit = part(len - Math.min(1, len / 2), len);
      const f = frontOf(unit, wide);
      return (
        <>
          <Cuboid {...part(0, 0.15)} tone="wood" />
          <Cuboid {...unit} tone="wood" />
          {[1, 2].map((i) => (
            <polyline
              key={i}
              fill="none"
              points={points(f(0, i / 3), f(1, i / 3))}
            />
          ))}
          <Cuboid {...box} z0={under} tone="wood" />
        </>
      );
    }
    default:
      return (
        <>
          <Cuboid {...box} tone="metal" />
          {line(0.35, 0.5, 0.65, 0.5)}
        </>
      );
  }
}

/** 방 하나를 비스듬히 내려다본 그림 (008). 위쪽 탭으로 방을 바꾸고, 가구를 누르면 그 가구로 들어간다 */
export default function RoomView({
  locations,
  layout,
  items,
  roomId,
  openId,
  sort,
}: {
  locations: Location[];
  layout: Placement[];
  items: Item[];
  roomId: string | null;
  openId: string | null; // 상세 창을 열 가구·칸. 있으면 그 방을 보여준다
  sort: SortKey;
}) {
  const byId = new Map(locations.map((l) => [l.id, l]));
  const rooms = locations
    .filter((l) => l.parentId === null)
    .sort((a, b) => a.order - b.order);
  const open = openId ? byId.get(openId) : undefined;
  const shownId = open ? getRootId(locations, open.id) : roomId;
  const current = rooms.find((r) => r.id === shownId) ?? rooms[0];
  if (!current)
    return (
      <p className="p-4 text-muted">
        방이 없습니다. 설정 › 위치 관리에서 방을 추가하세요.
      </p>
    );

  const today = new Date().toLocaleDateString("sv-SE"); // 로컬 YYYY-MM-DD
  const floor = layout.find((p) => p.locationId === current.id);
  const furniture = sortBackToFront(
    layout.filter((p) => byId.get(p.locationId)?.parentId === current.id),
  );

  return (
    <>
      <nav aria-label="방" className="flex gap-2 overflow-x-auto px-4 pt-3">
        {rooms.map((r) => {
          const selected = r.id === current.id;
          return (
            <Link
              key={r.id}
              replace
              href={`/?room=${r.id}`}
              aria-current={selected ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm ${
                selected
                  ? "border-primary bg-primary font-semibold text-on-primary"
                  : "border-line-strong"
              }`}
            >
              {selected && "✓ "}
              {r.name}
            </Link>
          );
        })}
      </nav>
      {floor && (
        <RoomPicture
          name={current.name}
          floor={floor}
          furniture={furniture}
          nameOf={(id) => byId.get(id)?.name ?? ""}
          expiryOf={(id) =>
            countExpiry(getItemsInLocation(items, locations, id), today)
          }
        />
      )}
      {furniture.length === 0 && (
        <p className="px-4 pb-2 text-muted">
          가구가 없습니다. 설정 › 위치 관리에서 &lsquo;{current.name}&rsquo;에
          하위 위치를 추가하면 여기에 보입니다.
        </p>
      )}
      <div className="px-4 pb-4">
        <Link
          href={`/room/?loc=${current.id}`}
          className="flex min-h-11 items-center justify-center rounded-lg border border-line-strong font-semibold"
        >
          {current.name} 전체 목록
        </Link>
      </div>
      {open?.parentId && (
        <FurnitureSheet
          open={open}
          locations={locations}
          items={items}
          layout={layout}
          sort={sort}
        />
      )}
    </>
  );
}

function RoomPicture({
  name,
  floor,
  furniture,
  nameOf,
  expiryOf,
}: {
  name: string;
  floor: Placement;
  furniture: Placement[];
  nameOf: (id: string) => string;
  expiryOf: (id: string) => ReturnType<typeof countExpiry>;
}) {
  const { w, h } = floor;
  const [right] = project(w, 0);
  const [left] = project(0, h);
  const [, bottom] = project(w, h);
  const width = right - left + PAD * 2;
  const height = bottom + WALL + PAD * 2;
  // 375px 화면(그림 폭 343px) 기준 1px이 몇 칸인지. 방 크기와 상관없이 글자 12px, 터치 44px을 지킨다
  const px = width / 343;

  // 이름은 가구 윗면에, 유통기한이 지난 재고 수는 그 아랫줄에 쓴다. 앞쪽 가구부터 자리를 잡고, 겹치면 뒤쪽 이름을 한 줄씩 위로 올린다
  const labels: {
    id: string;
    text: string;
    warning: string | null;
    x: number;
    y: number;
    w: number;
    h: number;
  }[] = [];
  for (const p of [...furniture].reverse()) {
    const full = nameOf(p.locationId);
    const text = full.length > 8 ? `${full.slice(0, 7)}…` : full;
    const [x, top] = project(
      p.x + p.w / 2,
      p.y + p.h / 2,
      FURNITURE[p.kind ?? "etc"].z,
    );
    const { expired } = expiryOf(p.locationId);
    const warning = expired ? `⚠ 지남 ${expired}` : null;
    const w = Math.max(text.length, warning?.length ?? 0) * 12 * px;
    const h = (warning ? 30 : 15) * px;
    let y = top;
    const hits = (l: (typeof labels)[number]) =>
      y < l.y + l.h &&
      l.y < y + h &&
      Math.abs(l.x - x) < (l.w + w) / 2 + 4 * px;
    while (labels.some(hits)) y -= 5 * px;
    labels.push({ id: p.locationId, text, warning, x, y, w, h });
  }

  return (
    <svg
      role="group"
      aria-label={`${name} 그림`}
      viewBox={`${left - PAD} ${-WALL - PAD} ${width} ${height}`}
      className="max-h-[75dvh] w-full overflow-visible p-4"
      stroke="var(--ink)"
      strokeWidth={LINE}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <polygon
        fill="var(--wall-left)"
        points={points(
          project(0, h, WALL),
          project(0, 0, WALL),
          project(0, 0),
          project(0, h),
        )}
      />
      <polygon
        fill="var(--wall-right)"
        points={points(
          project(0, 0, WALL),
          project(w, 0, WALL),
          project(w, 0),
          project(0, 0),
        )}
      />
      <polygon
        fill="var(--floor)"
        points={points(
          project(0, 0),
          project(w, 0),
          project(w, h),
          project(0, h),
        )}
      />
      {furniture.map((p) => {
        const z = FURNITURE[p.kind ?? "etc"].z;
        const [cx, cy] = project(p.x + p.w / 2, p.y + p.h / 2, z / 2);
        const min = 44 * px;
        const { expired, soon } = expiryOf(p.locationId);
        return (
          <Link
            key={p.locationId}
            href={`/?open=${p.locationId}`}
            scroll={false}
            aria-label={[
              nameOf(p.locationId),
              expired && `유통기한 지남 ${expired}`,
              soon && `유통기한 임박 ${soon}`,
            ]
              .filter(Boolean)
              .join(", ")}
          >
            {/* 큰 방에서 작은 가구도 44px로 눌리게 하는 투명한 영역 */}
            {project(p.w, 0)[0] - project(0, p.h)[0] < min && (
              <rect
                x={cx - min / 2}
                y={cy - min / 2}
                width={min}
                height={min}
                fill="transparent"
                stroke="none"
              />
            )}
            <Furniture p={p} />
          </Link>
        );
      })}
      {/* 이름은 다른 가구에 가리지 않게 맨 위에 그린다 */}
      <g
        aria-hidden
        pointerEvents="none"
        fill="var(--fg)"
        stroke="var(--bg)"
        strokeWidth={4 * px}
        fontSize={12 * px}
        fontWeight={600}
        textAnchor="middle"
        style={{ paintOrder: "stroke" }}
      >
        {labels.map((l) => (
          <text key={l.id} x={l.x} y={l.y + 4 * px}>
            {l.text}
            {l.warning && (
              <tspan x={l.x} dy={15 * px} fill="var(--danger)">
                {l.warning}
              </tspan>
            )}
          </text>
        ))}
      </g>
      {/* 임박한 재고가 있으면 가구 윗면 오른쪽 모서리에 작은 ! */}
      <g aria-hidden pointerEvents="none">
        {furniture
          .filter((p) => expiryOf(p.locationId).soon)
          .map((p) => {
            const [x, y] = project(
              p.x + p.w,
              p.y,
              FURNITURE[p.kind ?? "etc"].z,
            );
            return (
              <g key={p.locationId}>
                <circle
                  cx={x}
                  cy={y}
                  r={8 * px}
                  fill="var(--warn-soft)"
                  stroke="var(--warn)"
                  strokeWidth={1.5 * px}
                />
                <text
                  x={x}
                  y={y + 4 * px}
                  fill="var(--warn)"
                  stroke="none"
                  fontSize={12 * px}
                  fontWeight={700}
                  textAnchor="middle"
                >
                  !
                </text>
              </g>
            );
          })}
      </g>
    </svg>
  );
}
