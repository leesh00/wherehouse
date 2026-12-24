import ItemRow from "@/components/ItemRow";
import { getItemsInLocation, getLocationPath } from "@/core/location";
import { SORT_OPTIONS, sortItems, type SortKey } from "@/core/sort";
import type { Item, Location } from "@/core/types";

/** 한 위치(하위 포함)의 재고 목록과 정렬. 방 전체 목록과 가구 상세 창이 함께 쓴다 */
export default function ItemList({
  items,
  locations,
  loc,
  sort,
  onSort,
}: {
  items: Item[];
  locations: Location[];
  loc: string;
  sort: SortKey;
  onSort: (sort: string) => void;
}) {
  const sorted = sortItems(getItemsInLocation(items, locations, loc), sort);
  const today = new Date().toLocaleDateString("sv-SE"); // 로컬 YYYY-MM-DD

  if (sorted.length === 0)
    return (
      <p className="p-4 text-muted">
        등록된 재고가 없습니다. 오른쪽 위 &lsquo;+ 등록&rsquo;으로 추가하세요.
      </p>
    );

  return (
    <>
      <div className="flex justify-end border-b border-line px-4 py-2">
        <label className="flex items-center gap-2 text-sm">
          정렬
          <select
            className="min-h-11 rounded-lg border border-line-strong px-2 text-base"
            value={sort}
            onChange={(e) => onSort(e.target.value)}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="divide-y divide-line">
        {sorted.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            // open: 수정 후 보던 위치로 돌아오게
            href={`/item/edit/?id=${item.id}&open=${loc}`}
            path={
              item.locationId !== loc
                ? getLocationPath(locations, item.locationId)
                : undefined
            }
            today={today}
          />
        ))}
      </ul>
    </>
  );
}
