import { timingSafeEqual } from "node:crypto";
import { deliveryDatabase } from "@/lib/whatsapp/birthday-gifts";

export async function POST(request: Request) {
  const secret = Buffer.from(process.env.Z_API_WEBHOOK_SECRET ?? "");
  const supplied = Buffer.from(new URL(request.url).searchParams.get("token") ?? "");
  if (!secret.length || supplied.length !== secret.length || !timingSafeEqual(secret, supplied)) {
    return new Response(null, { status: 401 });
  }
  const event = await request.json().catch(() => null);
  const stages = new Map([["SENT", 1], ["RECEIVED", 2], ["READ", 3]]);
  const stage = stages.get(event?.status);
  if (!stage || !process.env.Z_API_INSTANCE_ID || event.instanceId !== process.env.Z_API_INSTANCE_ID ||
      event.type !== "MessageStatusCallback" || event.isGroup === true || !Array.isArray(event.ids)) {
    return new Response(null, { status: 204 });
  }
  const ids = new Set<string>(event.ids.filter((id: unknown) => typeof id === "string" && id.length > 0 && id.length <= 256));
  if (!ids.size) return new Response(null, { status: 204 });
  const { error } = await deliveryDatabase().from("whatsapp_delivery_receipts")
    .upsert(Array.from(ids, provider_id => ({ provider_id, stage })), { onConflict: "provider_id,stage", ignoreDuplicates: true });
  return new Response(null, { status: error ? 503 : 204 });
}
