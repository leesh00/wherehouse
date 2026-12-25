"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Header from "@/components/Header";
import ItemForm from "@/components/ItemForm";
import { itemsHref } from "@/components/links";
import { getStockLocationId } from "@/core/location";
import { useInventory, useLoadInventory } from "@/hooks/useInventory";

function NewItem() {
  const router = useRouter();
  const loc = useSearchParams().get("loc") ?? "";
  const loaded = useLoadInventory();
  const locations = useInventory((s) => s.locations);
  const items = useInventory((s) => s.items);
  const addItem = useInventory((s) => s.addItem);
  const backHref = loc ? itemsHref(locations, loc) : "/";

  return (
    <>
      {loaded ? (
        <ItemForm
          title="재고 등록"
          backHref={backHref}
          locations={locations}
          others={items}
          initial={{
            name: "",
            category: "",
            locationId: getStockLocationId(locations, loc),
            quantity: 1,
            unit: "",
            purchasedAt: new Date().toLocaleDateString("sv-SE"), // 로컬 기준 오늘 YYYY-MM-DD
            memo: "",
          }}
          submitLabel="등록"
          onSubmit={async (input) => {
            const saved = await addItem(input);
            router.replace(itemsHref(locations, saved.locationId));
          }}
        />
      ) : (
        <>
          <Header title="재고 등록" backHref={backHref} />
          <p className="p-4">불러오는 중…</p>
        </>
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <NewItem />
    </Suspense>
  );
}
