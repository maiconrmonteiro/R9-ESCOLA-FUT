import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sendText } from "@/lib/whatsapp/send";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ erro: "Não autorizado." }, { status: 401 });
  }
  const { Z_API_INSTANCE_ID: instance, Z_API_TOKEN: token, Z_API_CLIENT_TOKEN: clientToken,
    SUPABASE_SERVICE_ROLE_KEY: key, NEXT_PUBLIC_SUPABASE_URL: url } = process.env;
  if (!instance || !token || !clientToken || !key || !url) {
    return Response.json({ erro: "Configuração de envio incompleta." }, { status: 503 });
  }
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc("claim_whatsapp").maybeSingle<{ item_id: number; phone: string; message: string; attempts: number }>();
  if (error) {
    console.error("whatsapp_cron_claim_failed", { code: error.code, message: error.message, details: error.details, hint: error.hint });
    return Response.json({ erro: "Falha ao reservar envio." }, { status: 503 });
  }
  if (!data) return Response.json({ processados: 0 });
  const result = await sendText({ instance, token, clientToken }, data.phone, data.message, data.attempts);
  const saved = await db.rpc("finish_whatsapp", { p_id: data.item_id, p_status: result.status,
    p_provider: result.provider, p_detail: result.detail, p_delay: result.delay });
  if (saved.error || !saved.data) return Response.json({ erro: "Resultado pendente de conferência." }, { status: 503 });
  return Response.json({ processados: 1, status: result.status });
}
