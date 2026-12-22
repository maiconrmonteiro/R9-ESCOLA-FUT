"use client";

import { useEffect, useState } from "react";
import styles from "@/app/admin/(protected)/comunicados/comunicados.module.css";

type Delivery = {
  id: string;
  created_at: string;
  athlete_name: string;
  campaign: "dia" | "semanal";
  phone_suffix: string;
  is_preview: boolean | null;
  invitation_stage: number | null;
  gift_stage: number | null;
  invitation_result: string | null;
  gift_result: string | null;
  gift_status: string;
};

function deliveryLabel(stage: number | null, result: string | null) {
  if (stage === 3) return "Lida";
  if (stage === 2) return "Entregue";
  if (stage === 1) return "Enviada";
  switch (result) {
    case "accepted": return "Aceita pela Z-API";
    case "sending": return "Em envio";
    case "pending":
    case "failed": return "Falha no envio";
    case "review": return "Envio a conferir";
    default: return "Sem registro de entrega";
  }
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short",
});

export function BirthdayDeliveryHistory() {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const update = () => setRevision(previous => previous + 1);
    window.addEventListener("birthday-delivery-updated", update);
    return () => window.removeEventListener("birthday-delivery-updated", update);
  }, []);
  const [rows, setRows] = useState<Delivery[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const response = await fetch("/api/whatsapp/aniversario-preview?entregas=1", {
          cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) throw new Error("Falha ao consultar entregas.");
        const data = await response.json();
        if (!controller.signal.aborted) { setRows(data); setError(""); }
      } catch {
        if (!controller.signal.aborted) setError("Não foi possível atualizar as entregas.");
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 15000);
      }
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [revision]);
  return (
    <div className={styles.deliveryHistory}>
      <h3>Mensagens de aniversário e avisos antecipados</h3>
      {error && <p role="status">{error}</p>}
      {rows?.length ? (
        <table>
          <caption>Últimos {rows.length} registros · atualização a cada 15 segundos</caption>
          <thead><tr><th>Data</th><th>Mensagem</th><th>Atleta</th><th>WhatsApp</th><th>Origem</th><th>Convite</th><th>Cupom</th></tr></thead>
          <tbody>{rows.map(row => (
            <tr key={row.id}>
              <td>{dateFormat.format(new Date(row.created_at))}</td><td>{row.campaign === "dia" ? "Aniversário" : "Aviso 5 dias antes"}</td><td>{row.athlete_name}</td>
              <td>Final {row.phone_suffix}</td><td>{row.is_preview === null ? "—" : row.is_preview ? "Teste" : "Automação"}</td>
              <td>{deliveryLabel(row.invitation_stage, row.invitation_result)}</td>
              <td>{row.gift_status === "available" && !row.gift_result ? "Aguardando clique" :
                deliveryLabel(row.gift_stage, row.gift_status === "sending" ? "sending" : row.gift_result ?? row.gift_status)}</td>
            </tr>
          ))}</tbody>
        </table>
      ) : !error && <p>{rows ? "Nenhum convite registrado." : "Carregando entregas…"}</p>}
    </div>
  );
}
