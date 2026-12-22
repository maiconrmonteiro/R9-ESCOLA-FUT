import { titleCase } from "@/lib/utils";

export const BIRTHDAY_CARD_MESSAGES = [
  "Que este novo ciclo seja repleto de saúde, alegria, grandes amizades e muitos gols dentro e fora de campo!",
  "Celebramos o seu dia com muito orgulho! Continue brilhando nos treinos, sonhando alto e jogando com o coração.",
  "Parabéns por mais um ano de vida! Que nunca faltem energia, sorrisos, disciplina e vitórias na sua caminhada.",
  "Hoje a torcida inteira vibra por você! Desejamos um ano incrível, cheio de conquistas, diversão e grandes jogadas.",
  "Mais um ano de vida para comemorar em grande estilo! Que cada treino e cada desafio tragam ainda mais motivos para sorrir.",
] as const;

export function normalizeBrazilianPhone(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || !/^\+?[\d ().-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");
  const normalized = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return /^55[1-9]\d{9,10}$/.test(normalized) ? normalized : null;
}

export function todayInSaoPaulo(now = new Date()) {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
  const [year, month, day] = iso.split("-").map(Number);
  return { iso, year, month, day };
}

export function birthdayAgeIfToday(
  birthDate: string | null | undefined,
  year: number,
  month: number,
  day: number
): number | null {
  if (!birthDate) return null;
  const [by, bm, bd] = birthDate.split("-").map(Number);
  if (!by || !bm || !bd || bm !== month) return null;
  const lastDayOfMonth = new Date(Date.UTC(year, bm, 0)).getUTCDate();
  const celebrationDay = Math.min(bd, lastDayOfMonth);
  if (celebrationDay !== day) return null;
  return year - by;
}

const WEEKDAY_PT = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
] as const;

export type UpcomingWeekBirthday = {
  daysAhead: number;
  celebrationYear: number;
  age: number;
  dateLabel: string;
  weekdayLabel: string;
};

/**
 * Retorna dados do aniversário se cair entre amanhã (+1 dia) e +6 dias (terça a domingo
 * quando executado na segunda-feira). Aniversariantes do próprio dia (0 dias) ficam de fora
 * para não receberem duas mensagens na segunda-feira.
 */
export function upcomingWeekBirthday(
  birthDate: string | null | undefined,
  todayYear: number,
  todayMonth: number,
  todayDay: number
): UpcomingWeekBirthday | null {
  if (!birthDate) return null;
  const [by, bm, bd] = birthDate.split("-").map(Number);
  if (!by || !bm || !bd) return null;

  const todayUtc = Date.UTC(todayYear, todayMonth - 1, todayDay);
  const dayOf = (year: number) => Math.min(bd, new Date(Date.UTC(year, bm, 0)).getUTCDate());

  let next = Date.UTC(todayYear, bm - 1, dayOf(todayYear));
  if (next < todayUtc) {
    next = Date.UTC(todayYear + 1, bm - 1, dayOf(todayYear + 1));
  }

  const daysAhead = Math.round((next - todayUtc) / 86400000);
  if (daysAhead < 1 || daysAhead > 6) return null;

  const nextDate = new Date(next);
  const celebrationYear = nextDate.getUTCFullYear();
  const dd = String(nextDate.getUTCDate()).padStart(2, "0");
  const mm = String(nextDate.getUTCMonth() + 1).padStart(2, "0");
  const weekday = WEEKDAY_PT[nextDate.getUTCDay()];

  return {
    daysAhead,
    celebrationYear,
    age: celebrationYear - by,
    dateLabel: `${dd}/${mm}`,
    weekdayLabel: weekday,
  };
}

export function buildWeeklyBirthdayMessage(
  athleteName: string,
  guardianName: string,
  age: number,
  weekdayLabel: string,
  dateLabel: string,
  variantIndex = 0
) {
  const athlete = firstName(athleteName);
  const openings = [
    `⚽ *A semana de ${athlete} é especial!*`,
    `🎂 *Falta pouco, ${athlete}!*`,
    `🎉 *Tem aniversário chegando, ${athlete}!*`,
    `💚 *A torcida já está em festa, ${athlete}!*`,
    `🥳 *Começou a contagem regressiva, ${athlete}!*`,
  ];
  const title = openings[((variantIndex % openings.length) + openings.length) % openings.length];
  const occasion = age > 0 ? `completa ${age} anos` : "faz aniversário";
  return [
    title,
    `Olá, ${firstName(guardianName)}! ${athlete} ${occasion} ${weekdayLabel}, dia ${dateLabel}. O time da RS9 já está na torcida por uma comemoração cheia de alegria!`,
    "🎁 A RS9 e a Maizum prepararam um presente para ajudar a organizar a festa. Toque no botão para receber!",
  ].join("\n\n");
}

export const WEEKLY_GIFT_MESSAGE = [
  "🎁 *Seu presente antecipado da RS9 e da Maizum chegou!*",
  "Use o cupom *RS9* em www.cardapiozum.com.br e ganhe *10% de desconto em salgados congelados*. Você pode encomendar antes e preparar no dia da festa.",
  "Válido de segunda a sábado, para retirada no balcão ou entrega. Boa comemoração! 💚",
].join("\n\n");

export function pickBirthdayVariantIndex(seed: string, year: number): number {
  let hash = year * 31;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 33 + seed.charCodeAt(i)) >>> 0;
  }
  return hash % BIRTHDAY_CARD_MESSAGES.length;
}

function firstName(fullName: string) {
  return titleCase(fullName).split(/\s+/)[0] || titleCase(fullName);
}

export function getBirthdayCardMessage(variantIndex: number) {
  const safeIndex = ((variantIndex % BIRTHDAY_CARD_MESSAGES.length) + BIRTHDAY_CARD_MESSAGES.length) % BIRTHDAY_CARD_MESSAGES.length;
  return BIRTHDAY_CARD_MESSAGES[safeIndex];
}

export const GIFT_BUTTON_LABEL = "Quero receber presente";

export const BIRTHDAY_GIFT_MESSAGE = [
  "🎁 *Seu presente de aniversário chegou!*",
  "A Escola de Futebol RS9 e a Maizum prepararam um mimo para a comemoração: *10% de desconto em salgados prontos* da Maizum Hot.",
  "🎟️ Use o cupom *RS9* em www.maizumhot.com.br. Vale de segunda a sábado, para retirada no balcão ou entrega.",
  "Acompanhe a escola e a Maizum no Instagram: @escoladefutebolrs9_caf · @maizumcongelados · @maizumhot",
].join("\n\n");

export function buildBirthdayMessage(
  athleteName: string,
  guardianName: string,
  age: number,
  variantIndex = 0
) {
  const athlete = firstName(athleteName);
  const occasion = age > 0 ? `os ${age} anos de ${athlete}` : `o aniversário de ${athlete}`;
  return [
    `⚽🎉 *Feliz aniversário, ${athlete}!*`,
    `Olá, ${firstName(guardianName)}! Hoje o time da RS9 comemora ${occasion}! ${getBirthdayCardMessage(variantIndex)} 💚`,
    "🎁 A RS9 e a Maizum prepararam um presente para a família. Toque no botão para receber!",
  ].join("\n\n");
}
