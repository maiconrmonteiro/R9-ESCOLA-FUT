import { createClient } from "@/lib/supabase/server";

export async function requireAdmin() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false as const, status: 401, error: "Login necessário." };
  const { data: profile } = await db.from("admin_profiles").select("id").eq("id", user.id).maybeSingle();
  if (!profile) return { ok: false as const, status: 403, error: "Acesso administrativo necessário." };
  return { ok: true as const };
}
