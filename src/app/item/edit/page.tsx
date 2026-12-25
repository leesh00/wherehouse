"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Header from "@/components/Header";
import ItemForm from "@/components/ItemForm";
import { itemsHref } from "@/components/links";
import { useInventory, useLoadInventory } from "@/hooks/useInventory";

function EditItem() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id");
  // 검색 결과에서 왔으면(&q=) 저장·삭제·뒤로 모두 검색 결과로 돌아간다
  const q = params.get("q");
  const searchHref = q ? `/?q=${encodeURIComponent(q)}` : null;
  const loaded = useLoadInventory();
  const locations = useInventory((s) => s.locations);
  const items = useInventory((s) => s.items);
  const item = items.find((i) => i.id === id);
  const updateItem = useInventory((s) => s.updateItem);
  const deleteItem = useInventory((s) => s.deleteItem);
  // 삭제 후 이동 전까지 "찾을 수 없음"이 잠깐 보이지 않게
  const [deletedTo, setDeletedTo] = useState<string | null>(null);
  // 목록이나 상세 창에서 왔으면(&open=) 보던 위치로 돌아간다
  const open = params.get("open");
  const backHref =
    searchHref ??
    (open
      ? itemsHref(locations, open)
      : item
        ? itemsHref(locations, item.locationId)
        : "/");

  async function handleDelete() {
    if (!item) return;
    if (!confirm(`'${item.name}'을(를) 삭제할까요? 되돌릴 수 없습니다.`))
      return;
    const to = backHref;
    try {
      setDeletedTo(to);
      await deleteItem(item.id);
      router.replace(to);
    } catch (err) {
      setDeletedTo(null);
      alert(`삭제하지 못했습니다. 다시 시도해 주세요. (${String(err)})`);
    }
  }

  return (
    <>
      {(deletedTo || !loaded || !item) && (
        <Header title="재고 수정" backHref={deletedTo ?? backHref} />
      )}
      {deletedTo ? (
        <p className="p-4">삭제 중…</p>
      ) : !loaded ? (
        <p className="p-4">불러오는 중…</p>
      ) : !item ? (
        <p className="p-4">재고를 찾을 수 없습니다.</p>
      ) : (
        <>
          <ItemForm
            key={item.id}
            title="재고 수정"
            backHref={backHref}
            locations={locations}
            others={items.filter((i) => i.id !== item.id)}
            initial={item}
            submitLabel="저장"
            onSubmit={async (input) => {
              const saved = await updateItem(item.id, input);
              // 위치를 바꿨으면 바꾼 위치로
              router.replace(
                searchHref ??
                  (saved.locationId === item.locationId
                    ? backHref
                    : itemsHref(locations, saved.locationId)),
              );
            }}
          />
          <div className="px-4 pb-8">
            <button
              type="button"
              onClick={handleDelete}
              className="min-h-11 w-full rounded-lg border border-danger font-semibold text-danger"
            >
              삭제
            </button>
          </div>
        </>
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <EditItem />
    </Suspense>
  );
}
