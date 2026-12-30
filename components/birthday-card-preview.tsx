"use client";

import { useEffect, useState } from "react";
import { Cake, CalendarClock, RotateCcw, Save, Send, Sparkles } from "lucide-react";
import { GIFT_BUTTON_LABEL } from "@/lib/whatsapp/birthdays";
import {
  DEFAULT_TEMPLATES,
  VARIANT_COUNT,
  WEEKLY_SAMPLE,
  fillTemplate,
  templateError,
  templateFields,
  templateKey,
  templateLimit,
  type Campaign,
  type TemplateMap,
} from "@/lib/whatsapp/birthday-templates";
import styles from "@/app/admin/(protected)/comunicados/comunicados.module.css";

type Props = {
  isModuleActive: boolean;
  /** Textos em vigor; null quando não foi possível carregá-los. */
  initialTemplates: TemplateMap | null;
};

function describeTemplate(key: string) {
  const [campaign, kind, variant] = key.split(":");
  const name = campaign === "semanal" ? "Aviso 5 dias antes" : "Dia do aniversário";
  if (kind === "presente") return `${name}, mensagem do presente`;
  return `${name}, modelo ${Number(variant) + 1}${kind === "arte" ? " (frase da arte)" : ""}`;
}

export function BirthdayCardPreview({ isModuleActive, initialTemplates }: Props) {
  const [tab, setTab] = useState<Campaign>("dia");
  const [nome, setNome] = useState("Davi Luiz Monteiro");
  const [responsavel, setResponsavel] = useState("Maicon");
  const [idade, setIdade] = useState("10");
  const [variacao, setVariacao] = useState(0);
  const canEdit = initialTemplates !== null;
  const [saved, setSaved] = useState<TemplateMap>(initialTemplates ?? DEFAULT_TEMPLATES);
  const [drafts, setDrafts] = useState<TemplateMap>({});
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [telefone, setTelefone] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const numericAge = Math.max(1, Math.min(99, Number(idade) || 10));
  const inviteKey = templateKey(tab, "convite", variacao);
  const artKey = templateKey("dia", "arte", variacao);
  const giftKey = templateKey(tab, "presente");
  const textOf = (key: string) => drafts[key] ?? saved[key];
  const changedKeys = Object.keys(drafts);
  const isDirty = changedKeys.length > 0;
  const variantChanged = (index: number) =>
    templateKey(tab, "convite", index) in drafts || (tab === "dia" && templateKey("dia", "arte", index) in drafts);

  // A arte é gerada no servidor: espera uma pausa na digitação antes de pedir outra.
  const artPhrase = textOf(artKey);
  const [previewPhrase, setPreviewPhrase] = useState(artPhrase);
  useEffect(() => {
    const timer = setTimeout(() => setPreviewPhrase(artPhrase), 400);
    return () => clearTimeout(timer);
  }, [artPhrase]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const previewUrl =
    tab === "semanal"
      ? "/api/whatsapp/aniversario-preview?tipo=semanal"
      : `/api/whatsapp/aniversario-preview?nome=${encodeURIComponent(nome.trim() || "Atleta RS9")}&idade=${numericAge}&variacao=${variacao}&frase=${encodeURIComponent(previewPhrase)}`;

  const previewValues = {
    athleteName: nome.trim() || "Atleta RS9",
    guardianName: responsavel.trim() || "Responsável",
    age: numericAge,
    ...WEEKLY_SAMPLE,
  };

  function editTemplate(key: string, text: string) {
    setSaveFeedback(null);
    setDrafts((prev) => {
      const next = { ...prev, [key]: text };
      if (text === saved[key]) delete next[key];
      return next;
    });
  }

  async function saveChanges() {
    setSaveFeedback(null);
    const changes = drafts;
    for (const [key, text] of Object.entries(changes)) {
      const error = templateError(key, text);
      if (error) {
        setSaveFeedback({ type: "err", text: `${describeTemplate(key)}: ${error}` });
        return;
      }
    }
    setSaving(true);
    try {
      const response = await fetch("/api/whatsapp/modelos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelos: changes }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setSaveFeedback({ type: "err", text: body?.erro ?? "Não foi possível salvar." });
        return;
      }
      setSaved((prev) => ({ ...prev, ...changes }));
      setDrafts({});
      setSaveFeedback({ type: "ok", text: "Alterações salvas. Os próximos envios já usam o novo texto." });
    } catch {
      setSaveFeedback({ type: "err", text: "Falha de conexão ao salvar. Suas alterações continuam na tela." });
    } finally {
      setSaving(false);
    }
  }

  function renderEditor(key: string, label: string, rows: number) {
    const text = textOf(key);
    return (
      <div>
        <label className="field">
          <span>{label}</span>
          <textarea
            value={text}
            rows={rows}
            maxLength={templateLimit(key)}
            disabled={!canEdit || saving}
            onChange={(e) => editTemplate(key, e.target.value)}
          />
        </label>
        <div className={styles.templateEditorFoot}>
          <small>
            Campos automáticos: {templateFields(key).map((field) => `{${field}}`).join(" ")} · {text.length}/{templateLimit(key)}
          </small>
          {canEdit && text !== DEFAULT_TEMPLATES[key] && (
            <button type="button" className={styles.inlineAction} disabled={saving} onClick={() => editTemplate(key, DEFAULT_TEMPLATES[key])}>
              <RotateCcw size={12} style={{ display: "inline", verticalAlign: "-1px", marginRight: 4 }} />
              Usar texto padrão
            </button>
          )}
        </div>
      </div>
    );
  }

  async function sendTest() {
    setFeedback(null);
    if (isDirty) {
      setFeedback({ type: "err", text: "Salve ou descarte as alterações antes de enviar o teste." });
      return;
    }
    if (!telefone.trim()) {
      setFeedback({ type: "err", text: "Informe seu telefone com DDD para receber o teste." });
      return;
    }
    setSending(true);
    try {
      const response = await fetch("/api/whatsapp/aniversario-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: tab,
          nome,
          responsavel,
          idade: numericAge,
          variacao,
          telefone,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setFeedback({ type: "err", text: body?.erro ?? "Falha ao enviar teste." });
        return;
      }
      setFeedback({
        type: "ok",
        text: "Teste aceito pela Z-API. Veja o status em Acompanhamento.",
      });
    } catch {
      setFeedback({ type: "err", text: "Falha de conexão ao enviar o teste." });
    } finally {
      window.dispatchEvent(new Event("birthday-delivery-updated"));
      setSending(false);
    }
  }

  return (
    <section id="aniversariantes" className={`${styles.panel} ${styles.birthdayPanel}`}>
      <div className={styles.panelHead}>
        <div>
          <p className="section-kicker">Automação automática · Maizum + RS9</p>
          <h2>Aniversariantes</h2>
          <p className={styles.panelSub}>Envio automático no dia do aniversário e aviso 5 dias antes. Edite os textos, confira a arte e faça um teste no seu WhatsApp.</p>
        </div>
        <span className={`${styles.miniBadge} ${styles.stAccepted}`}>
          {tab === "semanal" ? (
            <><CalendarClock size={13} /> Diário · 08h30 (5 dias antes do niver)</>
          ) : (
            <><Cake size={13} /> Diário · 08h00 (dia do niver)</>
          )}
        </span>
      </div>

      <div className={styles.modeTabs} role="tablist" aria-label="Tipo de automação de aniversário">
        <button
          type="button"
          className={`${styles.modeTab} ${tab === "dia" ? styles.modeTabActive : ""}`}
          onClick={() => { setTab("dia"); setFeedback(null); }}
        >
          <Cake size={15} /> Dia do Aniversário (Maizum Hot · prontos)
        </button>
        <button
          type="button"
          className={`${styles.modeTab} ${tab === "semanal" ? styles.modeTabActive : ""}`}
          onClick={() => { setTab("semanal"); setFeedback(null); }}
        >
          <CalendarClock size={15} /> Aviso 5 dias antes (CardápioZum · congelados)
        </button>
      </div>

      <div className={styles.birthdayPreviewGrid}>
        <div className={styles.birthdayArtFrame}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={
              tab === "semanal"
                ? "Prévia do banner de parceria Maizum e RS9"
                : "Prévia da arte de aniversário RS9 e Maizum"
            }
          />
        </div>

        <div className={styles.birthdayControls}>
          <div className={styles.birthdayFields}>
            <label className="field">
              <span>Nome do atleta (prévia)</span>
              <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} />
            </label>
            <label className="field">
              <span>Idade</span>
              <input
                type="number"
                min={3}
                max={99}
                value={idade}
                onChange={(e) => setIdade(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Responsável (legenda)</span>
              <input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} maxLength={80} />
            </label>
          </div>

          <div>
            <p className="label" style={{ margin: "0 0 8px" }}>
              <Sparkles size={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }} />
              Variação da mensagem ({VARIANT_COUNT} modelos)
            </p>
            <div className={styles.templates}>
              {Array.from({ length: VARIANT_COUNT }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  className={`${styles.modeTab} ${variacao === index ? styles.modeTabActive : ""}`}
                  onClick={() => setVariacao(index)}
                >
                  Modelo {index + 1}{variantChanged(index) ? " •" : ""}
                </button>
              ))}
            </div>
          </div>

          {!canEdit && (
            <div className={`${styles.feedback} ${styles.feedbackError}`} role="alert">
              Não foi possível carregar os textos salvos. Recarregue a página para editar.
            </div>
          )}

          {tab === "dia" && renderEditor(artKey, "Frase da arte", 2)}
          {renderEditor(
            inviteKey,
            tab === "semanal"
              ? "Legenda do aviso 5 dias antes (CardápioZum · congelados)"
              : "Legenda do dia do aniversário (Maizum Hot · prontos)",
            8
          )}
          <div>
            <p className="label" style={{ margin: "0 0 6px" }}>Como a família recebe</p>
            <div className={styles.captionBox}>{fillTemplate(textOf(inviteKey), previewValues)}</div>
          </div>

          <details key={tab}>
            <summary className={styles.modeTab}>
              Mensagem após tocar em “{GIFT_BUTTON_LABEL}”{giftKey in drafts ? " •" : ""}
            </summary>
            <div style={{ marginTop: 12 }}>
              {renderEditor(giftKey, "Mensagem do presente (igual para os 5 modelos)", 9)}
            </div>
          </details>

          {isDirty && (
            <div className={styles.saveBar}>
              <span>{changedKeys.length === 1 ? "1 texto alterado" : `${changedKeys.length} textos alterados`}</span>
              <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => { setDrafts({}); setSaveFeedback(null); }}>
                Descartar
              </button>
              <button type="button" className="btn btn-primary" disabled={saving} onClick={saveChanges}>
                <Save size={15} /> {saving ? "Salvando..." : "Salvar alterações"}
              </button>
            </div>
          )}
          {saveFeedback && (
            <div
              className={`${styles.feedback} ${saveFeedback.type === "ok" ? styles.feedbackSuccess : styles.feedbackError}`}
              style={{ marginTop: 0 }}
              role={saveFeedback.type === "err" ? "alert" : "status"}
            >
              {saveFeedback.text}
            </div>
          )}

          {isModuleActive && (
            <div className={styles.manualBox} style={{ marginTop: 0 }}>
              <label htmlFor="birthday-test-phone">Enviar prévia real no meu WhatsApp</label>
              <div className={styles.searchRow} style={{ marginBottom: 0 }}>
                <input
                  id="birthday-test-phone"
                  className="search-input"
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="Ex.: (48) 99999-0000"
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={sending}
                  onClick={sendTest}
                  style={{ whiteSpace: "nowrap" }}
                >
                  <Send size={15} /> {sending ? "Enviando..." : "Testar arte"}
                </button>
              </div>
              {feedback && (
                <div
                  className={`${styles.feedback} ${feedback.type === "ok" ? styles.feedbackSuccess : styles.feedbackError}`}
                  role={feedback.type === "err" ? "alert" : "status"}
                >
                  {feedback.text}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
