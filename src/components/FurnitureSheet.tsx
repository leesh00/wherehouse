"use client";

import { Jua } from "next/font/google";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { SKIN } from "@/components/furnitureParts";
import ItemList from "@/components/ItemList";
import { colorOf } from "@/core/layout";
import {
  flattenTree,
  getItemsInLocation,
  getLocationPath,
} from "@/core/location";
import type { SortKey } from "@/core/sort";
import type { Item, Location, Placement } from "@/core/types";

/**
 * 가구 상세 창 (008). 가구를 정면에서 본 모습으로 서랍·칸을 보여주고, 누른 칸의 재고를 아래에 보여준다.
 * 열린 가구·칸은 URL의 open이 정한다 (수정하고 돌아와도 열려 있게)
 */
export default function FurnitureSheet({
  open,
  locations,
  items,
  layout,
  sort,
}: {
  open: Location; // 가구(depth 1) 또는 가구 안 칸(depth 2)
  locations: Location[];
  items: Item[];
  layout: Placement[];
  sort: SortKey;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const furniture =
    open.depth === 2
      ? (locations.find((l) => l.id === open.parentId) ?? open)
      : open;
  const slots = flattenTree(locations, furniture.id);
  const placement = layout.find((p) => p.locationId === furniture.id);
  const count = (id: string) => getItemsInLocation(items, locations, id).length;
  const href = (id: string, s: string = sort) =>
    `/?open=${id}${s === "created" ? "" : `&sort=${s}`}`;
  const close = () => router.replace(`/?room=${furniture.parentId}`);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={`${furniture.name} 상세`}
      onCancel={(e) => {
        e.preventDefault(); // Esc: 직접 닫지 않고 URL을 바꿔 닫는다
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close(); // 창 바깥(배경)
      }}
      className="mx-auto mt-auto mb-0 h-[85dvh] max-h-none w-full max-w-[768px] overscroll-contain rounded-t-2xl bg-bg text-fg backdrop:bg-black/50"
    >
      {/* 안쪽을 채워, 창 안의 빈 곳을 누른 것이 배경으로 잡히지 않게 한다 */}
      <div className="min-h-full pb-4">
        <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2 border-b border-line bg-bg px-2">
          <button
            type="button"
            aria-label="닫기"
            data-back
            onClick={close}
            className="flex size-11 items-center justify-center text-xl"
          >
            ✕
          </button>
          <h2 className="min-w-0 flex-1 truncate text-lg font-bold">
            {getLocationPath(locations, open.id)}
          </h2>
          <Link
            href={`/item/new/?loc=${open.id}`}
            className="flex min-h-11 shrink-0 items-center rounded-lg bg-primary px-4 font-semibold text-on-primary"
          >
            + 등록
          </Link>
        </header>

        {slots.length > 0 && (
          <SlotsFront
            label={`${furniture.name} 안의 칸`}
            placement={placement}
            slots={slots.map((s) => ({
              id: s.id,
              name: s.name,
              count: count(s.id),
              selected: s.id === open.id,
              // 고른 칸을 다시 누르면 가구 전체로 돌아간다
              href: href(s.id === open.id ? furniture.id : s.id),
            }))}
          />
        )}

        {/* 칸을 골라도 가구 전체 기준으로 보여준다. 고른 칸은 위 제목과 ✓로 안다 */}
        <h3 className="px-4 pt-3 font-semibold">
          {furniture.name}
          {slots.length > 0 && " 전체"}{" "}
          <span className="font-normal text-muted">
            재고 {count(furniture.id)}개
          </span>
        </h3>
        <ItemList
          items={items}
          locations={locations}
          loc={open.id}
          sort={sort}
          onSort={(s) => router.replace(href(open.id, s), { scroll: false })}
        />
      </div>
    </dialog>
  );
}

// 칸 이름표 글꼴. 빌드할 때 받아 앱에 함께 넣으므로 인터넷이 없어도 나온다 (OFL)
const jua = Jua({ weight: "400", preload: false });

const TAG =
  "min-w-0 truncate rounded-sm bg-[#fbf6ea] px-2.5 py-0.5 text-lg/6 text-[#2b2320] shadow-[0_1px_2px_rgb(0_0_0/0.35)]";
/** 도드라진 판. 위는 밝고 아래는 어둡게 해 3D 그림의 둥근 모서리처럼 보인다 */
const RAISED =
  "shadow-[inset_0_2px_0_rgb(255_255_255/0.35),inset_0_-2px_0_rgb(0_0_0/0.12),0_2px_3px_rgb(0_0_0/0.35)]";

/** 메인의 3D 가구를 정면에서 본 모습 (009). 칸 하나가 서랍·문·선반 한 단이다 */
function SlotsFront({
  label,
  placement,
  slots,
}: {
  label: string;
  placement?: Placement;
  slots: {
    id: string;
    name: string;
    count: number;
    selected: boolean;
    href: string;
  }[];
}) {
  const { body, top, dark, knob } =
    SKIN[placement ? colorOf(placement) : "wood"];
  const kind = placement?.kind;
  const isShelf = kind === "shelf";
  const hasFrame = kind === "wardrobe" || kind === "cabinet"; // 문틀이 있는 문
  const hasDoors = hasFrame || kind === "fridge";

  return (
    <nav
      aria-label={label}
      className={`relative px-4 pt-5 ${jua.className}`}
      // 방의 벽, 걸레받이, 마루
      style={{
        background:
          "linear-gradient(to top, #b58a68 26px, #cfa57c 26px 34px, #97a37f 34px)",
      }}
    >
      <div className="mx-auto max-w-80">
        <div
          className={`relative h-4 rounded-sm ${RAISED}`}
          style={{ background: top }}
        />
        <ul
          className="mx-1.5 flex flex-col gap-1.5 p-2.5"
          style={{ background: body }}
        >
          {slots.map((s) => (
            <li
              key={s.id}
              className="rounded-sm p-0.5"
              style={{
                background: isShelf
                  ? top
                  : `color-mix(in srgb, ${body}, black 22%)`,
              }}
            >
              <Link
                replace
                scroll={false}
                href={s.href}
                aria-current={s.selected ? "true" : undefined}
                className={`flex min-h-14 items-center gap-2 rounded-sm px-3 ${
                  isShelf ? "shadow-[inset_0_8px_10px_rgb(0_0_0/0.3)]" : RAISED
                } ${hasFrame ? "border-8" : ""} ${s.selected ? "outline-3 outline-[#18181b]" : ""}`}
                style={{
                  background: isShelf
                    ? `color-mix(in srgb, ${body}, black 18%)`
                    : hasFrame
                      ? body
                      : top,
                  borderColor: top,
                }}
              >
                <span className="flex min-w-0 flex-1">
                  <span className={TAG}>
                    {s.selected && "✓ "}
                    {s.name}
                  </span>
                </span>
                {!isShelf && !hasDoors && <Handle color={knob} />}
                <span className="flex flex-1 justify-end">
                  <span className={TAG}>{s.count}개</span>
                </span>
                {hasDoors && <Handle color={knob} upright />}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mx-3 flex justify-between">
          {[0, 1].map((i) => (
            <span key={i} className="h-4 w-5" style={{ background: dark }} />
          ))}
        </div>
      </div>
      <div className="h-3" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-(--dim)"
      />
    </nav>
  );
}

const Handle = ({ color, upright }: { color: string; upright?: boolean }) => (
  <span
    aria-hidden
    className={`shrink-0 rounded-full shadow-[0_2px_2px_rgb(0_0_0/0.35)] ${upright ? "h-8 w-2" : "h-2 w-16"}`}
    style={{ background: color }}
  />
);
