import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  WhatsappBroadcaster,
  type BatchRow,
  type BroadcastAthlete,
  type BroadcastClass,
  type QueueItemRow,
} from "@/components/whatsapp-broadcaster";
import { withDeliveryStages } from "@/lib/whatsapp/delivery-stages";
import type { TemplateMap } from "@/lib/whatsapp/birthday-templates";
import { loadTemplates } from "@/lib/whatsapp/birthday-template-store";
import { BirthdayCardPreview } from "@/components/birthday-card-preview";

type RawBatch = {
  id: string;
  message: string;
  created_at: string;
  whatsapp_queue: Omit<QueueItemRow, "stage">[] | null;
};

export default async function ComunicadosPage() {
  let classes: BroadcastClass[] = [];
  let athletes: BroadcastAthlete[] = [];
  let batches: BatchRow[] = [];
  let templates: TemplateMap | null = null;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const [classesResult, athletesResult, batchesResult] = await Promise.all([
      supabase.from("classes").select("id,name,shift,training_days").order("name"),
      supabase
        .from("registrations")
        .select("id,athlete_name,guardian_name,guardian_phone,class_id")
        .eq("status", "approved")
        .is("archived_at", null)
        .order("athlete_name"),
      supabase
        .from("whatsapp_batches")
        .select("id,message,created_at,whatsapp_queue(phone,status,attempts,provider_id,detail,christmas_name,christmas_athlete_id)")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    classes = (classesResult.data ?? []) as BroadcastClass[];
    athletes = (athletesResult.data ?? []) as BroadcastAthlete[];
    batches = await Promise.all(((batchesResult.data ?? []) as unknown as RawBatch[]).map(async (batch) => ({
      id: batch.id,
      message: batch.message,
      created_at: batch.created_at,
      items: await withDeliveryStages(batch.whatsapp_queue ?? []),
    })));
  }

  if (isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY) templates = await loadTemplates();

  const isModuleActive = process.env.WHATSAPP_MODULE_ACTIVE !== "false";

  const isConfigured = Boolean(
    process.env.Z_API_INSTANCE_ID
      && process.env.Z_API_TOKEN
      && process.env.Z_API_CLIENT_TOKEN
      && process.env.SUPABASE_SERVICE_ROLE_KEY
      && process.env.CRON_SECRET
  );

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">WhatsApp</p>
          <h1>Comunicados</h1>
          <p>Envie avisos em lote aos responsáveis pela fila automática de 1 mensagem por minuto.</p>
        </div>
      </header>

      <WhatsappBroadcaster
        classes={classes}
        athletes={athletes}
        initialBatches={batches}
        isConfigured={isConfigured}
        isModuleActive={isModuleActive}
      />

      <BirthdayCardPreview isModuleActive={isModuleActive} initialTemplates={templates} />
    </>
  );
}
