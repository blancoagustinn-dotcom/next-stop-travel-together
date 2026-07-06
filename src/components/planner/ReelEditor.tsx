"use client";

import { useState } from "react";
import {
  CATEGORIES,
  STATUSES,
  WEEKDAYS,
  type Reel,
  type ReelInput,
} from "@/lib/types";
import { STATUS_LABELS } from "@/lib/constants";

interface Props {
  month: string;
  reel: Reel | null; // null = crear
  onClose: () => void;
  onSaved: (reel: Reel) => void;
}

const inputCls =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";
const labelCls = "mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500";

export default function ReelEditor({ month, reel, onClose, onSaved }: Props) {
  const isEdit = !!reel;
  const [form, setForm] = useState<ReelInput>({
    month,
    week: reel?.week ?? 1,
    day: reel?.day ?? "Lunes",
    date: reel?.date ?? null,
    order_num: reel?.order_num ?? null,
    title: reel?.title ?? "",
    category: reel?.category ?? "Storytelling",
    hook: reel?.hook ?? "",
    development: reel?.development ?? "",
    visual_notes: reel?.visual_notes ?? "",
    cta_video: reel?.cta_video ?? "",
    cta_caption: reel?.cta_caption ?? "",
    status: reel?.status ?? "idea",
    published_ig: reel?.published_ig ?? false,
    published_tiktok: reel?.published_tiktok ?? false,
    notes: reel?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof ReelInput>(key: K, value: ReelInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const url = isEdit ? `/api/reels/${reel!.id}` : "/api/reels";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, month }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al guardar");
      onSaved(json.reel);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-2xl rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <h2 className="text-lg font-semibold">
            {isEdit ? "Editar pieza" : "Nueva pieza"}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 px-6 py-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>Título / gancho corto</label>
            <input
              className={inputCls}
              value={form.title ?? ""}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Ej: El error que arruina tu viaje"
            />
          </div>

          <div>
            <label className={labelCls}>Semana</label>
            <select
              className={inputCls}
              value={form.week}
              onChange={(e) => set("week", Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5].map((w) => (
                <option key={w} value={w}>
                  Semana {w}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Día</label>
            <select
              className={inputCls}
              value={form.day ?? ""}
              onChange={(e) => set("day", e.target.value)}
            >
              {WEEKDAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Fecha específica (opcional)</label>
            <input
              type="date"
              className={inputCls}
              value={form.date ?? ""}
              onChange={(e) => set("date", e.target.value || null)}
            />
          </div>
          <div>
            <label className={labelCls}>N° de reel / orden</label>
            <input
              type="number"
              className={inputCls}
              value={form.order_num ?? ""}
              onChange={(e) =>
                set("order_num", e.target.value ? Number(e.target.value) : null)
              }
            />
          </div>

          <div>
            <label className={labelCls}>Categoría</label>
            <select
              className={inputCls}
              value={form.category}
              onChange={(e) => set("category", e.target.value as any)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Estado de producción</label>
            <select
              className={inputCls}
              value={form.status}
              onChange={(e) => set("status", e.target.value as any)}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Hook / audio (0-3s)</label>
            <input
              className={inputCls}
              value={form.hook ?? ""}
              onChange={(e) => set("hook", e.target.value)}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Desarrollo / guion completo</label>
            <textarea
              className={`${inputCls} min-h-[120px]`}
              value={form.development ?? ""}
              onChange={(e) => set("development", e.target.value)}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Notas visuales (opcional)</label>
            <textarea
              className={`${inputCls} min-h-[60px]`}
              value={form.visual_notes ?? ""}
              onChange={(e) => set("visual_notes", e.target.value)}
            />
          </div>

          <div>
            <label className={labelCls}>CTA en video</label>
            <input
              className={inputCls}
              value={form.cta_video ?? ""}
              onChange={(e) => set("cta_video", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>CTA en caption</label>
            <input
              className={inputCls}
              value={form.cta_caption ?? ""}
              onChange={(e) => set("cta_caption", e.target.value)}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Notas internas (opcional)</label>
            <textarea
              className={`${inputCls} min-h-[60px]`}
              value={form.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>

          <div className="flex items-center gap-6 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.published_ig ?? false}
                onChange={(e) => set("published_ig", e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              Publicado en Instagram
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.published_tiktok ?? false}
                onChange={(e) => set("published_tiktok", e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              Publicado en TikTok
            </label>
          </div>
        </div>

        {error && (
          <p className="mx-6 mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-gray-100 px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            Cancelar
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}
