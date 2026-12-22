import "server-only";
import { deliveryDatabase } from "./birthday-gifts";

const CHUNK = 100;

/**
 * Acrescenta a cada mensagem o estágio confirmado pelo WhatsApp: 1 enviada, 2 entregue, 3 lida.
 * Usa a chave de serviço: passe somente mensagens já lidas com a sessão administrativa.
 */
export async function withDeliveryStages<T extends { provider_id: string | null }>(items: T[]) {
  const stages = new Map<string, number>();
  const ids = [...new Set(items.flatMap((item) => (item.provider_id ? [item.provider_id] : [])))];

  if (ids.length > 0 && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const db = deliveryDatabase();
    const chunks = Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) => ids.slice(i * CHUNK, (i + 1) * CHUNK));
    const results = await Promise.all(
      chunks.map((chunk) => db.from("whatsapp_delivery_receipts").select("provider_id,stage").in("provider_id", chunk))
    );
    for (const { data, error } of results) {
      if (error) console.error("whatsapp_delivery_receipts_failed", error);
      for (const row of data ?? []) {
        stages.set(row.provider_id, Math.max(stages.get(row.provider_id) ?? 0, row.stage));
      }
    }
  }

  return items.map((item) => ({ ...item, stage: (item.provider_id && stages.get(item.provider_id)) || null }));
}
