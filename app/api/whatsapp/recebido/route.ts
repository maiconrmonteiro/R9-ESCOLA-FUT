import { timingSafeEqual } from "node:crypto";
import { normalizeBrazilianPhone } from "@/lib/whatsapp/birthdays";
import { loadTemplates } from "@/lib/whatsapp/birthday-template-store";
import { fillTemplate, templateKey } from "@/lib/whatsapp/birthday-templates";
import { giftDatabase, giftPrefix, uuidPattern } from "@/lib/whatsapp/birthday-gifts";
import { sendText } from "@/lib/whatsapp/send";

export async function POST(request: Request) {
  const expected = Buffer.from(process.env.Z_API_WEBHOOK_SECRET ?? "");
  const supplied = Buffer.from(new URL(request.url).searchParams.get("token") ?? "");
  if (!expected.length || supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) {
    return new Response(null, { status: 401 });
  }
  const event = await request.json().catch(() => null);
  const button = event?.buttonsResponseMessage?.buttonId;
  const ignored = () => new Response(null, { status: 204 });
  if (event?.type !== "ReceivedCallback" || event.instanceId !== process.env.Z_API_INSTANCE_ID ||
      event.fromMe !== false || event.isGroup !== false || typeof button !== "string" || !button.startsWith(giftPrefix)) return ignored();
  const id = button.slice(giftPrefix.length);
  const phone = typeof event.phone === "string" && normalizeBrazilianPhone(event.phone);
  if (!phone || !uuidPattern.test(id)) return ignored();
  const { Z_API_INSTANCE_ID: instance, Z_API_TOKEN: token, Z_API_CLIENT_TOKEN: clientToken } = process.env;
  if (!instance || !token || !clientToken) return new Response(null, { status: 503 });
  const templates = await loadTemplates();
  if (!templates) return new Response(null, { status: 503 });
  const { data, error } = await giftDatabase().update({ status: "sending" })
    .eq("id", id).eq("phone", phone).eq("status", "available").select("campaign,athlete_name,age").maybeSingle();
  if (error) return new Response(null, { status: 503 });
  if (!data) return ignored();
  const message = fillTemplate(templates[templateKey(data.campaign, "presente")], { athleteName: data.athlete_name, age: data.age });
  const result = await sendText({ instance, token, clientToken }, phone, message, 1);
  const status = result.status === "accepted" || result.status === "review" ? result.status : "available";
  const saved = await giftDatabase().update({ status, gift_result: result.status, gift_provider_id: result.provider }).eq("id", id).eq("status", "sending");
  return new Response(null, { status: saved.error || status === "available" ? 503 : 204 });
}
