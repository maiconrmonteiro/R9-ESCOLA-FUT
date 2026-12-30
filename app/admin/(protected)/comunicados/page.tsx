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
import { Cake, MessageSquareText, UsersRound, Layers } from "lucide-react";
import styles from "./comunicados.module.css";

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

  const pendingTotal = batches.reduce(
    (sum, batch) => sum + batch.items.filter((item) => item.status === "pending").length,
    0
  );

  return (
    <>
      <header className={styles.pageHero}>
        <div className={styles.heroCopy}>
          <p className={styles.heroEyebrow}>Central de comunicação · WhatsApp</p>
          <h1 className={styles.heroTitle}>Comunicados</h1>
          <p className={styles.heroText}>
            Crie um aviso, escolha quem recebe e acompanhe cada entrega em tempo real. A fila envia com segurança, 1 mensagem por minuto.
          </p>
          <nav className={styles.heroNav} aria-label="Seções desta página">
            <a href="#novo-comunicado" className={styles.heroNavLink}><MessageSquareText size={15} /> Novo comunicado</a>
            <a href="#acompanhamento" className={styles.heroNavLink}>Acompanhamento</a>
            <a href="#aniversariantes" className={styles.heroNavLink}><Cake size={15} /> Aniversariantes</a>
          </nav>
        </div>
        <div className={styles.heroStatus} role="status">
          <span className={`${styles.statusDot} ${isModuleActive && isConfigured ? styles.statusDotOk : styles.statusDotWarn}`} />
          <div>
            <strong>{!isModuleActive ? "Módulo pausado" : isConfigured ? "Pronto para enviar" : "Configuração pendente"}</strong>
            <small>{isModuleActive ? (isConfigured ? "Fila automática ativa" : "Confira as variáveis de envio abaixo") : "Envios desativados no momento"}</small>
          </div>
        </div>
      </header>

      <div className={styles.statsRow} aria-label="Resumo da comunicação">
        <div className={styles.statCard}>
          <span className={styles.statIcon}><UsersRound size={18} /></span>
          <div><strong>{athletes.length}</strong><small>Atletas ativos</small></div>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIcon}><Layers size={18} /></span>
          <div><strong>{classes.length}</strong><small>Turmas disponíveis</small></div>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statIcon}><MessageSquareText size={18} /></span>
          <div><strong>{batches.length}</strong><small>Lotes recentes</small></div>
        </div>
        <div className={`${styles.statCard} ${pendingTotal > 0 ? styles.statCardHighlight : ""}`}>
          <span className={styles.statIcon}><MessageSquareText size={18} /></span>
          <div><strong>{pendingTotal}</strong><small>Na fila agora</small></div>
        </div>
      </div>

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
