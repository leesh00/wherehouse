"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AddFurniture,
  FurnitureEditor,
  RoomSize,
} from "@/components/DecoratePanel";
import FurnitureSheet from "@/components/FurnitureSheet";
import { furnitureParts, silhouette, SKIN } from "@/components/furnitureParts";
import RoomCanvas from "@/components/RoomCanvas";
import { countExpiry } from "@/core/expiry";
import { project, sortBackToFront, unproject } from "@/core/iso";
import {
  colorOf,
  drawnBox,
  FURNITURE,
  frontOf,
  MAX_SLOTS,
  moveWithin,
  overlaps,
  resizeRoom,
  rotate,
} from "@/core/layout";
import { getItemsInLocation, getRootId } from "@/core/location";
import type { SortKey } from "@/core/sort";
import type { Item, Location, Placement } from "@/core/types";
import type { Edit } from "@/hooks/useDecorate";

const TOP = 4.4; // 벽 높이 3.9칸 + 위 몰딩 (room3d.ts)
const SIDE = 0.35; // 벽 두께
const BOTTOM = 0.45; // 바닥 두께
const OVERLAP = "다른 가구와 겹쳐서 놓을 수 없습니다.";
// 브라우저 기본 초점 테두리는 viewBox 배율만큼 커져 그림을 덮으므로 끄고, 바깥 테두리를 굵게 한다
const FOCUS = "group outline-none";

/** 방 하나를 비스듬히 내려다본 그림 (008, 009). 위쪽 탭으로 방을 바꾸고, 가구를 누르면 그 가구로 들어간다 */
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
          slotsOf={(id) => locations.filter((l) => l.parentId === id).length}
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
  slotsOf,
  expiryOf,
  edit,
}: {
  name: string;
  floor: Placement;
  furniture: Placement[];
  nameOf: (id: string) => string;
  slotsOf: (id: string) => number;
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
  const [failed, setFailed] = useState(false); // 3D를 쓸 수 없으면 상자로 보여준다
  const [blocked, setBlocked] = useState(""); // 방금 바꾸지 못한 이유
  const isFree = (p: Placement) =>
    !placed.some((o) => o.locationId !== p.locationId && overlaps(o, p));
  const dragBlocked = drag !== null && !isFree(drag.to);
  const furniture = sortBackToFront(
    placed.map((p) => (p.locationId === drag?.to.locationId ? drag.to : p)),
  );

  const shapes = furniture.map((p) =>
    silhouette(furnitureParts(p, slotsOf(p.locationId))),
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
  const width = right - left + SIDE * 2;
  const height = bottom + TOP + BOTTOM;
  // 375px 화면(그림 폭 343px) 기준 1px이 몇 칸인지. 방 크기와 상관없이 글자 12px, 터치 44px을 지킨다
  // 꾸미기 중에는 그림 영역이 343×360으로 고정이라(버튼이 움직이지 않게) 높이에 맞춰 줄어들 수 있다
  const px = edit ? Math.max(width / 343, height / 360) : width / 343;

  return (
    <>
      <div className="relative">
        <RoomCanvas
          view={{ x: left - SIDE, y: -TOP, w: width, h: height }}
          floor={{ w, h }}
          furniture={furniture.map((p) => ({
            ...p,
            slots: slotsOf(p.locationId),
          }))}
          grid={edit !== null}
          onFail={() => setFailed(true)}
        />
        <svg
          role="group"
          aria-label={`${name} 그림`}
          viewBox={`${left - SIDE} ${-TOP} ${width} ${height}`}
          className={`relative max-h-[75dvh] w-full p-4 ${edit ? "aspect-[375/392] touch-none select-none" : ""}`}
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
          // 입력하던 나누기 숫자를 다른 가구를 고르기 전에 반영한다
          onPointerDownCapture={() =>
            (document.activeElement as HTMLElement | null)?.blur()
          }
          onPointerUp={() => {
            if (drag) change(drag.to);
            setDrag(null);
          }}
          onPointerCancel={() => setDrag(null)}
          strokeLinejoin="round"
        >
          {furniture.map((p, i) => {
            const { path } = shapes[i];
            const z = FURNITURE[p.kind ?? "etc"].z;
            const [cx, cy] = project(p.x + p.w / 2, p.y + p.h / 2, z / 2);
            const min = 44 * px;
            const box = drawnBox(p);
            const { expired, soon } = expiryOf(p.locationId);
            const shape = (
              <g>
                {/* 큰 방에서 작은 가구도 44px로 눌리게 하는 투명한 영역 */}
                {(box.w + box.h) * project(1, 0)[0] < min && (
                  <rect
                    x={cx - min / 2}
                    y={cy - min / 2}
                    width={min}
                    height={min}
                    fill="transparent"
                    stroke="none"
                  />
                )}
                <path
                  d={path}
                  fill={
                    dragBlocked && p.locationId === drag?.to.locationId
                      ? "var(--danger)"
                      : failed
                        ? SKIN[colorOf(p)].top
                        : "transparent"
                  }
                  fillOpacity={failed ? 1 : 0.45}
                />
                {/* 고르거나 초점이 온 가구의 테두리. 굵은 선에서 이 가구와 앞에 있는 가구들을 파내, 바깥 2px 중 가려지지 않은 곳만 남긴다 */}
                <mask
                  id={`outside-${i}`}
                  maskUnits="userSpaceOnUse"
                  x={left - SIDE}
                  y={-TOP}
                  width={width}
                  height={height}
                >
                  <rect
                    x={left - SIDE}
                    y={-TOP}
                    width={width}
                    height={height}
                    fill="#fff"
                  />
                  {shapes.slice(i).map((s, j) => (
                    <path key={j} d={s.path} fill="#000" />
                  ))}
                </mask>
                <path
                  d={path}
                  mask={`url(#outside-${i})`}
                  pointerEvents="none"
                  fill="none"
                  stroke="#18181b"
                  strokeWidth={4 * px}
                  className={
                    failed || (edit && p.locationId === selectedId)
                      ? ""
                      : "hidden group-focus-visible:inline"
                  }
                />
              </g>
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
          {/* 유통기한이 지났거나 임박한 재고가 있으면 가구의 맨 위 모서리에 ! 뱃지. 이름은 3D를 쓸 수 없을 때만 쓴다 */}
          <g aria-hidden pointerEvents="none" textAnchor="middle">
            {furniture.map((p, i) => {
              const [x, y] = project(
                p.x + p.w / 2,
                p.y + p.h / 2,
                FURNITURE[p.kind ?? "etc"].z,
              );
              const [bx, by] = shapes[i].top;
              const { expired, soon } = expiryOf(p.locationId);
              return (
                <g key={p.locationId}>
                  {failed && (
                    <text
                      x={x}
                      y={y + 18 * px}
                      fill={SKIN[colorOf(p)].ink}
                      fontSize={12 * px}
                    >
                      {nameOf(p.locationId)}
                    </text>
                  )}
                  {expired + soon > 0 && (
                    <>
                      <circle cx={bx} cy={by} r={6 * px} fill="var(--badge)" />
                      <text
                        x={bx}
                        y={by + 3 * px}
                        fill="#fff"
                        fontSize={8.5 * px}
                        fontWeight={800}
                      >
                        !
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      {edit && (
        <>
          <p role="status" className="px-4 pb-4 text-center text-sm text-muted">
            {blocked || dragBlocked
              ? `⚠ ${dragBlocked ? OVERLAP : blocked}`
              : placed.length === 0
                ? "가구를 추가하세요."
                : "가구를 끌어서 옮기고, 눌러서 크기와 색을 바꾸세요."}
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
              onSlots={(n) => {
                const inRange = Number.isInteger(n) && n >= 1 && n <= MAX_SLOTS;
                const ok = inRange && edit.setSlots(selected.locationId, n);
                setBlocked(
                  ok
                    ? ""
                    : inRange
                      ? "없앨 칸에 재고가 있어 줄일 수 없습니다."
                      : `나누기는 1부터 ${MAX_SLOTS}까지 입력하세요.`,
                );
                return ok;
              }}
              onColor={(color) => edit.change({ ...selected, color })}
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
            names={placed.map((q) => nameOf(q.locationId))}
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
