"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CATEGORIES,
  STATUSES,
  type Reel,
  type Status,
} from "@/lib/types";
import {
  IN_PROGRESS_STATUSES,
  STATUS_LABELS,
  formatMonth,
} from "@/lib/constants";
import { CategoryBadge, StatusBadge } from "@/components/Badge";
import ReelEditor from "./ReelEditor";

export default function PlannerClient({
  initialMonth,
  initialMonths,
}: {
  initialMonth: string;
  initialMonths: string[];
}) {
  const [month, setMonth] = useState(initialMonth);
  const [months, setMonths] = useState<string[]>(
    initialMonths.includes(initialMonth)
      ? initialMonths
      : [initialMonth, ...initialMonths],
  );
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Reel | null>(null);
  const [creating, setCreating] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // filtros
  const [fCategory, setFCategory] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fPending, setFPending] = useState("");
  const [search, setSearch] = useState("");

  async function loadReels(m: string) {
    setLoading(true);
    const res = await fetch(`/api/reels?month=${m}`);
    const json = await res.json();
    setReels(res.ok ? json.reels : []);
    setLoading(false);
  }

  useEffect(() => {
    loadReels(month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  // --- indicadores de progreso (sobre todo el mes, sin filtrar) ---
  const progress = useMemo(() => {
    const total = reels.length;
    const publicadas = reels.filter((r) => r.status === "publicado").length;
    const enProceso = reels.filter((r) =>
      IN_PROGRESS_STATUSES.includes(r.status),
    ).length;
    const sinEmpezar = reels.filter((r) => r.status === "idea").length;
    return { total, publicadas, enProceso, sinEmpezar };
  }, [reels]);

  // --- filtrado ---
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reels.filter((r) => {
      if (fCategory && r.category !== fCategory) return false;
      if (fStatus && r.status !== fStatus) return false;
      if (fPending === "ig" && r.published_ig) return false;
      if (fPending === "tiktok" && r.published_tiktok) return false;
      if (q) {
        const hay = `${r.title ?? ""} ${r.hook ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reels, fCategory, fStatus, fPending, search]);

  // --- agrupación por semana ---
  const byWeek = useMemo(() => {
    const map = new Map<number, Reel[]>();
    for (const r of filtered) {
      const arr = map.get(r.week) ?? [];
      arr.push(r);
      map.set(r.week, arr);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [filtered]);

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function upsertLocal(reel: Reel) {
    setReels((prev) => {
      const exists = prev.some((r) => r.id === reel.id);
      return exists
        ? prev.map((r) => (r.id === reel.id ? reel : r))
        : [...prev, reel];
    });
  }

  async function patchReel(id: string, patch: Partial<Reel>) {
    // update optimista
    setReels((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
    const res = await fetch(`/api/reels/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const json = await res.json();
      upsertLocal(json.reel);
    } else {
      loadReels(month); // revertir
    }
  }

  async function removeReel(id: string) {
    if (!confirm("¿Borrar esta pieza?")) return;
    setReels((prev) => prev.filter((r) => r.id !== id));
    await fetch(`/api/reels/${id}`, { method: "DELETE" });
  }

  async function createMonth() {
    const m = prompt("Nuevo mes (formato YYYY-MM):", suggestNextMonth(month));
    if (!m) return;
    if (!/^\d{4}-\d{2}$/.test(m)) {
      alert("Formato inválido. Usá YYYY-MM, por ejemplo 2026-08.");
      return;
    }
    const dup = confirm(
      `¿Duplicar la estructura de ${formatMonth(month)} al nuevo mes? ` +
        "(Aceptar = duplicar estructura vacía; Cancelar = mes en blanco)",
    );
    await fetch("/api/months", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month: m, duplicateFrom: dup ? month : undefined }),
    });
    setMonths((prev) => (prev.includes(m) ? prev : [m, ...prev]));
    setMonth(m);
  }

  return (
    <div>
      {/* Encabezado */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Planner de contenido</h1>
          <p className="text-sm text-gray-500">
            Planificación mensual de reels para Instagram y TikTok.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
          </select>
          <button
            onClick={createMonth}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            + Mes
          </button>
          <button
            onClick={() => setCreating(true)}
            className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            + Nueva pieza
          </button>
        </div>
      </div>

      {/* Indicadores de progreso */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total del mes" value={progress.total} tone="gray" />
        <StatCard label="Publicadas" value={progress.publicadas} tone="green" />
        <StatCard label="En proceso" value={progress.enProceso} tone="orange" />
        <StatCard label="Sin empezar" value={progress.sinEmpezar} tone="slate" />
      </div>

      {/* Filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por título o hook…"
          className="min-w-[200px] flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <select
          value={fCategory}
          onChange={(e) => setFCategory(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">Todas las categorías</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={fStatus}
          onChange={(e) => setFStatus(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">Todos los estados</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          value={fPending}
          onChange={(e) => setFPending(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">Todas</option>
          <option value="ig">Pendiente en Instagram</option>
          <option value="tiktok">Pendiente en TikTok</option>
        </select>
      </div>

      {/* Tablero por semana */}
      {loading ? (
        <p className="py-12 text-center text-sm text-gray-400">Cargando…</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 py-12 text-center">
          <p className="text-sm text-gray-500">
            No hay piezas {reels.length ? "con esos filtros" : "en este mes"}.
          </p>
          {reels.length === 0 && (
            <button
              onClick={() => setCreating(true)}
              className="mt-3 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Crear la primera pieza
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {byWeek.map(([week, items]) => (
            <section key={week}>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
                Semana {week}{" "}
                <span className="font-normal text-gray-400">
                  ({items.length})
                </span>
              </h2>
              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                {items.map((r) => (
                  <ReelRow
                    key={r.id}
                    reel={r}
                    expanded={expanded.has(r.id)}
                    onToggle={() => toggleExpand(r.id)}
                    onEdit={() => setEditing(r)}
                    onDelete={() => removeReel(r.id)}
                    onQuickStatus={(s) => patchReel(r.id, { status: s })}
                    onTogglePublish={(field, v) =>
                      patchReel(r.id, { [field]: v } as Partial<Reel>)
                    }
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <ReelEditor
          month={month}
          reel={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={(reel) => {
            upsertLocal(reel);
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function suggestNextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m, 1); // m es 1-based -> siguiente mes
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "gray" | "green" | "orange" | "slate";
}) {
  const tones: Record<string, string> = {
    gray: "bg-gray-50 text-gray-900",
    green: "bg-green-50 text-green-700",
    orange: "bg-orange-50 text-orange-700",
    slate: "bg-slate-50 text-slate-700",
  };
  return (
    <div className={`rounded-2xl border border-gray-200 p-4 ${tones[tone]}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs font-medium text-gray-500">{label}</div>
    </div>
  );
}

function ReelRow({
  reel,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  onQuickStatus,
  onTogglePublish,
}: {
  reel: Reel;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onQuickStatus: (s: Status) => void;
  onTogglePublish: (field: "published_ig" | "published_tiktok", v: boolean) => void;
}) {
  return (
    <div className="border-b border-gray-100 last:border-0">
      <div className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
        <button
          onClick={onToggle}
          className="shrink-0 text-gray-400 hover:text-gray-700"
          aria-label="Expandir"
        >
          {expanded ? "▾" : "▸"}
        </button>
        <div className="w-14 shrink-0 text-xs text-gray-500">
          {reel.day ?? "—"}
          {reel.order_num != null && (
            <span className="ml-1 text-gray-300">#{reel.order_num}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-gray-900">
            {reel.title || <span className="text-gray-400">Sin título</span>}
          </div>
          {reel.hook && (
            <div className="truncate text-xs text-gray-500">{reel.hook}</div>
          )}
        </div>
        <CategoryBadge category={reel.category} />
        <select
          value={reel.status}
          onChange={(e) => onQuickStatus(e.target.value as Status)}
          className="hidden rounded-md border border-gray-200 bg-white px-2 py-1 text-xs sm:block"
          title="Cambiar estado"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <div className="sm:hidden">
          <StatusBadge status={reel.status} />
        </div>
        <button
          onClick={onEdit}
          className="rounded-md px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
        >
          Editar
        </button>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 bg-gray-50/60 px-4 py-4 text-sm">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Desarrollo / guion">
              {reel.development || "—"}
            </Field>
            <div className="space-y-3">
              <Field label="CTA en video">{reel.cta_video || "—"}</Field>
              <Field label="CTA en caption">{reel.cta_caption || "—"}</Field>
              {reel.visual_notes && (
                <Field label="Notas visuales">{reel.visual_notes}</Field>
              )}
              {reel.notes && <Field label="Notas internas">{reel.notes}</Field>}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-gray-700">
              <input
                type="checkbox"
                checked={reel.published_ig}
                onChange={(e) => onTogglePublish("published_ig", e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              Publicado en Instagram
            </label>
            <label className="flex items-center gap-2 text-xs text-gray-700">
              <input
                type="checkbox"
                checked={reel.published_tiktok}
                onChange={(e) =>
                  onTogglePublish("published_tiktok", e.target.checked)
                }
                className="h-4 w-4 rounded border-gray-300"
              />
              Publicado en TikTok
            </label>
            <button
              onClick={onDelete}
              className="ml-auto text-xs font-medium text-red-600 hover:underline"
            >
              Borrar pieza
            </button>
          </div>

          <p className="mt-3 text-xs text-gray-400">
            Creada por {reel.created_by ?? "—"} ·{" "}
            {reel.updated_by
              ? `último cambio de ${reel.updated_by} el ${new Date(
                  reel.updated_at,
                ).toLocaleString("es-AR")}`
              : "sin cambios"}
          </p>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </div>
      <div className="whitespace-pre-wrap text-sm text-gray-700">{children}</div>
    </div>
  );
}
