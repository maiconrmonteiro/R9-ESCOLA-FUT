import { renderBirthdayCardResponse, renderPartnershipBannerResponse } from "@/lib/whatsapp/birthday-card";
import { loadTemplates } from "@/lib/whatsapp/birthday-template-store";
import { fillTemplate, templateKey } from "@/lib/whatsapp/birthday-templates";
import { giftDatabase, uuidPattern } from "@/lib/whatsapp/birthday-gifts";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) return new Response(null, { status: 404 });
  const since = new Date(Date.now() - 86400000).toISOString();
  const { data, error } = await giftDatabase().select("athlete_name,age,variant_index,campaign")
    .eq("id", id).gt("created_at", since).maybeSingle();
  if (error || !data) return new Response(null, { status: error ? 503 : 404 });
  let image: Response;
  if (data.campaign === "semanal") {
    image = await renderPartnershipBannerResponse();
  } else {
    const templates = await loadTemplates();
    if (!templates) return new Response(null, { status: 503 });
    const values = { athleteName: data.athlete_name, age: data.age };
    const message = fillTemplate(templates[templateKey("dia", "arte", data.variant_index)], values);
    image = await renderBirthdayCardResponse({ ...values, message });
  }
  image.headers.set("Cache-Control", "private, no-store");
  return image;
}
