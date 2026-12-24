"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import ItemList from "@/components/ItemList";
import { FURNITURE, guessKind } from "@/core/layout";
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
  const kind =
    layout.find((p) => p.locationId === furniture.id)?.kind ??
    guessKind(furniture.name);
  const tone = FURNITURE[kind].tone;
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
        <header className="sticky top-0 flex min-h-14 items-center gap-2 border-b border-line bg-bg px-2">
          <button
            type="button"
            aria-label="닫기"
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
          <nav aria-label={`${furniture.name} 안의 칸`} className="p-4">
            <ul
              className="mx-auto flex max-w-80 flex-col gap-2 rounded-md border-2 p-3"
              style={{
                background: `var(--${tone}-top)`,
                borderColor: "var(--ink)",
                color: "var(--ink)",
              }}
            >
              {slots.map((s) => {
                const selected = s.id === open.id;
                return (
                  <li key={s.id}>
                    {/* 고른 칸을 다시 누르면 가구 전체로 돌아간다 */}
                    <Link
                      replace
                      scroll={false}
                      href={href(selected ? furniture.id : s.id)}
                      aria-current={selected ? "true" : undefined}
                      className={`flex min-h-14 items-center justify-between gap-2 rounded-sm border-2 px-3 ${
                        selected ? "font-bold ring-2 ring-(--ink)" : ""
                      }`}
                      style={{
                        background: `var(--${tone}-front)`,
                        borderColor: "var(--ink)",
                      }}
                    >
                      <span className="min-w-0 truncate">
                        {selected && "✓ "}
                        {s.name}
                      </span>
                      <span className="shrink-0 text-sm">{count(s.id)}개</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <h3 className="px-4 pt-3 font-semibold">
          {open.id === furniture.id && slots.length > 0
            ? `${furniture.name} 전체`
            : open.name}{" "}
          <span className="font-normal text-muted">
            재고 {count(open.id)}개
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
