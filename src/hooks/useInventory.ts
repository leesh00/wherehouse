"use client";

import { useEffect } from "react";
import { create } from "zustand";
import {
  createLocation,
  moveLocation as getMovedLocations,
  removeLocation,
} from "@/core/location";
import { BACKUP_VERSION, type ParsedBackup } from "@/core/backup";
import {
  autoPlace,
  FURNITURE,
  guessKind,
  newSlots,
  upgradeLocations,
} from "@/core/layout";
import { createIdbAdapter, type StorageAdapter } from "@/core/storage";
import type { Item, ItemInput, Location, Placement, Theme } from "@/core/types";

// 빌드(프리렌더) 중에는 indexedDB가 없으므로 처음 쓸 때 연다
let adapter: StorageAdapter | undefined;
const db = () => (adapter ??= createIdbAdapter());

interface InventoryState {
  loaded: boolean;
  locations: Location[];
  items: Item[];
  layout: Placement[]; // 방·가구 화면 배치 (007)
  theme: Theme | null; // null이면 시스템 설정을 따름
  load: () => Promise<void>;
  addItem: (input: ItemInput) => Promise<Item>;
  updateItem: (id: string, patch: Partial<ItemInput>) => Promise<Item>;
  deleteItem: (id: string) => Promise<void>;
  addLocation: (name: string, parentId: string | null) => Promise<void>;
  renameLocation: (id: string, name: string) => Promise<void>;
  moveLocation: (id: string, dir: -1 | 1) => Promise<void>;
  deleteLocation: (id: string) => Promise<void>;
  importData: (backup: ParsedBackup) => Promise<void>;
  saveRooms: (locations: Location[], layout: Placement[]) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
}

// 바뀐 위치들을 id 기준으로 덮어쓴다 (없던 id는 추가)
const mergeLocations = (all: Location[], changed: Location[]) => [
  ...all.filter((l) => !changed.some((c) => c.id === l.id)),
  ...changed,
];

export const useInventory = create<InventoryState>()((set, get) => {
  /** 위치가 바뀐 뒤 배치를 맞춘다(없어진 위치 정리, 새 방·가구 자동 배치) */
  async function syncLayout(locations: Location[], layout = get().layout) {
    const next = autoPlace(locations, layout);
    if (next !== layout) await db().setLayout(next);
    set({ layout: next });
  }

  return {
    loaded: false,
    locations: [],
    items: [],
    layout: [],
    theme: null,
    async load() {
      if (get().loaded) return;
      const [locations, items, layout, theme] = await Promise.all([
        db().getLocations(),
        db().getItems(),
        db().getLayout(),
        db().getTheme(),
      ]);
      await syncLayout(locations, layout);
      set({ loaded: true, locations, items, theme });
    },
    /** 꾸미기 [완료] */
    async saveRooms(locations, layout) {
      // 자리가 없어 못 놓았던 가구가 있으면 비운 자리에 놓는다
      const placed = autoPlace(locations, layout);
      await db().setLayout(placed, locations);
      set({ locations, layout: placed });
    },
    async setTheme(theme) {
      await db().setTheme(theme);
      set({ theme });
    },
    // 저장 성공 후에만 스토어 갱신
    async addItem(input) {
      const item = await db().addItem(input);
      set({ items: [...get().items, item] });
      return item;
    },
    async updateItem(id, patch) {
      const item = await db().updateItem(id, patch);
      set({ items: get().items.map((i) => (i.id === id ? item : i)) });
      return item;
    },
    async deleteItem(id) {
      await db().deleteItem(id);
      set({ items: get().items.filter((i) => i.id !== id) });
    },
    async addLocation(name, parentId) {
      const loc = createLocation(get().locations, name, parentId);
      const added = [loc];
      // 방 아래 위치는 가구라서 칸까지 만든다 (008)
      if (loc.depth === 1)
        added.push(
          ...newSlots(added, loc.id, FURNITURE[guessKind(loc.name)].slots),
        );
      await db().putLocations(added);
      set({ locations: mergeLocations(get().locations, added) });
      await syncLayout(get().locations);
    },
    async renameLocation(id, name) {
      const loc = get().locations.find((l) => l.id === id);
      if (!loc) return;
      const renamed = { ...loc, name: name.trim() };
      await db().putLocations([renamed]);
      set({ locations: mergeLocations(get().locations, [renamed]) });
    },
    async moveLocation(id, dir) {
      const changed = getMovedLocations(get().locations, id, dir);
      if (!changed.length) return;
      await db().putLocations(changed);
      set({ locations: mergeLocations(get().locations, changed) });
    },
    async deleteLocation(id) {
      // 화면에서 막더라도 저장 직전에 한 번 더 확인 (재고가 고아가 되지 않게)
      const left = removeLocation(get().locations, get().items, id);
      if (!left) throw new Error("등록된 재고가 있어 삭제할 수 없습니다");
      await get().saveRooms(left, get().layout);
    },
    async importData({ version, locations: read, items, layout }) {
      const locations =
        version < BACKUP_VERSION ? upgradeLocations(read, layout) : read;
      const placed = autoPlace(locations, layout);
      await db().replaceAll(locations, items, placed);
      set({ locations, items, layout: placed });
    },
  };
});

/** 화면 진입 시 IndexedDB에서 한 번 불러온다 */
export function useLoadInventory() {
  const load = useInventory((s) => s.load);
  useEffect(() => {
    load();
  }, [load]);
  return useInventory((s) => s.loaded);
}
