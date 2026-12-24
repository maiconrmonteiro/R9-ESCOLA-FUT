import { requireAdmin } from "@/lib/supabase/require-admin";
import { renderChristmasCard } from "@/lib/whatsapp/christmas-card";

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin.ok) return new Response(null, { status: admin.status });
  const name = new URL(request.url).searchParams.get("nome")?.trim();
  if (!name || name.length > 120) return new Response(null, { status: 400 });
  return renderChristmasCard(name);
}
