import { NextResponse } from "next/server";
import { getAuth } from "../_auth";
import type { ReelInput } from "@/lib/types";

// GET /api/reels?month=2026-07  -> lista de piezas del mes
export async function GET(request: Request) {
  const { supabase, user } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");

  let query = supabase.from("reels").select("*");
  if (month) query = query.eq("month", month);
  query = query
    .order("week", { ascending: true })
    .order("order_num", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ reels: data });
}

// POST /api/reels  -> crea una pieza
export async function POST(request: Request) {
  const { supabase, user, email } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = (await request.json()) as ReelInput;
  if (!body.month) {
    return NextResponse.json({ error: "Falta el mes" }, { status: 400 });
  }

  const insert = {
    ...body,
    title: body.title ?? "",
    created_by: email,
    updated_by: email,
  };

  const { data, error } = await supabase
    .from("reels")
    .insert(insert)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ reel: data }, { status: 201 });
}
