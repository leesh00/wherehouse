"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AddFurniture,
  FurnitureEditor,
  RoomSize,
} from "@/components/DecoratePanel";
import FurnitureSheet from "@/components/FurnitureSheet";
import { countExpiry } from "@/core/expiry";
import { project, sortBackToFront, unproject } from "@/core/iso";
import {
  FURNITURE,
  frontOf,
  moveWithin,
  overlaps,
  resizeRoom,
  rotate,
} from "@/core/layout";
import { getItemsInLocation, getRootId } from "@/core/location";
import type { SortKey } from "@/core/sort";
import type { FurnitureKind, Item, Location, Placement } from "@/core/types";
import type { Edit } from "@/hooks/useDecorate";

const WALL = 4.6; // 벽 높이 (칸)
const PAD = 0.15;
const LINE = 0.05;
const OVERLAP = "다른 가구와 겹쳐서 놓을 수 없습니다.";
// 브라우저 기본 초점 테두리는 viewBox 배율만큼 커져 그림을 덮으므로 끄고, 바깥 테두리를 굵게 한다
const FOCUS = "group outline-none";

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

/** 상자 앞면 위의 점. u는 화면 왼쪽→오른쪽, v는 아래→위 (0~1). wide면 앞면이 왼쪽 아래 */
function facePoint(b: Box, wide: boolean) {
  return (u: number, v: number) => {
    const z = b.z0 + (b.z1 - b.z0) * v;
    return wide
      ? project(b.x + b.w * u, b.y + b.h, z)
      : project(b.x + b.w, b.y + b.h * (1 - u), z);
  };
}

function Furniture({ p }: { p: Placement }) {
  const kind: FurnitureKind = p.kind ?? "etc";
  const wide = frontOf(p) === "left";
  const box: Box = { ...p, z0: 0, z1: FURNITURE[kind].z };
  const at = facePoint(box, wide);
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
      const f = facePoint(unit, wide);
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
  onDecorate,
  edit,
}: {
  locations: Location[];
  layout: Placement[];
  items: Item[];
  roomId: string | null;
  openId: string | null; // 상세 창을 열 가구·칸. 있으면 그 방을 보여준다
  sort: SortKey;
  onDecorate: () => void; // 꾸미기 시작
  edit: Edit | null; // 있으면 꾸미기 중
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
  const furniture = layout.filter(
    (p) => byId.get(p.locationId)?.parentId === current.id,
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
          key={current.id}
          edit={edit}
          name={current.name}
          floor={floor}
          furniture={furniture}
          nameOf={(id) => byId.get(id)?.name ?? ""}
          expiryOf={(id) =>
            countExpiry(getItemsInLocation(items, locations, id), today)
          }
        />
      )}
      {!edit && furniture.length === 0 && (
        <p className="px-4 pb-2 text-muted">
          가구가 없습니다. &lsquo;꾸미기&rsquo;에서 가구를 추가하세요.
        </p>
      )}
      {!edit && (
        <div className="flex gap-2 px-4 pb-4">
          <Link
            href={`/room/?loc=${current.id}`}
            className="flex min-h-11 flex-1 items-center justify-center rounded-lg border border-line-strong font-semibold"
          >
            {current.name} 전체 목록
          </Link>
          {floor && (
            <button
              type="button"
              onClick={onDecorate}
              className="min-h-11 rounded-lg border border-line-strong px-4 font-semibold"
            >
              꾸미기
            </button>
          )}
        </div>
      )}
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
  furniture: placed,
  nameOf,
  expiryOf,
  edit,
}: {
  name: string;
  floor: Placement;
  furniture: Placement[];
  nameOf: (id: string) => string;
  expiryOf: (id: string) => ReturnType<typeof countExpiry>;
  edit: Edit | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null); // 크기를 바꿀 가구
  const selected = placed.find((p) => p.locationId === selectedId);
  // 끌고 있는 가구. from은 누른 화면 좌표, to는 지금 가리키는 칸
  const [drag, setDrag] = useState<{
    start: Placement;
    from: [number, number];
    to: Placement;
  } | null>(null);
  const [blocked, setBlocked] = useState(""); // 방금 바꾸지 못한 이유
  const isFree = (p: Placement) =>
    !placed.some((o) => o.locationId !== p.locationId && overlaps(o, p));
  const dragBlocked = drag !== null && !isFree(drag.to);
  const furniture = sortBackToFront(
    placed.map((p) => (p.locationId === drag?.to.locationId ? drag.to : p)),
  );

  /** 겹치면 바꾸지 않는다 (끌어 놓은 가구는 제자리로 돌아간다) */
  function change(to: Placement) {
    const free = isFree(to);
    setBlocked(free ? "" : OVERLAP);
    if (free) edit?.change(to);
  }

  function handleKey(e: React.KeyboardEvent, p: Placement) {
    const step = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
    }[e.key];
    if (!step) return;
    e.preventDefault(); // 화면 스크롤 막기
    setSelectedId(p.locationId);
    change(moveWithin(p, p.x + step[0], p.y + step[1], floor));
  }

  const { w, h } = floor;
  const [right] = project(w, 0);
  const [left] = project(0, h);
  const [, bottom] = project(w, h);
  const width = right - left + PAD * 2;
  const height = bottom + WALL + PAD * 2;
  // 375px 화면(그림 폭 343px) 기준 1px이 몇 칸인지. 방 크기와 상관없이 글자 12px, 터치 44px을 지킨다
  // 꾸미기 중에는 그림 영역이 343×360으로 고정이라(버튼이 움직이지 않게) 높이에 맞춰 줄어들 수 있다
  const px = edit ? Math.max(width / 343, height / 360) : width / 343;

  // 이름은 가구 윗면에 쓴다. 앞쪽 가구부터 자리를 잡고, 겹치면 뒤쪽 이름을 한 줄씩 위로 올린다
  const labels: {
    id: string;
    text: string;
    alert: boolean; // 유통기한이 지났거나 임박한 재고가 있음
    x: number;
    y: number;
    w: number;
  }[] = [];
  for (const p of [...furniture].reverse()) {
    const full = nameOf(p.locationId);
    const text = full.length > 8 ? `${full.slice(0, 7)}…` : full;
    const [x, top] = project(
      p.x + p.w / 2,
      p.y + p.h / 2,
      FURNITURE[p.kind ?? "etc"].z,
    );
    const { expired, soon } = expiryOf(p.locationId);
    // ponytail: 글자 폭 어림(한글 12px, 그 외 6px). 뱃지가 어긋나 보이면 getComputedTextLength로 잰다
    const w =
      [...text].reduce((sum, c) => sum + (/[가-힣]/.test(c) ? 12 : 6), 0) * px;
    let y = top;
    const hits = (l: (typeof labels)[number]) =>
      Math.abs(l.y - y) < 15 * px &&
      Math.abs(l.x - x) < (l.w + w) / 2 + 14 * px; // 뱃지 자리까지
    while (labels.some(hits)) y -= 5 * px;
    labels.push({ id: p.locationId, text, alert: expired + soon > 0, x, y, w });
  }

  return (
    <>
      <svg
        role="group"
        aria-label={`${name} 그림`}
        viewBox={`${left - PAD} ${-WALL - PAD} ${width} ${height}`}
        className={`max-h-[75dvh] w-full p-4 ${edit ? "aspect-[375/392] touch-none select-none" : ""}`}
        // 끄는 동안 가구의 앞뒤 순서가 바뀌면 DOM이 옮겨지므로, 포인터는 움직이지 않는 svg가 잡는다
        onPointerMove={(e) => {
          const scale = e.currentTarget.getScreenCTM()?.a;
          if (!drag || !scale) return;
          const [dx, dy] = unproject(
            (e.clientX - drag.from[0]) / scale,
            (e.clientY - drag.from[1]) / scale,
          );
          const { start } = drag;
          const to = moveWithin(
            start,
            start.x + Math.round(dx),
            start.y + Math.round(dy),
            floor,
          );
          if (to.x !== drag.to.x || to.y !== drag.to.y)
            setDrag({ ...drag, to });
        }}
        onPointerUp={() => {
          if (drag) change(drag.to);
          setDrag(null);
        }}
        onPointerCancel={() => setDrag(null)}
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
        {edit && (
          <g stroke="var(--muted)" strokeWidth={px} opacity={0.6}>
            {Array.from({ length: w - 1 }, (_, i) => (
              <polyline
                key={`x${i}`}
                points={points(project(i + 1, 0), project(i + 1, h))}
              />
            ))}
            {Array.from({ length: h - 1 }, (_, i) => (
              <polyline
                key={`y${i}`}
                points={points(project(0, i + 1), project(w, i + 1))}
              />
            ))}
          </g>
        )}
        {furniture.map((p) => {
          const z = FURNITURE[p.kind ?? "etc"].z;
          const [cx, cy] = project(p.x + p.w / 2, p.y + p.h / 2, z / 2);
          const min = 44 * px;
          const { expired, soon } = expiryOf(p.locationId);
          const shape = (
            <>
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
              {/* 고르거나 초점이 오면 뒤에 굵은 선으로 한 번 더 그린다. 안쪽은 위 그림에 덮여 바깥 테두리만 굵어 보인다 */}
              <g
                strokeWidth={5 * px}
                className={
                  edit && p.locationId === selectedId
                    ? ""
                    : "hidden group-focus-visible:inline"
                }
              >
                <Furniture p={p} />
              </g>
              <Furniture p={p} />
            </>
          );
          if (edit)
            return (
              <g
                key={p.locationId}
                role="button"
                tabIndex={0}
                aria-pressed={p.locationId === selectedId}
                aria-label={`${nameOf(p.locationId)}, 가로 ${p.x + 1}칸 세로 ${p.y + 1}칸. 화살표 키로 옮기기`}
                className={`cursor-move ${FOCUS}`}
                opacity={
                  dragBlocked && p.locationId === drag?.to.locationId ? 0.5 : 1
                }
                onKeyDown={(e) => handleKey(e, p)}
                onPointerDown={(e) => {
                  if (drag || e.button !== 0) return;
                  e.currentTarget.ownerSVGElement?.setPointerCapture(
                    e.pointerId,
                  );
                  setBlocked("");
                  setSelectedId(p.locationId);
                  setDrag({ start: p, from: [e.clientX, e.clientY], to: p });
                }}
              >
                {shape}
              </g>
            );
          return (
            <Link
              key={p.locationId}
              href={`/?open=${p.locationId}`}
              className={FOCUS}
              scroll={false}
              aria-label={[
                nameOf(p.locationId),
                expired && `유통기한 지남 ${expired}`,
                soon && `유통기한 임박 ${soon}`,
              ]
                .filter(Boolean)
                .join(", ")}
            >
              {shape}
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
            </text>
          ))}
        </g>
        {/* 유통기한이 지났거나 임박한 재고가 있으면 이름 끝 오른쪽 위에 ! 뱃지 */}
        <g aria-hidden pointerEvents="none" stroke="none">
          {labels
            .filter((l) => l.alert)
            .map((l) => {
              const cx = l.x + l.w / 2 + 6 * px;
              const cy = l.y - 6 * px;
              return (
                <g key={l.id}>
                  <circle cx={cx} cy={cy} r={6.5 * px} fill="var(--badge)" />
                  <text
                    x={cx}
                    y={cy + 3.5 * px}
                    fill="#fff"
                    fontSize={10 * px}
                    fontWeight={800}
                    textAnchor="middle"
                  >
                    !
                  </text>
                </g>
              );
            })}
        </g>
      </svg>
      {edit && (
        <>
          <p role="status" className="px-4 pb-4 text-center text-sm text-muted">
            {blocked || dragBlocked
              ? `⚠ ${dragBlocked ? OVERLAP : blocked}`
              : placed.length === 0
                ? "가구를 추가하세요."
                : "가구를 끌어서 옮기고, 눌러서 크기를 바꾸세요."}
          </p>
          {selected && (
            <FurnitureEditor
              name={nameOf(selected.locationId)}
              p={selected}
              floor={floor}
              // 벽에 닿으면 안쪽으로 밀면서 늘린다
              onResize={(w, h) =>
                change(
                  moveWithin(
                    { ...selected, w, h, front: frontOf(selected) },
                    selected.x,
                    selected.y,
                    floor,
                  ),
                )
              }
              onRotate={() => {
                const turned = rotate(selected, floor);
                if (turned) change(turned);
                else setBlocked("방이 좁아 회전할 수 없습니다.");
              }}
              onRemove={() => {
                setBlocked("");
                edit.remove(selected.locationId);
              }}
              canRemove={edit.canRemove(selected.locationId)}
              slotCount={edit.slotCount(selected.locationId)}
            />
          )}
          <AddFurniture
            onAdd={(kind, name) => {
              const id = edit.add(floor.locationId, kind, name);
              setBlocked("");
              if (id) setSelectedId(id);
              return id !== null;
            }}
          />
          <RoomSize
            name={name}
            floor={floor}
            onResize={(w, h) => {
              const resized = resizeRoom(floor, placed, { w, h });
              setBlocked(
                resized
                  ? ""
                  : "가구가 걸려 줄일 수 없습니다. 먼저 옮겨 주세요.",
              );
              if (resized) edit.change(resized);
            }}
          />
        </>
      )}
    </>
  );
}
