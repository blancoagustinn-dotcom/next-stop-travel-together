import { NextResponse } from "next/server";
import { getAuth } from "../_auth";

// GET /api/metrics?month=2026-07  -> métricas crudas del mes (para tablas)
export async function GET(request: Request) {
  const { supabase, user } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");
  if (!month) return NextResponse.json({ error: "Falta el mes" }, { status: 400 });

  const { data, error } = await supabase
    .from("metrics")
    .select("*")
    .eq("month", month);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ metrics: data });
}
