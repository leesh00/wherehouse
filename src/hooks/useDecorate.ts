import { useState } from "react";
import { addFurniture } from "@/core/layout";
import { removeLocation } from "@/core/location";
import type { FurnitureKind, Location, Placement } from "@/core/types";
import { useInventory } from "@/hooks/useInventory";

/** 꾸미기 중 화면에서 쓰는 동작. 모두 [완료] 전에는 화면에만 반영된다 */
export interface Edit {
  /** 옮기거나 크기를 바꾼 가구, 또는 크기를 바꾼 방 */
  change: (p: Placement) => void;
  /** 새 가구의 위치 id. 빈 자리가 없으면 null */
  add: (roomId: string, kind: FurnitureKind, name: string) => string | null;
  remove: (id: string) => void;
  /** 재고가 있으면 지울 수 없다 */
  canRemove: (id: string) => boolean;
  /** 함께 지워질 칸 수 */
  slotCount: (id: string) => number;
}

/** 꾸미기 (007): 시작할 때의 위치·배치를 복사해 고치고, 완료할 때 한 번에 저장한다 */
export function useDecorate() {
  const locations = useInventory((s) => s.locations);
  const layout = useInventory((s) => s.layout);
  const items = useInventory((s) => s.items);
  const saveRooms = useInventory((s) => s.saveRooms);
  const [draft, setDraft] = useState<{
    locations: Location[];
    layout: Placement[];
  } | null>(null);

  const edit: Edit | null = draft && {
    change: (p) =>
      setDraft({
        ...draft,
        layout: draft.layout.map((o) =>
          o.locationId === p.locationId ? p : o,
        ),
      }),
    add(roomId, kind, name) {
      const added = addFurniture(
        draft.locations,
        draft.layout,
        roomId,
        kind,
        name,
      );
      if (!added) return null;
      setDraft({
        locations: [...draft.locations, added.location],
        layout: [...draft.layout, added.placement],
      });
      return added.location.id;
    },
    remove(id) {
      const left = removeLocation(draft.locations, items, id);
      if (!left) return;
      setDraft({
        locations: left,
        layout: draft.layout.filter((p) => p.locationId !== id),
      });
    },
    canRemove: (id) => removeLocation(draft.locations, items, id) !== null,
    slotCount: (id) => draft.locations.filter((l) => l.parentId === id).length,
  };

  return {
    locations: draft?.locations ?? locations,
    layout: draft?.layout ?? layout,
    edit, // null이면 보기
    start: () => setDraft({ locations, layout }),
    cancel: () => setDraft(null),
    async done() {
      if (!draft) return;
      await saveRooms(draft.locations, draft.layout);
      setDraft(null);
    },
  };
}
