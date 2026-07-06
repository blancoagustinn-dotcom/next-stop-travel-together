// Tipos compartidos en toda la app.

export const CATEGORIES = [
  "Error",
  "Debate",
  "Storytelling",
  "Servicio/Venta",
  "Servicio VIP",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const STATUSES = [
  "idea",
  "guion",
  "grabado",
  "editado",
  "publicado",
] as const;
export type Status = (typeof STATUSES)[number];

export const PLATFORMS = ["ig", "tiktok"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const WEEKDAYS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

export interface Reel {
  id: string;
  month: string; // "2026-07"
  week: number; // 1..5
  day: string | null;
  date: string | null; // "2026-07-06"
  order_num: number | null;
  title: string;
  category: Category;
  hook: string | null;
  development: string | null;
  visual_notes: string | null;
  cta_video: string | null;
  cta_caption: string | null;
  status: Status;
  published_ig: boolean;
  published_tiktok: boolean;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

// Campos que el usuario puede crear/editar (sin metadatos del sistema).
export type ReelInput = Partial<
  Omit<Reel, "id" | "created_at" | "updated_at" | "created_by" | "updated_by">
>;

export interface Metric {
  id: string;
  reel_id: string | null;
  platform: Platform;
  month: string;
  reach: number;
  interactions: number;
  followers_gained: number;
  raw_source_row: Record<string, unknown> | null;
  created_at: string;
}

export interface Recommendation {
  title: string;
  detail: string;
}

export interface ReportStats {
  month: string;
  totalReach: number;
  totalInteractions: number;
  totalFollowersGained: number;
  avgEngagementRate: number; // interacciones / alcance
  matchedRows: number;
  totalRows: number;
  matchRate: number; // 0..1
  categoryRanking: {
    category: string;
    pieces: number;
    avgReach: number;
    avgInteractions: number;
    avgEngagementRate: number;
  }[];
  weekdayRanking: {
    day: string;
    pieces: number;
    avgReach: number;
    avgEngagementRate: number;
  }[];
  bestPieces: { title: string; category: string; reach: number; engagementRate: number }[];
  worstPieces: { title: string; category: string; reach: number; engagementRate: number }[];
}

export interface MonthlyReport {
  id: string;
  month: string;
  summary: string | null;
  recommendations: Recommendation[] | null;
  stats: ReportStats | null;
  generated_by: string | null;
  generated_at: string;
}
