"use client";

import { useState } from "react";
import { Cake, Send, Sparkles } from "lucide-react";
import { BIRTHDAY_CARD_MESSAGES, buildBirthdayMessage } from "@/lib/whatsapp/birthdays";
import styles from "@/app/admin/(protected)/comunicados/comunicados.module.css";

type Props = {
  isModuleActive: boolean;
};

export function BirthdayCardPreview({ isModuleActive }: Props) {
  const [nome, setNome] = useState("Davi Luiz Monteiro");
  const [responsavel, setResponsavel] = useState("Maicon");
  const [idade, setIdade] = useState("10");
  const [variacao, setVariacao] = useState(0);
  const [telefone, setTelefone] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const numericAge = Math.max(1, Math.min(99, Number(idade) || 10));
  const previewUrl = `/api/whatsapp/aniversario-preview?nome=${encodeURIComponent(nome.trim() || "Atleta RS9")}&idade=${numericAge}&variacao=${variacao}`;
  const captionPreview = buildBirthdayMessage(nome || "Atleta RS9", responsavel || "Responsável", numericAge, variacao);

  async function sendTest() {
    setFeedback(null);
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
      setFeedback({ type: "ok", text: "Arte de aniversário enviada com sucesso para o WhatsApp informado!" });
    } catch {
      setFeedback({ type: "err", text: "Falha de conexão ao enviar o teste." });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className={styles.panel} style={{ marginTop: 22 }}>
      <div className={styles.panelHead}>
        <div>
          <p className="section-kicker">Automação diária · 08h00</p>
          <h2>Arte de Aniversariantes (Oferecimento Maizum + RS9)</h2>
        </div>
        <span className={`${styles.miniBadge} ${styles.stAccepted}`}>
          <Cake size={13} /> 1x ao dia automático
        </span>
      </div>

      <div className={styles.birthdayPreviewGrid}>
        <div className={styles.birthdayArtFrame}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Prévia da arte de aniversário RS9 e Maizum" />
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
              Variação da mensagem ({BIRTHDAY_CARD_MESSAGES.length} modelos)
            </p>
            <div className={styles.templates}>
              {BIRTHDAY_CARD_MESSAGES.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  className={`${styles.modeTab} ${variacao === index ? styles.modeTabActive : ""}`}
                  onClick={() => setVariacao(index)}
                >
                  Modelo {index + 1}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="label" style={{ margin: "0 0 6px" }}>Legenda enviada junto com a imagem</p>
            <div className={styles.captionBox}>{captionPreview}</div>
          </div>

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
