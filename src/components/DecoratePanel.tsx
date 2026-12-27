import { useState } from "react";
import { SKIN } from "@/components/furnitureParts";
import {
  colorOf,
  FURNITURE,
  FURNITURE_COLORS,
  HOUSE,
  MAX_SLOTS,
  nextName,
  ROOM_MIN,
} from "@/core/layout";
import type { FurnitureColor, FurnitureKind, Placement } from "@/core/types";

const button =
  "min-h-11 shrink-0 rounded-lg border border-line-strong px-3 font-semibold disabled:opacity-40";
const field =
  "min-h-11 min-w-0 rounded-lg border border-line-strong px-3 text-base";

/** 가로·세로 −/+ 버튼 */
function SizeButtons({
  size: { w, h },
  min,
  max,
  onResize,
}: {
  size: { w: number; h: number };
  min: number;
  max: { w: number; h: number };
  onResize: (w: number, h: number) => void;
}) {
  const stepper = (
    label: string,
    value: number,
    max: number,
    set: (n: number) => void,
  ) => (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <span className="text-sm">{label}</span>
      <button
        type="button"
        aria-label={`${label} 줄이기`}
        className={`${button} w-11`}
        disabled={value <= min}
        onClick={() => set(value - 1)}
      >
        −
      </button>
      <span aria-live="polite" className="min-w-8 text-center">
        {value}칸
      </span>
      <button
        type="button"
        aria-label={`${label} 늘리기`}
        className={`${button} w-11`}
        disabled={value >= max}
        onClick={() => set(value + 1)}
      >
        +
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      {stepper("가로", w, max.w, (n) => onResize(n, h))}
      {stepper("세로", h, max.h, (n) => onResize(w, n))}
    </div>
  );
}

/** 방 크기 조절 */
export function RoomSize({
  name,
  floor,
  onResize,
}: {
  name: string;
  floor: Placement;
  onResize: (w: number, h: number) => void;
}) {
  return (
    <section
      aria-label="방 크기"
      className="mx-4 mb-4 flex flex-col gap-3 rounded-lg border border-line-strong p-3"
    >
      <h2 className="truncate font-semibold">{name} 크기</h2>
      <SizeButtons
        size={floor}
        min={ROOM_MIN}
        max={HOUSE}
        onResize={onResize}
      />
    </section>
  );
}

/** 고른 가구의 회전·크기·칸·색·삭제 */
export function FurnitureEditor({
  name,
  p,
  floor,
  onResize,
  onSlots,
  onColor,
  onRotate,
  onRemove,
  canRemove,
  slotCount,
}: {
  name: string;
  p: Placement;
  floor: Placement;
  onResize: (w: number, h: number) => void;
  onSlots: (count: number) => boolean; // 나눌 수 없으면 false
  onColor: (color: FurnitureColor) => void;
  onRotate: () => void;
  onRemove: () => void;
  canRemove: boolean; // 재고가 있으면 false
  slotCount: number;
}) {
  const color = colorOf(p);
  return (
    <section
      aria-label={`${name} 편집`}
      className="mx-4 mb-4 flex flex-col gap-3 rounded-lg border border-line-strong p-3"
    >
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate font-semibold">{name}</h2>
        <button
          type="button"
          aria-label="회전"
          title="회전"
          className={`${button} flex w-11 items-center justify-center`}
          onClick={onRotate}
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="size-5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.5" />
            <path d="M20 3.5v5h-5" />
          </svg>
        </button>
        <button
          type="button"
          className={`${button} border-danger text-danger`}
          disabled={!canRemove}
          aria-describedby="remove-note"
          onClick={onRemove}
        >
          삭제
        </button>
      </div>
      <SizeButtons size={p} min={1} max={floor} onResize={onResize} />
      <label className="flex items-center gap-2 text-sm">
        나누기
        {/* 10을 치는 중의 1에 칸이 지워지지 않게, 입력을 마쳤을 때(칸을 벗어남·Enter) 나눈다 */}
        <input
          key={p.locationId}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_SLOTS}
          defaultValue={slotCount}
          className={`${field} w-20 text-center`}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const n = Number(e.target.value);
            if (n !== slotCount && !onSlots(n))
              e.target.value = String(slotCount);
          }}
        />
        단 (1~{MAX_SLOTS})
      </label>
      <div role="group" aria-label="색" className="flex flex-col gap-1">
        <span className="text-sm">색: {FURNITURE_COLORS[color]}</span>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(FURNITURE_COLORS) as FurnitureColor[]).map((c) => (
            <button
              key={c}
              type="button"
              aria-label={FURNITURE_COLORS[c]}
              title={FURNITURE_COLORS[c]}
              aria-pressed={c === color}
              className="size-11 rounded-full border border-line-strong font-bold"
              style={{ background: SKIN[c].top, color: SKIN[c].ink }}
              onClick={() => onColor(c)}
            >
              {c === color && "✓"}
            </button>
          ))}
        </div>
      </div>
      {(!canRemove || slotCount > 0) && (
        <p id="remove-note" className="text-sm text-muted">
          {canRemove
            ? `삭제하면 안의 칸 ${slotCount}개도 함께 지워집니다.`
            : "등록된 재고가 있어 삭제할 수 없습니다."}
        </p>
      )}
    </section>
  );
}

/** 종류를 고르고 이름을 정해 가구를 놓는다 */
export function AddFurniture({
  names,
  onAdd,
}: {
  names: string[]; // 이 방에 있는 가구 이름
  onAdd: (kind: FurnitureKind, name: string) => boolean; // 빈 자리가 없으면 false
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FurnitureKind>("drawer");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function reset(isOpen: boolean) {
    setOpen(isOpen);
    setKind("drawer");
    setName(nextName(names, "drawer"));
    setError("");
  }

  if (!open)
    return (
      <div className="px-4 pb-4">
        <button
          type="button"
          className={`${button} w-full`}
          onClick={() => reset(true)}
        >
          + 가구 추가
        </button>
      </div>
    );

  return (
    <form
      aria-label="가구 추가"
      className="mx-4 mb-4 flex flex-col gap-3 rounded-lg border border-line-strong p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError("이름을 입력하세요.");
        if (!onAdd(kind, name))
          return setError(
            "빈 자리가 없습니다. 다른 가구를 옮기거나 줄여 주세요.",
          );
        reset(false);
      }}
    >
      <div className="flex gap-2">
        <label className="flex flex-col gap-1 text-sm">
          종류
          <select
            className={field}
            value={kind}
            onChange={(e) => {
              const next = e.target.value as FurnitureKind;
              // 이름을 직접 고치지 않았으면 종류를 따라 바꾼다
              if (!name.trim() || name === nextName(names, kind))
                setName(nextName(names, next));
              setKind(next);
            }}
          >
            {Object.entries(FURNITURE).map(([k, f]) => (
              <option key={k} value={k}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          이름
          <input
            className={field}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          ⚠ {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          className={`${button} flex-1`}
          onClick={() => reset(false)}
        >
          닫기
        </button>
        <button
          type="submit"
          className="min-h-11 flex-1 rounded-lg bg-primary px-3 font-semibold text-on-primary"
        >
          추가
        </button>
      </div>
    </form>
  );
}
