import type { Location } from "@/core/types";

/** 이 위치의 재고를 보는 주소: 방이면 전체 목록 화면, 가구·칸이면 메인의 상세 창 (008) */
export const itemsHref = (locations: Location[], id: string) =>
  locations.find((l) => l.id === id)?.parentId
    ? `/?open=${id}`
    : `/room/?loc=${id}`;
