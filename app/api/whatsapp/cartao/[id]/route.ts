import { renderBirthdayCardResponse, renderPartnershipBannerResponse } from "@/lib/whatsapp/birthday-card";
import { giftDatabase, uuidPattern } from "@/lib/whatsapp/birthday-gifts";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return new Response(null, { status: 404 });
  const since = new Date(Date.now() - 86400000).toISOString();
  const { data, error } = await giftDatabase().select("athlete_name,age,variant_index,campaign")
    .eq("id", id).gt("created_at", since).maybeSingle();
  if (error || !data) return new Response(null, { status: error ? 503 : 404 });
  const image = data.campaign === "semanal"
    ? await renderPartnershipBannerResponse()
    : await renderBirthdayCardResponse({ athleteName: data.athlete_name, age: data.age, variantIndex: data.variant_index });
  image.headers.set("Cache-Control", "private, no-store");
  return image;
}
