import "server-only";
import { GIFT_BUTTON_LABEL } from "./birthdays";
import { deliveryDatabase } from "./birthday-gifts-db";
import { loadTemplates } from "./birthday-template-store";
import { fillTemplate, templateKey } from "./birthday-templates";
import { sendImageButton, type Config } from "./send";

export const giftPrefix = "rs9-presente-";
export const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export { deliveryDatabase };

export function giftDatabase() {
  return deliveryDatabase().from("whatsapp_birthday_gifts");
}

export async function sendBirthdayInvitation(config: Config, phone: string, name: string, guardian: string, age: number, variant: number,
  upcoming?: { weekdayLabel: string; dateLabel: string }, isPreview = false) {
  const failed = (detail: string) => ({ status: "failed" as const, detail, provider: null });
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  if (!base || !URL.canParse(base) || new URL(base).protocol !== "https:") {
    return failed("Defina NEXT_PUBLIC_SITE_URL com o endereço HTTPS público da escola.");
  }
  if (!process.env.Z_API_WEBHOOK_SECRET) {
    return failed("Defina Z_API_WEBHOOK_SECRET neste ambiente com a mesma senha usada na URL do webhook da Z-API.");
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return failed("Confira NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY neste ambiente.");
  }
  const campaign = upcoming ? "semanal" : "dia";
  const templates = await loadTemplates();
  if (!templates) return failed("Não foi possível carregar os modelos de mensagem no Supabase.");
  const { data, error } = await giftDatabase().insert({
    phone, athlete_name: name, age, variant_index: variant, campaign,
    is_preview: isPreview, invitation_result: "sending",
  }).select("id").single();
  if (error) {
    if ((error.code === "PGRST204" || error.code === "42703") && error.message.includes("campaign")) {
      return failed("Falta a coluna campaign no Supabase. Execute a migração 202612220006_weekly_gift_campaign.sql no SQL Editor.");
    }
    return failed("Falha ao registrar o convite de aniversário no Supabase" + (error.code ? " (" + error.code + ")." : "."));
  }
  if (!data) return failed("O banco não retornou o identificador do convite.");
  const image = new URL("/api/whatsapp/cartao/" + data.id, base).href;
  const message = fillTemplate(templates[templateKey(campaign, "convite", variant)], {
    athleteName: name, guardianName: guardian, age, ...upcoming,
  });
  const result = await sendImageButton(config, phone, message, image, {
    id: giftPrefix + data.id, label: GIFT_BUTTON_LABEL,
  });
  const saved = await giftDatabase().update({ invitation_provider_id: result.provider, invitation_result: result.status }).eq("id", data.id);
  if (saved.error) return { status: "review" as const, provider: result.provider, detail: "Confira o envio na Z-API. Falha ao salvar o acompanhamento." };
  return result;
}
