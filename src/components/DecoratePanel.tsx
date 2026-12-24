import { useState } from "react";
import { FURNITURE } from "@/core/layout";
import type { FurnitureKind, Placement } from "@/core/types";

const button =
  "min-h-11 shrink-0 rounded-lg border border-line-strong px-3 font-semibold disabled:opacity-40";
const field =
  "min-h-11 min-w-0 rounded-lg border border-line-strong px-3 text-base";

/** 고른 가구의 크기 조절과 삭제 */
export function FurnitureEditor({
  name,
  p,
  floor,
  onResize,
  onRemove,
  removeBlockedBy,
}: {
  name: string;
  p: Placement;
  floor: Placement;
  onResize: (w: number, h: number) => void;
  onRemove: () => void;
  removeBlockedBy: string;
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
        disabled={value <= 1}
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
    <section
      aria-label={`${name} 편집`}
      className="mx-4 mb-4 flex flex-col gap-3 rounded-lg border border-line-strong p-3"
    >
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate font-semibold">{name}</h2>
        <button
          type="button"
          className={`${button} border-danger text-danger`}
          disabled={!!removeBlockedBy}
          aria-describedby={removeBlockedBy ? "remove-blocked" : undefined}
          onClick={onRemove}
        >
          삭제
        </button>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        {stepper("가로", p.w, floor.w, (w) => onResize(w, p.h))}
        {stepper("세로", p.h, floor.h, (h) => onResize(p.w, h))}
      </div>
      {removeBlockedBy && (
        <p id="remove-blocked" className="text-sm text-muted">
          {removeBlockedBy}가 있어 삭제할 수 없습니다.
        </p>
      )}
    </section>
  );
}

/** 종류를 고르고 이름을 정해 가구를 놓는다 */
export function AddFurniture({
  onAdd,
}: {
  onAdd: (kind: FurnitureKind, name: string) => boolean; // 빈 자리가 없으면 false
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FurnitureKind>("drawer");
  const [name, setName] = useState(FURNITURE.drawer.name);
  const [error, setError] = useState("");

  function reset(isOpen: boolean) {
    setOpen(isOpen);
    setKind("drawer");
    setName(FURNITURE.drawer.name);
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
              if (!name.trim() || name === FURNITURE[kind].name)
                setName(FURNITURE[next].name);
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
