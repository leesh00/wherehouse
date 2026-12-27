"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Header from "@/components/Header";
import ItemRow from "@/components/ItemRow";
import RoomView from "@/components/RoomView";
import { getLocationPath } from "@/core/location";
import { searchItems } from "@/core/search";
import { toSortKey } from "@/core/sort";
import { useDecorate } from "@/hooks/useDecorate";
import { useInventory, useLoadInventory } from "@/hooks/useInventory";

function Home() {
  const router = useRouter();
  // 입력은 로컬 상태로 받고 URL(?q=)에는 따라 적는다. URL을 입력값으로 직접 쓰면 한글 조합이 끊길 수 있다
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const roomId = params.get("room"); // 보고 있는 방. 없으면 첫 번째 방
  const loaded = useLoadInventory();
  const decorate = useDecorate();
  const { locations, layout, edit } = decorate;
  const items = useInventory((s) => s.items);
  const searching = query.trim() !== "";
  const results = searchItems(items, query);
  const today = new Date().toLocaleDateString("sv-SE"); // 로컬 YYYY-MM-DD

  function handleChange(value: string) {
    setQuery(value);
    // 뒤로가기가 글자마다 쌓이지 않게 replace
    const next = new URLSearchParams();
    if (roomId) next.set("room", roomId);
    if (value) next.set("q", value);
    router.replace(next.size ? `/?${next}` : "/");
  }

  /** [취소]와 안드로이드 뒤로가기 */
  function handleCancel() {
    if (decorate.changed && !confirm("저장하지 않고 나갈까요?")) return;
    decorate.cancel();
  }

  async function handleDone() {
    try {
      await decorate.done();
    } catch (err) {
      alert(`저장하지 못했습니다. 다시 시도해 주세요. (${String(err)})`);
    }
  }

  const room = (
    <RoomView
      locations={locations}
      layout={layout}
      items={items}
      roomId={roomId}
      openId={params.get("open")}
      sort={toSortKey(params.get("sort"))}
      onDecorate={decorate.start}
      edit={edit}
    />
  );

  if (edit)
    return (
      <>
        <Header
          title="꾸미기"
          action={
            <div className="flex gap-2">
              <button
                type="button"
                data-back
                onClick={handleCancel}
                className="min-h-11 rounded-lg border border-line-strong px-4 font-semibold"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleDone}
                className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-on-primary"
              >
                완료
              </button>
            </div>
          }
        />
        {room}
      </>
    );

  return (
    <>
      <Header
        title="WhereHouse"
        action={
          <Link
            href="/settings/"
            className="flex min-h-11 items-center rounded-lg px-3 font-semibold"
          >
            설정
          </Link>
        }
      />
      <div className="px-4 pt-4">
        <input
          type="search"
          aria-label="재고 검색"
          placeholder="이름·분류·메모 검색"
          className="min-h-11 w-full rounded-lg border border-line-strong px-3 text-base"
          value={query}
          onChange={(e) => handleChange(e.target.value)}
        />
        {/* 검색 중에 안드로이드 뒤로가기를 누르면 검색을 지우고 방으로 돌아간다. 화면에는 보이지 않는다 */}
        {searching && (
          <button
            type="button"
            hidden
            data-back
            onClick={() => handleChange("")}
          />
        )}
      </div>
      {!loaded ? (
        <p className="p-4">불러오는 중…</p>
      ) : searching ? (
        results.length === 0 ? (
          <p className="p-4 text-muted">
            &lsquo;{query.trim()}&rsquo;에 해당하는 재고가 없습니다.
          </p>
        ) : (
          <>
            <p className="px-4 pt-3 text-sm text-muted">
              검색 결과 {results.length}개
            </p>
            <ul className="divide-y divide-line">
              {results.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  href={`/item/edit/?id=${item.id}&q=${encodeURIComponent(query)}`}
                  path={getLocationPath(locations, item.locationId)}
                  today={today}
                />
              ))}
            </ul>
          </>
        )
      ) : (
        room
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}
