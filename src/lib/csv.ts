import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { Platform } from "./types";

// ==========================================================================
// Importador tolerante de exports de Meta Business Suite / TikTok.
// Los nombres de columna varían entre exports, así que buscamos por
// palabras clave (en español e inglés) en vez de nombres exactos.
// ==========================================================================

export interface ParsedMetricRow {
  title: string | null;
  date: string | null; // ISO "YYYY-MM-DD" si se pudo parsear
  reach: number;
  interactions: number;
  followers_gained: number;
  platform: Platform;
  raw: Record<string, string>;
}

// Postgres (jsonb/text) no soporta el caracter nulo (char code 0). Lo sacamos
// de cualquier texto antes de guardarlo, o el insert falla con
// "unsupported Unicode escape sequence".
const NULL_CHAR = String.fromCharCode(0);
function stripNull(s: string): string {
  return s.split(NULL_CHAR).join("");
}

// Detecta la codificación por el BOM y decodifica correctamente.
// Muchos exports de Excel/Meta vienen en UTF-16, que leído como UTF-8
// mete caracteres nulos entre cada letra.
function decodeBuffer(buffer: Buffer): string {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.toString("utf16le", 2); // UTF-16 LE
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    // UTF-16 BE: invertimos los bytes y leemos como LE
    const swapped = Buffer.from(buffer.subarray(2));
    for (let i = 0; i + 1 < swapped.length; i += 2) {
      const t = swapped[i];
      swapped[i] = swapped[i + 1];
      swapped[i + 1] = t;
    }
    return swapped.toString("utf16le");
  }
  let text = buffer.toString("utf8");
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // saca BOM de UTF-8
  return text;
}

// Limpia null bytes de todos los valores de una fila (para el jsonb).
function sanitizeRow(row: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    out[stripNull(String(k))] = typeof v === "string" ? stripNull(v) : v;
  }
  return out;
}

// Convierte un archivo (CSV o XLSX) en filas tipo objeto {header: valor}.
export function parseTabular(
  fileName: string,
  buffer: Buffer,
): { headers: string[]; rows: Record<string, string>[] } {
  const isExcel = /\.(xlsx|xls)$/i.test(fileName);

  if (isExcel) {
    const wb = XLSX.read(buffer, { type: "buffer" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, {
      defval: "",
      raw: false,
    });
    const headers = rows.length ? Object.keys(rows[0]) : [];
    return { headers, rows };
  }

  // CSV / TSV
  const text = stripNull(decodeBuffer(buffer));
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  const rows = (parsed.data || []).filter(
    (r) => r && Object.keys(r).length > 0,
  );
  const headers = parsed.meta.fields ?? (rows.length ? Object.keys(rows[0]) : []);
  return { headers, rows };
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, ""); // saca tildes/diacríticos
}

// Devuelve el primer header que contenga alguna de las keywords.
function findColumn(headers: string[], keywords: string[]): string | null {
  const normHeaders = headers.map((h) => ({ raw: h, n: norm(h) }));
  for (const kw of keywords) {
    const k = norm(kw);
    const hit = normHeaders.find((h) => h.n.includes(k));
    if (hit) return hit.raw;
  }
  return null;
}

// Devuelve TODOS los headers candidatos, en orden de preferencia.
function findColumns(headers: string[], keywords: string[]): string[] {
  const normHeaders = headers.map((h) => ({ raw: h, n: norm(h) }));
  const out: string[] = [];
  for (const kw of keywords) {
    const k = norm(kw);
    for (const h of normHeaders) {
      if (h.n.includes(k) && !out.includes(h.raw)) out.push(h.raw);
    }
  }
  return out;
}

function toNumber(v: string | undefined): number {
  if (!v) return 0;
  // Saca separadores de miles y espacios; deja punto decimal.
  const cleaned = String(v).replace(/[^0-9,.-]/g, "").replace(/\.(?=\d{3}\b)/g, "");
  const n = Number(cleaned.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

// --- Fechas ---------------------------------------------------------------
type DateOrder = "mdy" | "dmy";

// Parte una fecha tipo "06/15/2026 13:00" o "15-06-2026" en sus componentes.
function parseDateParts(v: string | undefined): { a: number; b: number; y: number } | null {
  if (!v) return null;
  const m = String(v).trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (!m) return null;
  let y = Number(m[3]);
  if (m[3].length === 2) y = 2000 + y;
  return { a: Number(m[1]), b: Number(m[2]), y };
}

function isISO(v: string | undefined): string | null {
  if (!v) return null;
  const m = String(v).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

// ¿El archivo usa MM/DD/YYYY o DD/MM/YYYY? Lo deducimos mirando todos los
// valores: si algún primer componente es > 12, es DD/MM; si algún segundo
// componente es > 12, es MM/DD. Meta suele exportar en MM/DD (formato US).
function detectDateOrder(values: (string | undefined)[]): DateOrder {
  let looksMDY = false;
  let looksDMY = false;
  for (const v of values) {
    const p = parseDateParts(v);
    if (!p) continue;
    if (p.a > 12) looksDMY = true;
    if (p.b > 12) looksMDY = true;
  }
  if (looksMDY && !looksDMY) return "mdy";
  if (looksDMY && !looksMDY) return "dmy";
  return "mdy"; // por defecto, formato de Meta
}

function toISODate(v: string | undefined, order: DateOrder): string | null {
  const iso = isISO(v);
  if (iso) return iso;

  const p = parseDateParts(v);
  if (p) {
    const month = order === "mdy" ? p.a : p.b;
    const day = order === "mdy" ? p.b : p.a;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${p.y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  const parsed = new Date(String(v ?? ""));
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return null;
}

// Entre varias columnas candidatas a "fecha", elige la que realmente tenga
// fechas. Necesario porque Meta exporta una columna "Fecha" cuyo valor es
// "Total" (es la etiqueta de agregación, no una fecha).
function pickDateColumn(
  rows: Record<string, string>[],
  candidates: string[],
): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const c of candidates) {
    let score = 0;
    for (const r of rows) {
      const v = r[c];
      if (isISO(v) || parseDateParts(v)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return bestScore > 0 ? best : null;
}

// Mapea filas crudas a métricas normalizadas.
export function extractMetricRows(
  rows: Record<string, string>[],
  platform: Platform,
): ParsedMetricRow[] {
  if (!rows.length) return [];
  const headers = Object.keys(rows[0]);

  const colTitle = findColumn(headers, [
    "titulo", "title", "descripcion", "description", "publicacion",
    "post", "caption", "nombre", "contenido",
  ]);

  // La fecha se elige entre candidatas, quedándonos con la que tenga
  // fechas de verdad (Meta trae una columna "Fecha" que dice "Total").
  const dateCandidates = findColumns(headers, [
    "hora de publicacion", "fecha de publicacion", "publication time",
    "publish time", "publicado", "published", "date", "fecha", "hora", "time",
  ]);
  const colDate = pickDateColumn(rows, dateCandidates);
  const dateOrder = colDate
    ? detectDateOrder(rows.map((r) => r[colDate]))
    : "mdy";

  const colReach = findColumn(headers, [
    "alcance", "reach", "impresiones", "impressions",
  ]);
  const colViews = findColumn(headers, [
    "visualizaciones", "reproducciones", "views", "plays",
  ]);
  const colInteractions = findColumn(headers, [
    "interacciones", "interactions", "engagement", "interaccion",
  ]);
  const colLikes = findColumn(headers, [
    "me gusta", "likes", "reacciones", "reactions",
  ]);
  const colComments = findColumn(headers, ["comentarios", "comments"]);
  const colShares = findColumn(headers, [
    "veces que se compartio", "compartidos", "compartido", "compartio",
    "shares", "compartir",
  ]);
  const colSaves = findColumn(headers, [
    "veces que se guardo", "guardados", "guardado", "guardo", "saves",
  ]);
  const colFollowers = findColumn(headers, [
    "seguimientos", "nuevos seguidores", "seguidores", "net follows",
    "followers", "follows",
  ]);

  return rows.map((row) => {
    let interactions = colInteractions ? toNumber(row[colInteractions]) : 0;
    if (!interactions) {
      // No hay columna única: sumamos likes + comentarios + compartidos + guardados.
      interactions =
        (colLikes ? toNumber(row[colLikes]) : 0) +
        (colComments ? toNumber(row[colComments]) : 0) +
        (colShares ? toNumber(row[colShares]) : 0) +
        (colSaves ? toNumber(row[colSaves]) : 0);
    }

    // Si no hay "Alcance", usamos visualizaciones como aproximación.
    const reach = colReach
      ? Math.round(toNumber(row[colReach]))
      : colViews
        ? Math.round(toNumber(row[colViews]))
        : 0;

    return {
      title: colTitle ? stripNull(String(row[colTitle] ?? "")).trim() || null : null,
      date: colDate ? toISODate(row[colDate], dateOrder) : null,
      reach,
      interactions: Math.round(interactions),
      followers_gained: colFollowers ? Math.round(toNumber(row[colFollowers])) : 0,
      platform,
      raw: sanitizeRow(row),
    };
  });
}

// Matchea filas de métricas contra las piezas del planner (por fecha + título).
export interface MatchTarget {
  id: string;
  title: string;
  date: string | null;
}

export function matchReel(
  parsed: ParsedMetricRow,
  targets: MatchTarget[],
): string | null {
  // 1) Match exacto por fecha.
  if (parsed.date) {
    const sameDate = targets.filter((t) => t.date === parsed.date);
    if (sameDate.length === 1) return sameDate[0].id;
    if (sameDate.length > 1 && parsed.title) {
      const byTitle = sameDate.find((t) =>
        titleSimilar(t.title, parsed.title!),
      );
      if (byTitle) return byTitle.id;
    }
  }
  // 2) Match por título similar.
  if (parsed.title) {
    const byTitle = targets.find((t) => titleSimilar(t.title, parsed.title!));
    if (byTitle) return byTitle.id;
  }
  return null;
}

function titleSimilar(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  // Uno contiene al otro (el caption suele incluir el título).
  if (na.includes(nb) || nb.includes(na)) return true;
  // Solapamiento de palabras significativas.
  const wa = new Set(na.split(/\s+/).filter((w) => w.length > 3));
  const wb = new Set(nb.split(/\s+/).filter((w) => w.length > 3));
  if (!wa.size || !wb.size) return false;
  let common = 0;
  wa.forEach((w) => {
    if (wb.has(w)) common++;
  });
  const ratio = common / Math.min(wa.size, wb.size);
  return ratio >= 0.6;
}
