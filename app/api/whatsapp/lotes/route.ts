import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { withDeliveryStages } from "@/lib/whatsapp/delivery-stages";

const telefone = z.string().trim().regex(/^\+?[\d ().-]+$/)
  .transform(value => value.replace(/\D/g, ""))
  .transform(value => [10, 11].includes(value.length) ? "55" + value : value)
  .pipe(z.string().regex(/^55[1-9]\d{9,10}$/));
const lote = z.object({
  loteId: z.string().uuid(),
  mensagem: z.string().trim().min(1).max(4096),
  telefones: z.array(telefone).min(1).max(500),
});

export async function POST(request: Request) {
  if (process.env.WHATSAPP_MODULE_ACTIVE === "false") {
    return Response.json(
      { erro: "Módulo de comunicados inativo no momento. Procure o desenvolvedor para ativar os envios." },
      { status: 403 }
    );
  }
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ erro: "Login necessário." }, { status: 401 });
  const parsed = lote.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ erro: "Lote, mensagem ou telefones inválidos." }, { status: 400 });
  const { loteId, mensagem, telefones } = parsed.data;
  const phones = [...new Set(telefones)];
  const { data, error } = await db.rpc("enqueue_whatsapp", { p_id: loteId, p_message: mensagem, p_phones: phones });
  if (error) {
    if (error.code === "42501") return Response.json({ erro: "Acesso administrativo necessário." }, { status: 403 });
    if (error.code === "23505") return Response.json({ erro: "Identificador já utilizado para outro lote." }, { status: 409 });
    return Response.json({ erro: "Falha ao registrar lote." }, { status: 503 });
  }
  return Response.json({ loteId, destinatarios: phones.length, criado: data }, { status: data ? 202 : 200 });
}

export async function GET(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ erro: "Login necessário." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("loteId");
  if (!z.string().uuid().safeParse(id).success) return Response.json({ erro: "Lote inválido." }, { status: 400 });
  const { data, error } = await db.from("whatsapp_queue").select("phone,status,attempts,provider_id,detail")
    .eq("batch_id", id!).order("id");
  if (error) return Response.json({ erro: "Falha na consulta." }, { status: 503 });
  if (!data.length) return Response.json({ erro: "Lote não encontrado." }, { status: 404 });
  return Response.json({ loteId: id, mensagens: await withDeliveryStages(data) }, { headers: { "Cache-Control": "private, no-store" } });
}
