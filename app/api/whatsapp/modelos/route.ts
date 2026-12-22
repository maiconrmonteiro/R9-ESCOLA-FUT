import { z } from "zod";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { templateError } from "@/lib/whatsapp/birthday-templates";
import { saveTemplates } from "@/lib/whatsapp/birthday-template-store";

const payload = z.object({ modelos: z.record(z.string(), z.string()) });

export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return Response.json({ erro: auth.error }, { status: auth.status });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ erro: "Configuração do banco incompleta." }, { status: 503 });
  }

  const parsed = payload.safeParse(await request.json().catch(() => null));
  if (!parsed.success || Object.keys(parsed.data.modelos).length === 0) {
    return Response.json({ erro: "Nenhuma alteração válida para salvar." }, { status: 400 });
  }
  for (const [key, body] of Object.entries(parsed.data.modelos)) {
    const error = templateError(key, body);
    if (error) return Response.json({ erro: error, modelo: key }, { status: 400 });
  }

  const result = await saveTemplates(parsed.data.modelos);
  if (result === "missing") {
    return Response.json(
      { erro: "Falta a tabela de modelos no Supabase. Execute a migração 202612220008_birthday_templates.sql no SQL Editor." },
      { status: 503 }
    );
  }
  if (result === "error") return Response.json({ erro: "Não foi possível salvar. Tente novamente." }, { status: 503 });
  return Response.json({ ok: true });
}
