"use client";

import Link from "next/link";
import { useState } from "react";
import Header from "@/components/Header";
import { findDuplicates } from "@/core/duplicate";
import { flattenTree, getLocationPath, hasSlots } from "@/core/location";
import type { Item, ItemInput, Location } from "@/core/types";

interface Props {
  title: string;
  backHref: string;
  locations: Location[];
  others: Item[]; // 중복 검사 대상 (수정 중인 재고 자신은 제외)
  initial: ItemInput;
  submitLabel: string;
  onSubmit: (input: ItemInput) => Promise<void>;
}

// <input type="date">는 YYYY-MM-DD, 저장은 ISO
const toDateInput = (iso?: string) => iso?.slice(0, 10) ?? "";
const toIso = (date: string) => new Date(date).toISOString();

const field = "flex flex-col gap-1";
const input =
  "min-h-11 w-full min-w-0 rounded-lg border border-line-strong px-3 text-base";

// 저장 버튼이 헤더에 있어, 아래로 스크롤한 채 눌러도 경고·오류가 보이게 한다
const reveal = (el: HTMLElement | null) =>
  el?.scrollIntoView({ block: "center" });

export default function ItemForm({
  title,
  backHref,
  locations,
  others,
  initial,
  submitLabel,
  onSubmit,
}: Props) {
  const [form, setForm] = useState({
    ...initial,
    quantity: String(initial.quantity),
    purchasedAt: toDateInput(initial.purchasedAt),
    expiresAt: toDateInput(initial.expiresAt),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // 경고를 보여준 시점의 이름. 이름이 바뀌면 경고가 다시 필요하다
  const [warnedFor, setWarnedFor] = useState<string | null>(null);

  // 수정 화면에서 이름을 그대로 두면 검사하지 않는다 (이름을 바꿀 때만 경고)
  const nameUnchanged =
    form.name.trim().toLowerCase() === initial.name.trim().toLowerCase();
  const duplicates = nameUnchanged ? [] : findDuplicates(others, form.name);
  const duplicateSummary = duplicates
    .map(
      (d) =>
        `${getLocationPath(locations, d.locationId)} ${d.quantity}${d.unit}`,
    )
    .join(", ");
  const showWarning = duplicates.length > 0 && warnedFor === form.name;

  const set =
    (key: keyof typeof form) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setForm({ ...form, [key]: e.target.value });

  // 위치 관리에서 정한 순서(트리 순서)대로. 칸이 있는 가구는 칸으로만 고른다
  // (예전에 가구에 바로 넣은 재고를 수정할 때는 지금 위치도 보여준다)
  const options = flattenTree(locations)
    .filter((l) => !hasSlots(locations, l) || l.id === initial.locationId)
    .map((l) => ({ id: l.id, path: getLocationPath(locations, l.id) }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (duplicates.length > 0 && warnedFor !== form.name) {
      setWarnedFor(form.name);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit({
        name: form.name.trim(),
        category: form.category.trim(),
        locationId: form.locationId,
        quantity: Number(form.quantity),
        unit: form.unit.trim(),
        purchasedAt: toIso(form.purchasedAt),
        expiresAt: form.expiresAt ? toIso(form.expiresAt) : undefined,
        memo: form.memo.trim(),
      });
    } catch (err) {
      setError(`저장하지 못했습니다. 다시 시도해 주세요. (${String(err)})`);
      setSaving(false);
    }
  }

  return (
    <>
      <Header
        title={title}
        backHref={backHref}
        action={
          <button
            type="submit"
            form="item-form"
            // 중복 경고가 떠 있으면 경고 안의 '그래도 …' 버튼으로만 저장한다
            disabled={saving || showWarning}
            className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-on-primary disabled:opacity-50"
          >
            {saving ? "저장 중…" : submitLabel}
          </button>
        }
      />
      <form
        id="item-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 p-4"
      >
        {error && (
          <p ref={reveal} role="alert" className="text-danger">
            ⚠ {error}
          </p>
        )}
        {showWarning && (
          <div
            ref={reveal}
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-warn-line bg-warn-soft p-3"
          >
            <p className="text-warn">
              ⚠ 같은 이름의 재고가 이미 있습니다: {duplicateSummary}
            </p>
            <div className="flex gap-2">
              <Link
                href={`/?q=${encodeURIComponent(form.name.trim())}`}
                className="flex min-h-11 flex-1 items-center justify-center rounded-lg border border-line-strong bg-bg font-semibold"
              >
                기존 재고 보기
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="min-h-11 flex-1 rounded-lg bg-primary font-semibold text-on-primary disabled:opacity-50"
              >
                {saving ? "저장 중…" : `그래도 ${submitLabel}`}
              </button>
            </div>
          </div>
        )}
        <label className={field}>
          이름 *
          <input
            className={input}
            value={form.name}
            onChange={set("name")}
            required
            autoFocus
            aria-describedby={duplicates.length ? "duplicate-hint" : undefined}
          />
          {duplicates.length > 0 && (
            <span id="duplicate-hint" className="text-sm text-warn">
              ⚠ 같은 이름의 재고가 있습니다: {duplicateSummary}
            </span>
          )}
        </label>
        <label className={field}>
          위치 *
          <select
            className={input}
            value={form.locationId}
            onChange={set("locationId")}
            required
          >
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.path}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-3">
          <label className={`${field} min-w-0 flex-1`}>
            수량 *
            <input
              className={input}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={form.quantity}
              onChange={set("quantity")}
              required
            />
          </label>
          <label className={`${field} min-w-0 flex-1`}>
            단위
            <input
              className={input}
              value={form.unit}
              onChange={set("unit")}
              placeholder="개, 롤, 팩"
            />
          </label>
        </div>
        <label className={field}>
          분류
          <input
            className={input}
            value={form.category}
            onChange={set("category")}
            placeholder="생활용품, 식품"
          />
        </label>
        <label className={field}>
          입고일 *
          <input
            className={input}
            type="date"
            value={form.purchasedAt}
            onChange={set("purchasedAt")}
            required
          />
        </label>
        <label className={field}>
          유통기한 (선택)
          <input
            className={input}
            type="date"
            value={form.expiresAt}
            onChange={set("expiresAt")}
          />
        </label>
        <label className={field}>
          메모
          <textarea
            className={`${input} py-2`}
            rows={3}
            value={form.memo}
            onChange={set("memo")}
          />
        </label>
      </form>
    </>
  );
}
