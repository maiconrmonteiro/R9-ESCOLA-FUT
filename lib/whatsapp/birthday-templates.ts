import { firstName, BIRTHDAY_CARD_MESSAGES } from "./birthdays";

/** "semanal" identifica no banco o aviso enviado 5 dias antes (nome mantido por compatibilidade). */
export type Campaign = "dia" | "semanal";
export type TemplateKind = "convite" | "arte" | "presente";
export type TemplateMap = Record<string, string>;

export const VARIANT_COUNT = BIRTHDAY_CARD_MESSAGES.length;

/** Data usada na prévia e no envio de teste do aviso antecipado. */
export const WEEKLY_SAMPLE = { weekdayLabel: "sexta-feira", dateLabel: "25/12" };

export function safeVariant(index: number) {
  return ((Math.trunc(index) % VARIANT_COUNT) + VARIANT_COUNT) % VARIANT_COUNT;
}

export function templateKey(campaign: Campaign, kind: TemplateKind, variant = 0) {
  return kind === "presente" ? `${campaign}:presente` : `${campaign}:${kind}:${safeVariant(variant)}`;
}

const WEEKLY_OPENINGS = [
  "⚽ *A semana de {atleta} é especial!*",
  "🎂 *Falta pouco, {atleta}!*",
  "🎉 *Tem aniversário chegando, {atleta}!*",
  "💚 *A torcida já está em festa, {atleta}!*",
  "🥳 *Começou a contagem regressiva, {atleta}!*",
];

export const DEFAULT_TEMPLATES: TemplateMap = {
  [templateKey("dia", "presente")]: [
    "🎁 *Seu presente de aniversário chegou!*",
    "A Escola de Futebol RS9 e a Maizum prepararam um mimo para a comemoração: *10% de desconto em salgados prontos* da Maizum Hot.",
    "🎟️ Use o cupom *RS9* em www.maizumhot.com.br. Vale de segunda a sábado, para retirada no balcão ou entrega.",
    "Acompanhe a escola e a Maizum no Instagram: @escoladefutebolrs9_caf · @maizumcongelados · @maizumhot",
  ].join("\n\n"),
  [templateKey("semanal", "presente")]: [
    "🎁 *Seu presente antecipado da RS9 e da Maizum chegou!*",
    "Use o cupom *RS9* em www.cardapiozum.com.br e ganhe *10% de desconto em salgados congelados*. Você pode encomendar antes e preparar no dia da festa.",
    "Válido de segunda a sábado, para retirada no balcão ou entrega. Boa comemoração! 💚",
  ].join("\n\n"),
};

BIRTHDAY_CARD_MESSAGES.forEach((phrase, index) => {
  DEFAULT_TEMPLATES[templateKey("dia", "arte", index)] = phrase;
  DEFAULT_TEMPLATES[templateKey("dia", "convite", index)] = [
    "⚽🎉 *Feliz aniversário, {atleta}!*",
    `Olá, {responsavel}! Hoje o time da RS9 comemora os {idade} anos de {atleta}! ${phrase} 💚`,
    "🎁 A RS9 e a Maizum prepararam um presente para a família. Toque no botão para receber!",
  ].join("\n\n");
  DEFAULT_TEMPLATES[templateKey("semanal", "convite", index)] = [
    WEEKLY_OPENINGS[index],
    "Olá, {responsavel}! {atleta} completa {idade} anos {dia_semana}, dia {data}. O time da RS9 já está na torcida por uma comemoração cheia de alegria!",
    "🎁 A RS9 e a Maizum prepararam um presente para ajudar a organizar a festa. Toque no botão para receber!",
  ].join("\n\n");
});

/** Campos automáticos aceitos em cada texto. */
export function templateFields(key: string): string[] {
  const [campaign, kind] = key.split(":");
  if (kind !== "convite") return ["atleta", "idade"];
  return campaign === "semanal"
    ? ["atleta", "responsavel", "idade", "dia_semana", "data"]
    : ["atleta", "responsavel", "idade"];
}

export function templateLimit(key: string) {
  const kind = key.split(":")[1];
  return kind === "arte" ? 140 : kind === "convite" ? 900 : 2000;
}

/** Retorna a mensagem de erro, ou null quando o texto pode ser salvo. */
export function templateError(key: string, body: string): string | null {
  if (!Object.hasOwn(DEFAULT_TEMPLATES, key)) return "Modelo desconhecido.";
  if (!body.trim()) return "O texto não pode ficar vazio.";
  if (body.length > templateLimit(key)) return `O texto passou de ${templateLimit(key)} caracteres.`;
  const fields = templateFields(key);
  const unknown = [...body.matchAll(/\{([^{}]*)\}/g)].find((match) => !fields.includes(match[1]));
  if (unknown) return `O campo ${unknown[0]} não existe neste texto. Use: ${fields.map((f) => `{${f}}`).join(", ")}.`;
  return null;
}

export type TemplateValues = {
  athleteName: string;
  guardianName?: string;
  age: number;
  weekdayLabel?: string;
  dateLabel?: string;
};

export function fillTemplate(body: string, values: TemplateValues) {
  const fields: Record<string, string | undefined> = {
    atleta: firstName(values.athleteName),
    responsavel: values.guardianName ? firstName(values.guardianName) : undefined,
    idade: String(values.age),
    dia_semana: values.weekdayLabel,
    data: values.dateLabel,
  };
  return body.replace(/\{([a-z_]+)\}/g, (match, name: string) => fields[name] ?? match);
}
