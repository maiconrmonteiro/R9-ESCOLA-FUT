import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sendImage } from "@/lib/whatsapp/send";
import { renderBirthdayCardBase64 } from "@/lib/whatsapp/birthday-card";
import {
  birthdayAgeIfToday,
  buildBirthdayMessage,
  normalizeBrazilianPhone,
  pickBirthdayVariantIndex,
  todayInSaoPaulo,
} from "@/lib/whatsapp/birthdays";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type AthleteRow = {
  id: string;
  athlete_name: string;
  guardian_name: string;
  guardian_phone: string | null;
  birth_date: string | null;
};

type LogRow = {
  registration_id: string;
  status: "sending" | "accepted" | "failed" | "review";
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ erro: "Não autorizado." }, { status: 401 });
  }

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

  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const today = todayInSaoPaulo();

  const { data: athletesData, error: athletesError } = await db
    .from("registrations")
    .select("id,athlete_name,guardian_name,guardian_phone,birth_date")
    .eq("status", "approved")
    .is("archived_at", null);

  if (athletesError) {
    console.error("whatsapp_birthdays_fetch_failed", athletesError);
    return Response.json({ erro: "Falha ao consultar atletas." }, { status: 503 });
  }

  const celebrants = ((athletesData ?? []) as AthleteRow[])
    .map((athlete) => ({
      athlete,
      age: birthdayAgeIfToday(athlete.birth_date, today.year, today.month, today.day),
    }))
    .filter((entry): entry is { athlete: AthleteRow; age: number } => entry.age !== null);

  if (celebrants.length === 0) {
    return Response.json({
      data: today.iso,
      aniversariantes: 0,
      enviados: 0,
      jaEnviados: 0,
      ignorados: 0,
      erros: 0,
    });
  }

  const ids = celebrants.map((entry) => entry.athlete.id);
  const { data: existingLogs, error: logsError } = await db
    .from("whatsapp_birthday_logs")
    .select("registration_id,status")
    .eq("birthday_year", today.year)
    .in("registration_id", ids);

  if (logsError) {
    console.error("whatsapp_birthdays_logs_failed", logsError);
    return Response.json({ erro: "Tabela whatsapp_birthday_logs indisponível." }, { status: 503 });
  }

  const logByAthlete = new Map(
    ((existingLogs ?? []) as LogRow[]).map((row) => [row.registration_id, row.status])
  );

  let enviados = 0;
  let jaEnviados = 0;
  let ignorados = 0;
  let erros = 0;
  let attempted = 0;

  for (const { athlete, age } of celebrants) {
    const previousStatus = logByAthlete.get(athlete.id);
    if (previousStatus === "accepted" || previousStatus === "sending" || previousStatus === "review") {
      jaEnviados++;
      continue;
    }

    const phone = normalizeBrazilianPhone(athlete.guardian_phone);
    if (!phone) {
      ignorados++;
      continue;
    }

    if (previousStatus === "failed") {
      const { error: claimErr } = await db
        .from("whatsapp_birthday_logs")
        .update({ status: "sending", phone, detail: null, sent_at: new Date().toISOString() })
        .eq("registration_id", athlete.id)
        .eq("birthday_year", today.year)
        .eq("status", "failed");
      if (claimErr) {
        erros++;
        continue;
      }
    } else {
      const { error: insertErr } = await db.from("whatsapp_birthday_logs").insert({
        registration_id: athlete.id,
        birthday_year: today.year,
        phone,
        status: "sending",
      });
      if (insertErr) {
        if (insertErr.code === "23505") jaEnviados++;
        else erros++;
        continue;
      }
    }

    if (attempted > 0) {
      await sleep(8000);
    }
    attempted++;

    const variantIndex = pickBirthdayVariantIndex(athlete.id, today.year);
    const caption = buildBirthdayMessage(athlete.athlete_name, athlete.guardian_name, age, variantIndex);
    const image = await renderBirthdayCardBase64({
      athleteName: athlete.athlete_name,
      age,
      variantIndex,
    });
    const result = await sendImage({ instance, token, clientToken }, phone, image, caption, 1);
    const finalStatus = result.status === "pending" ? "failed" : result.status;

    await db
      .from("whatsapp_birthday_logs")
      .update({
        status: finalStatus,
        provider_id: result.provider,
        detail: result.detail,
        sent_at: new Date().toISOString(),
      })
      .eq("registration_id", athlete.id)
      .eq("birthday_year", today.year);

    if (finalStatus === "accepted") enviados++;
    else erros++;
  }

  return Response.json({
    data: today.iso,
    aniversariantes: celebrants.length,
    enviados,
    jaEnviados,
    ignorados,
    erros,
  });
}
