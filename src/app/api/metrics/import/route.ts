import { NextResponse } from "next/server";
import { getAuth } from "../../_auth";
import {
  parseTabular,
  extractMetricRows,
  matchReel,
  type MatchTarget,
} from "@/lib/csv";
import type { Platform } from "@/lib/types";

export const runtime = "nodejs";

// POST /api/metrics/import  (multipart/form-data)
//   file: CSV/XLSX exportado de Meta o TikTok
//   platform: "ig" | "tiktok"
//   month: "2026-07"
export async function POST(request: Request) {
  const { supabase, user } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  const platform = (form.get("platform") as Platform) || "ig";
  const month = form.get("month") as string;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Falta el archivo" }, { status: 400 });
  }
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: "Mes inválido" }, { status: 400 });
  }

  let parsed;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const { rows } = parseTabular(file.name, buffer);
    parsed = extractMetricRows(rows, platform);
  } catch (err) {
    return NextResponse.json(
      { error: "No se pudo leer el archivo. ¿Es un CSV/XLSX válido?" },
      { status: 400 },
    );
  }

  if (!parsed.length) {
    return NextResponse.json(
      { error: "El archivo no tiene filas de datos." },
      { status: 400 },
    );
  }

  // Piezas del mes para matchear.
  const { data: reels, error: reelsErr } = await supabase
    .from("reels")
    .select("id, title, date")
    .eq("month", month);
  if (reelsErr)
    return NextResponse.json({ error: reelsErr.message }, { status: 500 });

  const targets: MatchTarget[] = (reels ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    date: r.date,
  }));

  let matched = 0;
  const toInsert = parsed.map((p) => {
    const reel_id = matchReel(p, targets);
    if (reel_id) matched++;
    return {
      reel_id,
      platform: p.platform,
      month,
      reach: p.reach,
      interactions: p.interactions,
      followers_gained: p.followers_gained,
      raw_source_row: p.raw,
    };
  });

  // Re-import limpio: borramos las métricas previas de ese mes+plataforma.
  const { error: delErr } = await supabase
    .from("metrics")
    .delete()
    .eq("month", month)
    .eq("platform", platform);
  if (delErr)
    return NextResponse.json({ error: delErr.message }, { status: 500 });

  const { error: insErr } = await supabase.from("metrics").insert(toInsert);
  if (insErr)
    return NextResponse.json({ error: insErr.message }, { status: 500 });

  const total = toInsert.length;
  return NextResponse.json({
    total,
    matched,
    unmatched: total - matched,
    matchRate: total ? matched / total : 0,
  });
}
