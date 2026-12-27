"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Header from "@/components/Header";
import ItemList from "@/components/ItemList";
import { flattenTree, getLocationPath, getRootId } from "@/core/location";
import { toSortKey } from "@/core/sort";
import { useInventory, useLoadInventory } from "@/hooks/useInventory";

function RoomItems() {
  const router = useRouter();
  const params = useSearchParams();
  const loc = params.get("loc") ?? "";
  const sort = toSortKey(params.get("sort"));
  const loaded = useLoadInventory();
  const locations = useInventory((s) => s.locations);
  const items = useInventory((s) => s.items);
  const exists = locations.some((l) => l.id === loc);
  const sortQuery = sort === "created" ? "" : `&sort=${sort}`;

  // 탭: 이 위치가 속한 방의 [전체] + 가구. 가구 안 칸은 빼고, 가구를 누르면 모든 칸의 재고가 나온다
  const rootId = getRootId(locations, loc);
  const chips = exists
    ? [
        { id: rootId, name: "전체" },
        ...flattenTree(locations, rootId).filter((l) => l.depth === 1),
      ]
    : [];

  return (
    <>
      <Header
        title={exists ? getLocationPath(locations, loc) : "재고 목록"}
        backHref={exists ? `/?room=${rootId}` : "/"}
        action={
          exists && (
            <Link
              href={`/item/new/?loc=${loc}`}
              className="flex min-h-11 items-center rounded-lg bg-primary px-4 font-semibold text-on-primary"
            >
              + 등록
            </Link>
          )
        }
      />
      {chips.length > 1 && (
        <nav
          aria-label="가구"
          className="flex gap-2 overflow-x-auto border-b border-line px-4 py-2"
        >
          {chips.map((c) => {
            const selected = c.id === loc;
            return (
              <Link
                key={c.id}
                replace
                href={`/room/?loc=${c.id}${sortQuery}`}
                aria-current={selected ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm ${
                  selected
                    ? "border-primary bg-primary font-semibold text-on-primary"
                    : "border-line-strong"
                }`}
              >
                {selected && "✓ "}
                {c.name}
              </Link>
            );
          })}
        </nav>
      )}
      {!loaded ? (
        <p className="p-4">불러오는 중…</p>
      ) : !exists ? (
        <p className="p-4">위치를 찾을 수 없습니다.</p>
      ) : (
        <ItemList
          items={items}
          locations={locations}
          loc={loc}
          sort={sort}
          // 뒤로가기가 정렬 변경마다 쌓이지 않게 replace
          onSort={(v) =>
            router.replace(
              `/room/?loc=${loc}${v === "created" ? "" : `&sort=${v}`}`,
            )
          }
        />
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <RoomItems />
    </Suspense>
  );
}
