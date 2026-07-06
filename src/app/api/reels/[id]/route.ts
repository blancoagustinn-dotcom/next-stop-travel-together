import { NextResponse } from "next/server";
import { getAuth } from "../../_auth";
import type { ReelInput } from "@/lib/types";

// PATCH /api/reels/:id  -> actualiza una pieza
export async function PATCH(
  request: Request,
  { params }: { params: { id: string } },
) {
  const { supabase, user, email } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = (await request.json()) as ReelInput;

  // No dejamos pisar metadatos del sistema desde el body.
  const update: Record<string, unknown> = { ...body, updated_by: email };
  delete update.created_by;
  delete update.created_at;
  delete update.id;

  const { data, error } = await supabase
    .from("reels")
    .update(update)
    .eq("id", params.id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ reel: data });
}

// DELETE /api/reels/:id  -> borra una pieza
export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const { supabase, user } = await getAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { error } = await supabase.from("reels").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
