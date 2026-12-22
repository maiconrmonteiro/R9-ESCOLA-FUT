import { createClient } from "@/lib/supabase/server";
import {
  renderBirthdayCardResponse,
  renderPartnershipBannerResponse,
} from "@/lib/whatsapp/birthday-card";
import {
  normalizeBrazilianPhone,
} from "@/lib/whatsapp/birthdays";
import { deliveryDatabase, sendBirthdayInvitation } from "@/lib/whatsapp/birthday-gifts";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function requireAdmin() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false as const, status: 401, error: "Login necessário." };
  const { data: profile } = await db.from("admin_profiles").select("id").eq("id", user.id).maybeSingle();
  if (!profile) return { ok: false as const, status: 403, error: "Acesso administrativo necessário." };
  return { ok: true as const };
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return Response.json({ erro: auth.error }, { status: auth.status });

  const { searchParams } = new URL(request.url);
  const tipo = searchParams.get("tipo");
  if (searchParams.get("entregas") === "1") {
    const query = deliveryDatabase().from("whatsapp_birthday_delivery").select("*");
    if (tipo === "dia" || tipo === "semanal") query.eq("campaign", tipo);
    const { data, error } = await query.order("created_at", { ascending: false }).limit(30);
    if (error) return Response.json({ erro: "Acompanhamento indisponível. Confira a migração de entregas no Supabase." }, { status: 503 });
    return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
  }

  if (tipo === "semanal") {
    const response = await renderPartnershipBannerResponse();
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  const athleteName = (searchParams.get("nome") || "Davi Luiz Monteiro").trim().slice(0, 80) || "Atleta RS9";
  const parsedAge = Number(searchParams.get("idade"));
  const age = Number.isFinite(parsedAge) && parsedAge > 0 && parsedAge < 120 ? Math.floor(parsedAge) : 10;
  const parsedVariant = Number(searchParams.get("variacao"));
  const variantIndex = Number.isFinite(parsedVariant) ? Math.floor(parsedVariant) : 0;

  const response = await renderBirthdayCardResponse({ athleteName, age, variantIndex });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function POST(request: Request) {
  if (process.env.WHATSAPP_MODULE_ACTIVE !== "true") {
    return Response.json(
      { erro: "Envio de teste disponível apenas com o módulo ativo." },
      { status: 403 }
    );
  }

  const auth = await requireAdmin();
  if (!auth.ok) return Response.json({ erro: auth.error }, { status: auth.status });

  const {
    Z_API_INSTANCE_ID: instance,
    Z_API_TOKEN: token,
    Z_API_CLIENT_TOKEN: clientToken,
  } = process.env;

  if (!instance || !token || !clientToken) {
    return Response.json({ erro: "Credenciais da Z-API não configuradas." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const phone = normalizeBrazilianPhone(typeof body?.telefone === "string" ? body.telefone : "");
  if (!phone) return Response.json({ erro: "Informe um telefone válido com DDD." }, { status: 400 });

  const tipo = body?.tipo === "semanal" ? "semanal" : "dia";
  const athleteName = typeof body?.nome === "string" && body.nome.trim() ? body.nome.trim().slice(0, 80) : "Davi Luiz Monteiro";
  const guardianName = typeof body?.responsavel === "string" && body.responsavel.trim() ? body.responsavel.trim().slice(0, 80) : "Responsável";
  const parsedAge = Number(body?.idade);
  const age = Number.isFinite(parsedAge) && parsedAge > 0 && parsedAge < 120 ? Math.floor(parsedAge) : 10;
  const parsedVariant = Number(body?.variacao);
  const variantIndex = Number.isFinite(parsedVariant) ? Math.floor(parsedVariant) : 0;

  const config = { instance, token, clientToken };
  const upcoming = tipo === "semanal" ? { weekdayLabel: "quinta-feira", dateLabel: "25/12" } : undefined;
  const result = await sendBirthdayInvitation(config, phone, athleteName, guardianName, age, variantIndex, upcoming, true);

  if (result.status !== "accepted") {
    return Response.json(
      { erro: result.detail ?? "Não foi possível enviar a imagem de teste." },
      { status: 502 }
    );
  }

  return Response.json({ ok: true, providerId: result.provider });
}
