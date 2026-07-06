import { NextResponse } from "next/server";
import { getAuth } from "../_auth";
import { computeStats } from "@/lib/analysis";
import { generateNarrative } from "@/lib/anthropic";
import type { Metric, Reel } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

// GET /api/report?month=2026-07  -> informe guardado más reciente del mes
export async function GET(request: Request) {
  const { supabase, user } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");
  if (!month) return NextResponse.json({ error: "Falta el mes" }, { status: 400 });

  const { data, error } = await supabase
    .from("monthly_reports")
    .select("*")
    .eq("month", month)
    .order("generated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ report: data });
}

// POST /api/report  { month }  -> genera y guarda el informe on-demand
export async function POST(request: Request) {
  const { supabase, user, email } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { month } = (await request.json()) as { month?: string };
  if (!month) return NextResponse.json({ error: "Falta el mes" }, { status: 400 });

  const [{ data: reels, error: rErr }, { data: metrics, error: mErr }] =
    await Promise.all([
      supabase.from("reels").select("*").eq("month", month),
      supabase.from("metrics").select("*").eq("month", month),
    ]);

  if (rErr) return NextResponse.json({ error: rErr.message }, { status: 500 });
  if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 });

  if (!metrics || metrics.length === 0) {
    return NextResponse.json(
      {
        error:
          "No hay métricas cargadas para este mes. Importá un export de Meta/TikTok primero.",
      },
      { status: 400 },
    );
  }

  const stats = computeStats(
    month,
    (reels ?? []) as Reel[],
    (metrics ?? []) as Metric[],
  );
  const narrative = await generateNarrative(stats);

  // Reemplazamos el informe anterior del mes por el nuevo.
  await supabase.from("monthly_reports").delete().eq("month", month);

  const { data, error } = await supabase
    .from("monthly_reports")
    .insert({
      month,
      summary: narrative.summary,
      recommendations: narrative.recommendations,
      stats,
      generated_by: email,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ report: data, usedLLM: narrative.usedLLM });
}
