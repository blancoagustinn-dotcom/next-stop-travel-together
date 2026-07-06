import { createClient } from "@/lib/supabase/server";

// Helper compartido: devuelve el cliente de Supabase y el usuario autenticado.
// Si no hay sesión, devuelve user = null (el caller responde 401).
export async function getAuth() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user, email: user?.email ?? null };
}
