import { createClient as createServiceClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { sendText } from "@/lib/whatsapp/send";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  if (process.env.WHATSAPP_MODULE_ACTIVE === "false") {
    return Response.json(
      { erro: "Módulo de comunicados inativo no momento. Procure o desenvolvedor para ativar os envios." },
      { status: 403 }
    );
  }

  const sessionDb = await createClient();
  const { data: { user } } = await sessionDb.auth.getUser();
  if (!user) return Response.json({ erro: "Login necessário." }, { status: 401 });

  const { data: adminProfile } = await sessionDb
    .from("admin_profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();
  if (!adminProfile) return Response.json({ erro: "Acesso administrativo necessário." }, { status: 403 });

  const {
    Z_API_INSTANCE_ID: instance,
    Z_API_TOKEN: token,
    Z_API_CLIENT_TOKEN: clientToken,
    SUPABASE_SERVICE_ROLE_KEY: key,
    NEXT_PUBLIC_SUPABASE_URL: url,
  } = process.env;

  if (!instance || !token || !clientToken || !key || !url) {
    return Response.json({ erro: "Configuração de envio incompleta." }, { status: 503 });
  }

  const db = createServiceClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db
    .rpc("claim_whatsapp")
    .maybeSingle<{ item_id: number; phone: string; message: string; attempts: number }>();

  if (error) {
    console.error("whatsapp_process_claim_failed", error);
    return Response.json({ erro: "Falha ao reservar envio." }, { status: 503 });
  }

  if (!data) {
    const [pendingResult, dispatchResult] = await Promise.all([
      db.from("whatsapp_queue").select("id", { count: "exact", head: true }).eq("status", "pending"),
      db.from("whatsapp_dispatch").select("next_at").eq("singleton", true).maybeSingle<{ next_at: string }>(),
    ]);
    const pendentes = pendingResult.count ?? 0;
    const nextAtMs = dispatchResult.data?.next_at ? Date.parse(dispatchResult.data.next_at) : 0;
    const aguardarSegundos = pendentes > 0
      ? Math.max(2, Math.ceil((nextAtMs - Date.now()) / 1000))
      : 0;
    return Response.json({ processados: 0, pendentes, aguardarSegundos });
  }

  const result = await sendText({ instance, token, clientToken }, data.phone, data.message, data.attempts);
  const saved = await db.rpc("finish_whatsapp", {
    p_id: data.item_id,
    p_status: result.status,
    p_provider: result.provider,
    p_detail: result.detail,
    p_delay: result.delay,
  });

  if (saved.error || !saved.data) {
    return Response.json({ erro: "Resultado pendente de conferência." }, { status: 503 });
  }

  const { count } = await db
    .from("whatsapp_queue")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  const pendentes = count ?? 0;
  const aguardarSegundos = pendentes > 0 ? Math.max(60, result.delay) : 0;

  return Response.json({
    processados: 1,
    status: result.status,
    pendentes,
    aguardarSegundos,
  });
}
