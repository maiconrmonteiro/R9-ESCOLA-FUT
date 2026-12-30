"use client";
import { BirthdayDeliveryHistory } from "./birthday-delivery-history";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MessageSquareText,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
  UsersRound,
  X,
} from "lucide-react";
import { titleCase } from "@/lib/utils";
import { christmasCaptions } from "@/lib/whatsapp/christmas-captions";
import styles from "@/app/admin/(protected)/comunicados/comunicados.module.css";

export type BroadcastClass = {
  id: string;
  name: string;
  shift: string;
  training_days: string;
};

export type BroadcastAthlete = {
  id: string;
  athlete_name: string;
  guardian_name: string;
  guardian_phone: string;
  class_id: string | null;
};

export type QueueItemRow = {
  phone: string;
  status: "pending" | "sending" | "accepted" | "failed" | "review";
  attempts: number;
  provider_id: string | null;
  detail: string | null;
  christmas_name?: string | null;
  christmas_athlete_id?: string | null;
  /** Confirmação do WhatsApp: 1 enviada, 2 entregue, 3 lida. */
  stage: number | null;
};

export type BatchRow = {
  id: string;
  message: string;
  created_at: string;
  items: QueueItemRow[];
};

type Props = {
  classes: BroadcastClass[];
  athletes: BroadcastAthlete[];
  initialBatches: BatchRow[];
  isConfigured: boolean;
  isModuleActive: boolean;
};

type Mode = "all" | "classes" | "manual" | "custom";

const TEMPLATES = [
  {
    label: "Lembrete de treino",
    text: "Olá! Lembrando que hoje temos treino normal na Escola de Futebol RS9. Pedimos que cheguem com 10 minutos de antecedência e tragam garrafa de água. ⚽",
  },
  {
    label: "Treino suspenso (chuva)",
    text: "Olá, responsáveis! Informamos que o treino de hoje na Escola de Futebol RS9 está suspenso devido às condições climáticas. Em caso de dúvidas, estamos à disposição.",
  },
  {
    label: "Comunicado geral",
    text: "Olá, família RS9! Passando para compartilhar um aviso importante da Escola de Futebol RS9:\n\n",
  },
];

function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\+?[\d ().-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");
  const normalized = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return /^55[1-9]\d{9,10}$/.test(normalized) ? normalized : null;
}

function formatPhone(normalized: string) {
  const local = normalized.startsWith("55") ? normalized.slice(2) : normalized;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return normalized;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusLabel({ status, stage }: QueueItemRow) {
  if (stage === 3) return { label: "Lida", className: styles.stRead };
  if (stage === 2) return { label: "Entregue", className: styles.stDelivered };
  switch (status) {
    case "pending":
      return { label: "Na fila", className: styles.stPending };
    case "sending":
      return { label: "Enviando", className: styles.stSending };
    case "accepted":
      return { label: "Enviado", className: styles.stAccepted };
    case "failed":
      return { label: "Falhou", className: styles.stFailed };
    case "review":
      return { label: "Conferir", className: styles.stReview };
  }
}

export function WhatsappBroadcaster({ classes, athletes, initialBatches, isConfigured, isModuleActive }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inactiveDialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>("classes");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [selectedAthleteIds, setSelectedAthleteIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [extraPhonesText, setExtraPhonesText] = useState("");
  const [christmas, setChristmas] = useState(false);
  const [message, setMessage] = useState("");
  const [draftBatchId, setDraftBatchId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [batches, setBatches] = useState<BatchRow[]>(initialBatches);
  const [openBatchId, setOpenBatchId] = useState<string | null>(initialBatches[0]?.id ?? null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [processingQueue, setProcessingQueue] = useState(false);
  const [queuePaused, setQueuePaused] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const processingRef = useRef(false);
  const batchesRef = useRef(batches);
  batchesRef.current = batches;

  const classMap = useMemo(
    () => new Map(classes.map((item) => [item.id, `${item.name} — ${item.shift}`])),
    [classes]
  );

  const phoneOwners = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const athlete of athletes) {
      const normalized = normalizePhone(athlete.guardian_phone);
      if (!normalized) continue;
      const list = map.get(normalized) ?? [];
      list.push(`${titleCase(athlete.guardian_name)} (${titleCase(athlete.athlete_name)})`);
      map.set(normalized, list);
    }
    return map;
  }, [athletes]);

  const filteredAthletes = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return athletes;
    return athletes.filter((athlete) =>
      athlete.athlete_name.toLocaleLowerCase("pt-BR").includes(term)
      || athlete.guardian_name.toLocaleLowerCase("pt-BR").includes(term)
      || athlete.guardian_phone.includes(term)
    );
  }, [athletes, search]);

  const targetAthletes = useMemo(() => {
    if (mode === "all") return athletes;
    if (mode === "classes") {
      if (selectedClassIds.length === 0) return [];
      const set = new Set(selectedClassIds);
      return athletes.filter((athlete) =>
        athlete.class_id ? set.has(athlete.class_id) : set.has("__none__")
      );
    }
    if (mode === "manual") {
      const set = new Set(selectedAthleteIds);
      return athletes.filter((athlete) => set.has(athlete.id));
    }
    return [];
  }, [mode, athletes, selectedClassIds, selectedAthleteIds]);

  const recipientSummary = useMemo(() => {
    const valid = new Set<string>();
    const invalidNames: string[] = [];
    const invalidManual: string[] = [];

    for (const athlete of targetAthletes) {
      const normalized = normalizePhone(athlete.guardian_phone);
      if (normalized) valid.add(normalized);
      else invalidNames.push(titleCase(athlete.athlete_name));
    }

    const extraTokens = (christmas ? "" : extraPhonesText)
      .split(/[\n,;]+/)
      .map((item) => item.trim())
      .filter(Boolean);

    for (const token of extraTokens) {
      const normalized = normalizePhone(token);
      if (normalized) valid.add(normalized);
      else invalidManual.push(token);
    }

    return {
      phones: [...valid],
      invalidNames,
      invalidManual,
    };
  }, [targetAthletes, extraPhonesText, christmas]);

  const cardRecipients = targetAthletes.filter(athlete => normalizePhone(athlete.guardian_phone));
  const firstName = (athlete: BroadcastAthlete) => athlete.athlete_name.trim().split(/\s+/)[0];
  const count = christmas ? cardRecipients.length : recipientSummary.phones.length;
  const previewName = cardRecipients.length ? firstName(cardRecipients[0]) : "Davi";
  const batchTitle = christmas ? "Cartão de Natal RS9 · Ano Novo 2027" : message.trim();

  const unlinkedCount = useMemo(
    () => athletes.filter((athlete) => !athlete.class_id).length,
    [athletes]
  );

  function toggleClass(id: string) {
    setDraftBatchId(null);
    setSelectedClassIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleAthlete(id: string) {
    setDraftBatchId(null);
    setSelectedAthleteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function selectFilteredAthletes() {
    setDraftBatchId(null);
    const ids = new Set(selectedAthleteIds);
    for (const athlete of filteredAthletes) ids.add(athlete.id);
    setSelectedAthleteIds([...ids]);
  }

  function clearSelectedAthletes() {
    setDraftBatchId(null);
    setSelectedAthleteIds([]);
  }

  function openConfirmation() {
    setError("");
    setSuccess("");
    if (!isModuleActive) {
      inactiveDialogRef.current?.showModal();
      return;
    }
    if (!batchTitle) {
      setError("Escreva a mensagem antes de enviar.");
      return;
    }
    if (recipientSummary.invalidManual.length > 0) {
      setError(`Número(s) avulso(s) inválido(s): ${recipientSummary.invalidManual.join(", ")}. Informe com DDD.`);
      return;
    }
    if (count === 0) {
      setError("Selecione pelo menos um destinatário com telefone válido.");
      return;
    }
    if (count > 500) {
      setError("Cada lote aceita no máximo 500 destinatários.");
      return;
    }
    dialogRef.current?.showModal();
  }

  const refreshBatch = useCallback(async (batchId: string, silent = false) => {
    if (!silent) setRefreshingId(batchId);
    try {
      const response = await fetch(`/api/whatsapp/lotes?loteId=${encodeURIComponent(batchId)}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const body = await response.json();
      if (Array.isArray(body?.mensagens)) {
        setBatches((prev) =>
          prev.map((batch) =>
            batch.id === batchId ? { ...batch, items: body.mensagens as QueueItemRow[] } : batch
          )
        );
      }
    } catch {
      // Falha de conexão: mantém os últimos dados e tenta de novo na próxima atualização.
    } finally {
      if (!silent) setRefreshingId(null);
    }
  }, []);

  const awaitingRead = batches.some(
    (batch) => batch.id === openBatchId && batch.items.some((item) => item.status === "accepted" && item.stage !== 3)
  );

  useEffect(() => {
    if (!openBatchId || !awaitingRead) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refreshBatch(openBatchId, true);
    }, 15000);
    return () => clearInterval(timer);
  }, [openBatchId, awaitingRead, refreshBatch]);

  const totalPendingInBatches = useMemo(
    () => batches.reduce((sum, batch) => sum + batch.items.filter((item) => item.status === "pending").length, 0),
    [batches]
  );

  const processNext = useCallback(async (batchIdToRefresh?: string | null) => {
    if (!isModuleActive || processingRef.current) return;
    processingRef.current = true;
    setProcessingQueue(true);
    try {
      const response = await fetch("/api/whatsapp/processar", { method: "POST" });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        if (body?.erro) setError(body.erro);
        setQueuePaused(true);
        return;
      }
      const wait = typeof body?.aguardarSegundos === "number" ? body.aguardarSegundos : 0;
      setCountdown(wait);
      const idsToRefresh = new Set<string>();
      if (batchIdToRefresh) idsToRefresh.add(batchIdToRefresh);
      if (openBatchId) idsToRefresh.add(openBatchId);
      for (const batch of batchesRef.current) {
        if (batch.items.some((item) => item.status === "pending" || item.status === "sending")) {
          idsToRefresh.add(batch.id);
        }
      }
      await Promise.all([...idsToRefresh].map((id) => refreshBatch(id)));
    } catch {
      setCountdown(15);
    } finally {
      processingRef.current = false;
      setProcessingQueue(false);
    }
  }, [isModuleActive, openBatchId, refreshBatch]);

  async function confirmSend() {
    dialogRef.current?.close();
    setSending(true);
    setError("");
    setSuccess("");

    const loteId = draftBatchId ?? crypto.randomUUID();
    setDraftBatchId(loteId);
    const trimmedMessage = batchTitle;

    try {
      const response = await fetch("/api/whatsapp/lotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(christmas ? { loteId, modelo: "natal", atletas: cardRecipients.map(a => a.id) } : {
          loteId,
          mensagem: trimmedMessage,
          telefones: recipientSummary.phones,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(body?.erro ?? "Não foi possível registrar o lote na fila.");
        return;
      }

      const newBatch: BatchRow = {
        id: loteId,
        message: trimmedMessage,
        created_at: new Date().toISOString(),
        items: (christmas
          ? cardRecipients.map(a => ({ phone: normalizePhone(a.guardian_phone)!, christmas_name: firstName(a), christmas_athlete_id: a.id }))
          : recipientSummary.phones.map(phone => ({ phone }))).map(recipient => ({
          ...recipient,
          status: "pending",
          attempts: 0,
          provider_id: null,
          detail: null,
          stage: null,
        })),
      };

      setBatches((prev) => [newBatch, ...prev.filter((item) => item.id !== loteId)]);
      setOpenBatchId(loteId);
      setDraftBatchId(null);
      setMessage("");
      setExtraPhonesText("");
      setQueuePaused(false);
      setCountdown(0);
      setSuccess(
        `Lote enfileirado com ${count} destinatário(s)! Iniciando o envio automático (1 mensagem por minuto). Mantenha esta aba aberta até concluir.`
      );
      void processNext(loteId);
    } catch {
      setError("Falha de conexão ao enfileirar o lote. Tente novamente.");
    } finally {
      setSending(false);
    }
  }

  const openBatchHasActive = useMemo(() => {
    const active = batches.find((batch) => batch.id === openBatchId);
    if (!active) return false;
    return active.items.some((item) => item.status === "pending" || item.status === "sending");
  }, [batches, openBatchId]);

  useEffect(() => {
    if (!isModuleActive || queuePaused || totalPendingInBatches === 0 || processingQueue) return;
    if (countdown <= 0) {
      const immediate = setTimeout(() => {
        void processNext(openBatchId);
      }, 500);
      return () => clearTimeout(immediate);
    }
    const tick = setTimeout(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(tick);
  }, [isModuleActive, queuePaused, totalPendingInBatches, processingQueue, countdown, openBatchId, processNext]);

  return (
    <>
      {!isModuleActive && (
        <div className={styles.warningBanner} role="status">
          <AlertTriangle size={20} />
          <div>
            <strong>Módulo temporariamente inativo.</strong> Os envios pela fila de WhatsApp estão
            desativados por enquanto. Procure o desenvolvedor para ativar este recurso.
          </div>
        </div>
      )}

      {isModuleActive && !isConfigured && (
        <div className={styles.warningBanner} role="alert">
          <AlertTriangle size={20} />
          <div>
            <strong>Configuração de envio incompleta neste ambiente.</strong> Verifique se as variáveis{" "}
            <code>Z_API_INSTANCE_ID</code>, <code>Z_API_TOKEN</code>, <code>Z_API_CLIENT_TOKEN</code>,{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> e <code>CRON_SECRET</code> estão cadastradas.
          </div>
        </div>
      )}

      <div className={styles.layout}>
        <section id="novo-comunicado" className={`${styles.panel} ${styles.composerPanel}`}>
          <div className={styles.panelHead}>
            <div>
              <p className="section-kicker">Novo comunicado</p>
              <h2>Criar disparo</h2>
              <p className={styles.panelSub}>Siga as 3 etapas abaixo. A revisão final mostra exatamente quem vai receber antes de entrar na fila.</p>
            </div>
            <span className={styles.panelBadge}>1 min / envio</span>
          </div>

          <div className={styles.step}>
            <div className={styles.stepHead}>
              <span className={styles.stepNum}>1</span>
              <div>
                <strong>O que você vai enviar?</strong>
                <small>Escolha o formato do aviso</small>
              </div>
            </div>
            <div className={styles.segmented} role="group" aria-label="Formato do aviso">
              {[{ card: false, label: "Mensagem de texto", hint: "Aviso rápido para o dia a dia" }, { card: true, label: "Cartão de Natal RS9", hint: "Arte personalizada por aluno" }].map(({ card, label, hint }) => (
                <button type="button" key={label} aria-pressed={christmas === card}
                  className={`${styles.segmentOption} ${christmas === card ? styles.segmentOptionActive : ""}`}
                  onClick={() => {
                    setChristmas(card);
                    if (card && mode === "custom") setMode("manual");
                    setDraftBatchId(null);
                    setError("");
                  }}>
                  <strong>{label}</strong>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
          </div>

          <div className={styles.step}>
            <div className={styles.stepHead}>
              <span className={styles.stepNum}>2</span>
              <div>
                <strong>Quem vai receber?</strong>
                <small>Selecione por turma, todos os ativos ou atletas específicos</small>
              </div>
              {count > 0 && <span className={styles.stepCount}>{count} selecionado{count !== 1 ? "s" : ""}</span>}
            </div>
          <div className={styles.modeTabs} role="tablist" aria-label="Modo de seleção de destinatários">
            <button
              type="button"
              className={`${styles.modeTab} ${mode === "classes" ? styles.modeTabActive : ""}`}
              onClick={() => { setMode("classes"); setDraftBatchId(null); }}
            >
              <UsersRound size={15} /> Por turma
            </button>
            <button
              type="button"
              className={`${styles.modeTab} ${mode === "all" ? styles.modeTabActive : ""}`}
              onClick={() => { setMode("all"); setDraftBatchId(null); }}
            >
              Todos ativos ({athletes.length})
            </button>
            <button
              type="button"
              className={`${styles.modeTab} ${mode === "manual" ? styles.modeTabActive : ""}`}
              onClick={() => { setMode("manual"); setDraftBatchId(null); }}
            >
              Selecionar atletas
            </button>
            <button
              type="button"
              disabled={christmas}
              className={`${styles.modeTab} ${mode === "custom" ? styles.modeTabActive : ""}`}
              onClick={() => { setMode("custom"); setDraftBatchId(null); }}
            >
              Número avulso / teste
            </button>
          </div>

          {mode === "classes" && (
            <div className={styles.classChips}>
              {classes.map((item) => {
                const count = athletes.filter((athlete) => athlete.class_id === item.id).length;
                const active = selectedClassIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.classChip} ${active ? styles.classChipActive : ""}`}
                    onClick={() => toggleClass(item.id)}
                  >
                    {item.name} — {item.shift} <small>({count})</small>
                  </button>
                );
              })}
              {unlinkedCount > 0 && (
                <button
                  type="button"
                  className={`${styles.classChip} ${selectedClassIds.includes("__none__") ? styles.classChipActive : ""}`}
                  onClick={() => toggleClass("__none__")}
                >
                  Sem turma <small>({unlinkedCount})</small>
                </button>
              )}
              {classes.length === 0 && (
                <p className={styles.compactEmpty}>Nenhuma turma cadastrada.</p>
              )}
            </div>
          )}

          {mode === "manual" && (
            <div>
              <div className={styles.searchRow}>
                <div className={styles.searchWrap}>
                  <Search size={16} />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar atleta, responsável ou telefone..."
                  />
                </div>
                <button type="button" className={styles.inlineAction} onClick={selectFilteredAthletes}>
                  Marcar visíveis
                </button>
                <button type="button" className={styles.inlineAction} onClick={clearSelectedAthletes}>
                  Limpar
                </button>
              </div>
              <div className={styles.recipientList}>
                {filteredAthletes.map((athlete) => {
                  const normalized = normalizePhone(athlete.guardian_phone);
                  const checked = selectedAthleteIds.includes(athlete.id);
                  return (
                    <label key={athlete.id} className={styles.recipientItem}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAthlete(athlete.id)}
                      />
                      <div className={styles.recipientInfo}>
                        <strong>{titleCase(athlete.athlete_name)}</strong>
                        <small>
                          Resp.: {titleCase(athlete.guardian_name)} ·{" "}
                          {athlete.class_id ? classMap.get(athlete.class_id) ?? "Turma" : "Sem turma"}
                        </small>
                      </div>
                      <span className={`${styles.phonePill} ${!normalized ? styles.phoneInvalid : ""}`}>
                        {normalized ? formatPhone(normalized) : "Sem WhatsApp válido"}
                      </span>
                    </label>
                  );
                })}
                {filteredAthletes.length === 0 && (
                  <div className={styles.compactEmpty}>Nenhum atleta encontrado para essa busca.</div>
                )}
              </div>
            </div>
          )}

          {!christmas && <div className={styles.manualBox}>
            <label htmlFor="extra-phones">
              {mode === "custom"
                ? "Telefones com DDD (um por linha ou separados por vírgula)"
                : "Adicionar número extra / teste (opcional)"}
            </label>
            <input
              id="extra-phones"
              className="search-input"
              value={extraPhonesText}
              onChange={(event) => {
                setExtraPhonesText(event.target.value);
                setDraftBatchId(null);
              }}
              placeholder="Ex.: (11) 99999-0000"
            />
            <small>
              Números repetidos (como irmãos com o mesmo responsável) recebem a mensagem apenas uma vez.
            </small>
          </div>}

          </div>

          <div className={styles.step}>
            <div className={styles.stepHead}>
              <span className={styles.stepNum}>3</span>
              <div>
                <strong>{christmas ? "Confira o cartão" : "Escreva a mensagem"}</strong>
                <small>{christmas ? "Prévia do primeiro cartão que será enviado" : "Use um modelo pronto ou escreva do zero"}</small>
              </div>
            </div>
          {christmas ? (
            <div>
            <figure style={{ margin: "16px 0", textAlign: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/whatsapp/natal-preview?nome=${encodeURIComponent(previewName)}`}
                alt={`Cartão de Natal da RS9 para ${previewName}`} width={320} height={448}
                style={{ maxWidth: "100%", height: "auto" }} />
              <figcaption>{cardRecipients.length ? "Prévia do primeiro cartão selecionado" : "Exemplo de cartão personalizado"}</figcaption>
            </figure>
            <details>
              <summary>Ver as cinco legendas do disparo</summary>
              <ol>
                {christmasCaptions(previewName).map(caption => <li key={caption}>{caption}</li>)}
              </ol>
            </details>
            </div>
          ) : <div className="field">
            <label htmlFor="broadcast-message">Mensagem do comunicado</label>
            <div className={styles.templates}>
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  className={styles.templateBtn}
                  onClick={() => {
                    setMessage(tpl.text);
                    setDraftBatchId(null);
                  }}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <textarea
              id="broadcast-message"
              rows={5}
              maxLength={4096}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setDraftBatchId(null);
              }}
              placeholder="Digite o comunicado que será enviado aos responsáveis..."
            />
            <div className={styles.charRow}>
              <span>Envio seguro pela fila: 1 mensagem por minuto.</span>
              <span>{message.length} / 4096</span>
            </div>
          </div>}
          </div>

          <div className={styles.reviewCard}>
            <div className={styles.reviewMain}>
              <span className={styles.reviewLabel}>Revisão do disparo</span>
              <strong className={styles.reviewCount}>
                {count} {christmas ? (count === 1 ? "cartão" : "cartões") : (count === 1 ? "destinatário" : "destinatários")}
              </strong>
              <small>
                {count === 0
                  ? "Selecione ao menos um destinatário com WhatsApp válido para continuar."
                  : christmas ? "Um cartão personalizado por aluno selecionado." : "Números repetidos recebem a mensagem apenas uma vez."}
              </small>
              {recipientSummary.invalidNames.length > 0 && (
                <small className={styles.reviewWarn}>{recipientSummary.invalidNames.length} atleta(s) sem número válido serão ignorados.</small>
              )}
            </div>
            <div className={styles.reviewMeta}>
              <span><Clock3 size={15} /> Tempo estimado</span>
              <strong>{count === 0 ? "—" : `~${count} min`}</strong>
              <small>1 envio por minuto</small>
            </div>
          </div>

          {error && (
            <div className={`${styles.feedback} ${styles.feedbackError}`} role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className={`${styles.feedback} ${styles.feedbackSuccess}`} role="status">
              {success}
            </div>
          )}

          <div className={styles.submitRow}>
            <p className={styles.submitHint}>Você vai confirmar os detalhes antes de qualquer envio.</p>
            <button
              type="button"
              className={`btn btn-primary ${styles.submitBtn}`}
              disabled={sending}
              onClick={openConfirmation}
            >
              <Send size={17} /> {sending ? "Enfileirando..." : "Revisar e colocar na fila"}
            </button>
          </div>
        </section>

        <section id="acompanhamento" className={`${styles.panel} ${styles.trackingPanel}`}>
          <div className={styles.panelHead}>
            <div>
              <p className="section-kicker">Acompanhamento</p>
              <h2>Envios recentes</h2>
              <p className={styles.panelSub}>Acompanhe a fila e o status de leitura de cada lote.</p>
            </div>
            {openBatchId && (
              <button
                type="button"
                className={styles.inlineAction}
                disabled={refreshingId === openBatchId}
                onClick={() => refreshBatch(openBatchId)}
              >
                <RefreshCw
                  size={13}
                  style={{
                    display: "inline",
                    verticalAlign: "-2px",
                    marginRight: 5,
                    animation: refreshingId === openBatchId ? "spin 0.9s linear infinite" : undefined,
                  }}
                />
                Atualizar
              </button>
            )}
          </div>

          {isModuleActive && totalPendingInBatches > 0 && (
            <div className={styles.queueRunner} role="status">
              <div>
                <strong>
                  {processingQueue
                    ? "Enviando mensagem..."
                    : queuePaused
                      ? `Fila pausada (${totalPendingInBatches} pendente(s))`
                      : countdown > 0
                        ? `Próximo envio em ${countdown}s`
                        : "Preparando próximo envio..."}
                </strong>
                <small>
                  {queuePaused
                    ? "Clique em Retomar para continuar os disparos."
                    : "Mantenha esta aba aberta até concluir (1 envio por minuto)."}
                </small>
              </div>
              <div className={styles.queueRunnerActions}>
                <button
                  type="button"
                  className={styles.inlineAction}
                  onClick={() => {
                    if (queuePaused) {
                      setQueuePaused(false);
                      setCountdown(0);
                    } else {
                      setQueuePaused(true);
                    }
                  }}
                >
                  {queuePaused ? (
                    <><Play size={12} style={{ display: "inline", verticalAlign: "-1px", marginRight: 4 }} />Retomar</>
                  ) : (
                    <><Pause size={12} style={{ display: "inline", verticalAlign: "-1px", marginRight: 4 }} />Pausar</>
                  )}
                </button>
              </div>
            </div>
          )}

          <h3 className={styles.sectionSubhead}>Lotes recentes</h3>
          {batches.length === 0 ? (
            <div className={styles.compactEmpty}>
              <MessageSquareText size={26} style={{ margin: "0 auto 10px", opacity: 0.45 }} />
              <p style={{ margin: 0 }}>Nenhum lote enviado ainda. Seu primeiro disparo vai aparecer aqui.</p>
            </div>
          ) : (
            <div className={styles.batchList}>
              {batches.map((batch) => {
                const isOpen = openBatchId === batch.id;
                const total = batch.items.length;
                const accepted = batch.items.filter((item) => item.status === "accepted").length;
                const delivered = batch.items.filter((item) => (item.stage ?? 0) >= 2).length;
                const read = batch.items.filter((item) => item.stage === 3).length;
                const pending = batch.items.filter((item) => item.status === "pending").length;
                const sendingCount = batch.items.filter((item) => item.status === "sending").length;
                const failed = batch.items.filter((item) => item.status === "failed").length;
                const review = batch.items.filter((item) => item.status === "review").length;
                const done = accepted + failed + review;
                const progress = total > 0 ? Math.round((done / total) * 100) : 0;

                return (
                  <article
                    key={batch.id}
                    className={`${styles.batchCard} ${isOpen ? styles.batchCardActive : ""}`}
                  >
                    <button
                      type="button"
                      className={styles.batchHeader}
                      onClick={() => {
                        const next = isOpen ? null : batch.id;
                        setOpenBatchId(next);
                        if (next) void refreshBatch(next);
                      }}
                    >
                      <div className={styles.batchTop}>
                        <span className={styles.batchDate}>{formatDateTime(batch.created_at)}</span>
                        <span className={styles.batchDate}>
                          {done}/{total} processado(s)
                        </span>
                      </div>
                      <p className={styles.batchMessage}>{batch.message}</p>
                      <div className={styles.progressTrack}>
                        <div className={styles.progressFill} style={{ width: `${progress}%` }} />
                      </div>
                      <div className={styles.batchCounts}>
                        {accepted > 0 && (
                          <span className={`${styles.miniBadge} ${styles.stAccepted}`}>
                            <CheckCircle2 size={11} /> {accepted} enviado(s)
                          </span>
                        )}
                        {delivered > 0 && (
                          <span className={`${styles.miniBadge} ${styles.stDelivered}`}>
                            {delivered} entregue(s)
                          </span>
                        )}
                        {read > 0 && (
                          <span className={`${styles.miniBadge} ${styles.stRead}`}>
                            {read} lida(s)
                          </span>
                        )}
                        {pending > 0 && (
                          <span className={`${styles.miniBadge} ${styles.stPending}`}>
                            {pending} na fila
                          </span>
                        )}
                        {sendingCount > 0 && (
                          <span className={`${styles.miniBadge} ${styles.stSending}`}>
                            {sendingCount} enviando
                          </span>
                        )}
                        {failed > 0 && (
                          <span className={`${styles.miniBadge} ${styles.stFailed}`}>
                            {failed} falhou
                          </span>
                        )}
                        {review > 0 && (
                          <span className={`${styles.miniBadge} ${styles.stReview}`}>
                            {review} conferir
                          </span>
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className={styles.batchDetails}>
                        <div className={styles.detailBar}>
                          <span>Destinatários deste lote</span>
                          <span>{openBatchHasActive ? "Envio ativo nesta aba" : "Finalizado"}</span>
                        </div>
                        <div className={styles.queueItems}>
                          {batch.items.map((item) => {
                            const badge = statusLabel(item);
                            const owners = phoneOwners.get(item.phone);
                            return (
                              <div key={item.christmas_athlete_id ?? item.phone} className={styles.queueItem}>
                                <div className={styles.queueItemMeta}>
                                  <strong>{item.christmas_name ?? (owners ? owners.join(", ") : formatPhone(item.phone))}</strong>
                                  <small>
                                    {formatPhone(item.phone)}
                                    {item.detail ? ` · ${item.detail}` : ""}
                                  </small>
                                </div>
                                <span className={`${styles.miniBadge} ${badge.className}`}>
                                  {badge.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <details className={styles.historyDetails}>
            <summary className={styles.historySummary}>
              <span>Entregas de aniversário</span>
              <small>Automação diária · ver registros</small>
            </summary>
            <BirthdayDeliveryHistory />
          </details>
        </section>
      </div>

      <dialog ref={dialogRef} className={styles.modal}>
        <div className={styles.modalPanel}>
          <div className={styles.modalHead}>
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>Confirmar disparo</p>
              <h3>Colocar comunicado na fila?</h3>
            </div>
            <button
              type="button"
              className={styles.modalClose}
              aria-label="Fechar"
              onClick={() => dialogRef.current?.close()}
            >
              <X size={18} />
            </button>
          </div>

          <div className={styles.modalPreview}>{batchTitle}</div>

          <p className={styles.modalMeta}>
            {christmas ? "Cada aluno receberá um cartão com seu primeiro nome. Total de " : "Esta mensagem será enfileirada para "}
            <strong>{count} {christmas ? "cartão(ões)" : "número(s) único(s)"}</strong> com envio
            automático de <strong>1 envio por minuto</strong> (tempo estimado:{" "}
            ~{count} min).
          </p>

          <div className={styles.modalActions}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => dialogRef.current?.close()}
            >
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" onClick={confirmSend}>
              <Send size={16} /> Confirmar envio
            </button>
          </div>
        </div>
      </dialog>

      <dialog ref={inactiveDialogRef} className={styles.modal}>
        <div className={styles.modalPanel}>
          <div className={styles.modalHead}>
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>Módulo inativo</p>
              <h3>Procure o desenvolvedor</h3>
            </div>
            <button
              type="button"
              className={styles.modalClose}
              aria-label="Fechar"
              onClick={() => inactiveDialogRef.current?.close()}
            >
              <X size={18} />
            </button>
          </div>

          <p className={styles.modalMeta}>
            Este módulo de envio de comunicados pelo WhatsApp está <strong>inativo no momento</strong>.
            Procure o desenvolvedor do sistema para solicitar a ativação antes de realizar disparos.
          </p>

          <div className={styles.modalActions}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => inactiveDialogRef.current?.close()}
            >
              Entendi
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
