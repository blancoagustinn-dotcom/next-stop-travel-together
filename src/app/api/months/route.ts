import { NextResponse } from "next/server";
import { getAuth } from "../_auth";

// GET /api/months  -> lista de meses existentes (distinct), más nuevo primero
export async function GET() {
  const { supabase, user } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { data, error } = await supabase.from("reels").select("month");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const months = Array.from(new Set((data ?? []).map((r) => r.month))).sort(
    (a, b) => b.localeCompare(a),
  );
  return NextResponse.json({ months });
}

// POST /api/months  { month, duplicateFrom? }
// Crea un mes. Si viene duplicateFrom, copia la ESTRUCTURA (semana, día,
// orden, categoría, título) del mes fuente, reseteando estado y publicaciones.
export async function POST(request: Request) {
  const { supabase, user, email } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { month, duplicateFrom } = (await request.json()) as {
    month?: string;
    duplicateFrom?: string;
  };
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json(
      { error: "Mes inválido (usá formato YYYY-MM)" },
      { status: 400 },
    );
  }

  if (!duplicateFrom) {
    // Mes vacío: no hay nada que persistir todavía; el cliente lo selecciona
    // y las piezas se crean a demanda.
    return NextResponse.json({ month, created: 0 });
  }

  const { data: source, error: srcErr } = await supabase
    .from("reels")
    .select("*")
    .eq("month", duplicateFrom);
  if (srcErr) return NextResponse.json({ error: srcErr.message }, { status: 500 });

  const skeleton = (source ?? []).map((r) => ({
    month,
    week: r.week,
    day: r.day,
    order_num: r.order_num,
    title: r.title,
    category: r.category,
    hook: r.hook,
    development: null,
    visual_notes: null,
    cta_video: r.cta_video,
    cta_caption: r.cta_caption,
    status: "idea",
    published_ig: false,
    published_tiktok: false,
    notes: null,
    created_by: email,
    updated_by: email,
  }));

  if (skeleton.length === 0) {
    return NextResponse.json({ month, created: 0 });
  }

  const { error } = await supabase.from("reels").insert(skeleton);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ month, created: skeleton.length });
}
