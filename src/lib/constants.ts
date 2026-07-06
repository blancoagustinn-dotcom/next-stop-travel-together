import type { Category, Status } from "./types";

// Etiquetas y colores para mostrar categorías y estados en la UI.

export const CATEGORY_STYLES: Record<Category, string> = {
  Error: "bg-red-100 text-red-800 border-red-200",
  Debate: "bg-purple-100 text-purple-800 border-purple-200",
  Storytelling: "bg-blue-100 text-blue-800 border-blue-200",
  "Servicio/Venta": "bg-green-100 text-green-800 border-green-200",
  "Servicio VIP": "bg-amber-100 text-amber-800 border-amber-200",
};

export const STATUS_LABELS: Record<Status, string> = {
  idea: "Idea",
  guion: "Guion",
  grabado: "Grabado",
  editado: "Editado",
  publicado: "Publicado",
};

export const STATUS_STYLES: Record<Status, string> = {
  idea: "bg-gray-100 text-gray-700 border-gray-200",
  guion: "bg-sky-100 text-sky-800 border-sky-200",
  grabado: "bg-indigo-100 text-indigo-800 border-indigo-200",
  editado: "bg-orange-100 text-orange-800 border-orange-200",
  publicado: "bg-green-100 text-green-800 border-green-200",
};

// Estados que cuentan como "en proceso" para los indicadores de progreso.
export const IN_PROGRESS_STATUSES: Status[] = ["guion", "grabado", "editado"];

// Devuelve el mes actual en formato "YYYY-MM".
export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

// "2026-07" -> "Julio 2026"
const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export function formatMonth(month: string): string {
  const [y, m] = month.split("-");
  const idx = Number(m) - 1;
  if (Number.isNaN(idx) || idx < 0 || idx > 11) return month;
  return `${MONTH_NAMES[idx]} ${y}`;
}
