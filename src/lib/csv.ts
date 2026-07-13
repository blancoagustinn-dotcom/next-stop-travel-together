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

// Busca en los headers el primero que contenga alguna de las keywords.
function findColumn(headers: string[], keywords: string[]): string | null {
  const normHeaders = headers.map((h) => ({ raw: h, n: norm(h) }));
  for (const kw of keywords) {
    const k = norm(kw);
    const hit = normHeaders.find((h) => h.n.includes(k));
    if (hit) return hit.raw;
  }
  return null;
}

function toNumber(v: string | undefined): number {
  if (!v) return 0;
  // Saca separadores de miles y espacios; deja punto decimal.
  const cleaned = String(v).replace(/[^0-9,.-]/g, "").replace(/\.(?=\d{3}\b)/g, "");
  const n = Number(cleaned.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function toISODate(v: string | undefined): string | null {
  if (!v) return null;
  const s = String(v).trim();
  // Ya viene ISO
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  // DD/MM/YYYY o MM/DD/YYYY -> asumimos DD/MM (formato local Meta ES)
  const dmy = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (dmy) {
    let [, d, m, y] = dmy;
    if (y.length === 2) y = `20${y}`;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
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
  const colDate = findColumn(headers, [
    "fecha", "date", "publicado", "published", "hora de publicacion", "time",
  ]);
  const colReach = findColumn(headers, [
    "alcance", "reach", "impresiones", "impressions", "views", "reproducciones",
  ]);
  const colInteractions = findColumn(headers, [
    "interacciones", "interactions", "engagement", "interaccion",
  ]);
  const colLikes = findColumn(headers, ["me gusta", "likes", "reacciones", "reactions"]);
  const colComments = findColumn(headers, ["comentarios", "comments"]);
  const colShares = findColumn(headers, ["compartidos", "veces compartido", "shares", "compartir"]);
  const colSaves = findColumn(headers, ["guardados", "saves", "guardar"]);
  const colFollowers = findColumn(headers, [
    "seguidores", "followers", "follows", "nuevos seguidores", "net follows",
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

    return {
      title: colTitle ? stripNull(String(row[colTitle] ?? "")).trim() || null : null,
      date: colDate ? toISODate(row[colDate]) : null,
      reach: colReach ? Math.round(toNumber(row[colReach])) : 0,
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
