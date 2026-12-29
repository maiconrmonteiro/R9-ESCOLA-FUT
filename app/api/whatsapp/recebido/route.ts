import { timingSafeEqual } from "node:crypto";
import { GIFT_BUTTON_LABEL, normalizeBrazilianPhone } from "@/lib/whatsapp/birthdays";
import { loadTemplates } from "@/lib/whatsapp/birthday-template-store";
import { fillTemplate, templateKey } from "@/lib/whatsapp/birthday-templates";
import { giftDatabase, giftPrefix, uuidPattern } from "@/lib/whatsapp/birthday-gifts";
import { sendText } from "@/lib/whatsapp/send";

function senderNumbers(phone: string) {
  // Convites antigos podem ter a forma de oito ou nove dígitos do mesmo celular.
  if (/^55\d{2}9[6-9]\d{7}$/.test(phone)) return [phone, phone.slice(0, 4) + phone.slice(5)];
  if (/^55\d{2}[6-9]\d{7}$/.test(phone)) return [phone, phone.slice(0, 4) + "9" + phone.slice(4)];
  return [phone];
}

export async function POST(request: Request) {
  const expected = Buffer.from(process.env.Z_API_WEBHOOK_SECRET ?? "");
  const supplied = Buffer.from(new URL(request.url).searchParams.get("token") ?? "");
  if (!expected.length || supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) {
    return new Response(null, { status: 401 });
  }
  const event = await request.json().catch(() => null);
  const ignored = () => new Response(null, { status: 204 });
  if (event?.type !== "ReceivedCallback" || event.instanceId !== process.env.Z_API_INSTANCE_ID ||
      event.fromMe !== false || event.isGroup !== false) return ignored();
  const button = event.buttonsResponseMessage?.buttonId;
  const giftButton = typeof button === "string" && button.startsWith(giftPrefix);
  const label = event.buttonsResponseMessage?.message ?? event.text?.message;
  if (!giftButton && (typeof label !== "string" || label.trim() !== GIFT_BUTTON_LABEL)) return ignored();
  const identifier = giftButton ? button.slice(giftPrefix.length) : event.referenceMessageId;
  const phone = typeof event.phone === "string" && normalizeBrazilianPhone(event.phone);
  if (!phone || typeof identifier !== "string" || !identifier.trim() || (giftButton && !uuidPattern.test(identifier))) {
    console.warn("Pedido de presente sem telefone ou identificador de convite válido.");
    return ignored();
  }
  const { data: matches, error: lookupError } = await giftDatabase().select("id,status")
    .eq(giftButton ? "id" : "invitation_provider_id", identifier).in("phone", senderNumbers(phone)).limit(2);
  if (lookupError) return new Response(null, { status: 503 });
  if (matches?.length !== 1) {
    console.warn("Pedido de presente sem correspondência única entre remetente e convite.");
    return ignored();
  }
  const { id, status: currentStatus } = matches[0];
  if (currentStatus !== "available") return ignored();
  const { Z_API_INSTANCE_ID: instance, Z_API_TOKEN: token, Z_API_CLIENT_TOKEN: clientToken } = process.env;
  if (!instance || !token || !clientToken) return new Response(null, { status: 503 });
  const templates = await loadTemplates();
  if (!templates) return new Response(null, { status: 503 });
  const { data, error } = await giftDatabase().update({ status: "sending" })
    .eq("id", id).eq("status", "available").select("campaign,athlete_name,age").maybeSingle();
  if (error) return new Response(null, { status: 503 });
  if (!data) return ignored();
  const message = fillTemplate(templates[templateKey(data.campaign, "presente")], { athleteName: data.athlete_name, age: data.age });
  const result = await sendText({ instance, token, clientToken }, phone, message, 1);
  const status = result.status === "accepted" || result.status === "review" ? result.status : "available";
  const saved = await giftDatabase().update({ status, gift_result: result.status, gift_provider_id: result.provider }).eq("id", id).eq("status", "sending");
  return new Response(null, { status: saved.error || status === "available" ? 503 : 204 });
}
