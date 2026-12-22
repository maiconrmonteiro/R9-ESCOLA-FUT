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
  const athleteFirst = firstName(athleteName);
  const athleteFull = titleCase(athleteName);
  const guardianFirst = firstName(guardianName);
  const agePhrase = age > 0 ? ` (${age} anos)` : "";
  const dayRef = weekdayLabel === "domingo" || weekdayLabel === "sábado"
    ? `neste ${weekdayLabel} (${dateLabel})`
    : `nesta ${weekdayLabel} (${dateLabel})`;
  const safeIndex = ((variantIndex % 5) + 5) % 5;

  const variations = [
    `🎉⚽ *O aniversário do(a) ${athleteFirst} está chegando!* ⚽🎉\n\n` +
      `Olá, ${guardianFirst}! Sabemos que ${dayRef} é o grande dia do(a) atleta *${athleteFull}*${agePhrase}, e a *Escola de Futebol RS9* junto com a *Maizum* já estão na torcida por essa comemoração! 🥳\n\n` +
      `❄️🥟 *Já se programou para a festa?*\n` +
      `Com a *Maizum Alimentos Congelados*, você pode encomendar os salgados congelados com antecedência, guardar em casa e preparar na hora certa — com *10% de desconto*!\n` +
      `🎟️ *Cupom:* *RS9*\n` +
      `🌐 *Encomende em:* www.cardapiozum.com.br\n` +
      `📍 Válido na *retirada no balcão* e na *entrega*, de *segunda a sábado*.\n\n` +
      `💛💚 _Um oferecimento *Maizum Alimentos Congelados* em parceria com a *Escola de Futebol RS9*._`,

    `🎂✨ *Semana de festa para o(a) ${athleteFirst}!* ✨🎂\n\n` +
      `Olá, ${guardianFirst}! O aniversário do(a) *${athleteFull}*${agePhrase} é logo ali, ${dayRef}! Que semana especial para a família! 💚💛\n\n` +
      `🎁 *Presente antecipado da parceria RS9 + Maizum:*\n` +
      `Garanta *10% de desconto em salgados congelados* para comprar antes, deixar guardado em casa e curtir o dia sem correria!\n` +
      `🎟️ *Cupom:* *RS9*\n` +
      `🌐 *Site:* www.cardapiozum.com.br\n` +
      `✅ Válido para *retirada no balcão e entrega*, de *segunda-feira a sábado*.\n\n` +
      `_Um oferecimento *Maizum Alimentos Congelados* · Parceira oficial *Escola de Futebol RS9*._`,

    `⚽🥳 *Contagem regressiva para o aniversário do(a) ${athleteFirst}!* 🥳⚽\n\n` +
      `Olá, ${guardianFirst}! Falta pouquinho para comemorar o aniversário do(a) atleta *${athleteFull}*${agePhrase} ${dayRef}! 🎈\n\n` +
      `🥟❄️ *Facilite a comemoração comprando antes:*\n` +
      `No site www.cardapiozum.com.br você encontra os *salgados congelados da Maizum* para encomendar antecipado, guardar no freezer e ter tudo pronto no dia!\n` +
      `🎟️ Use o cupom *RS9* e ganhe *10% de desconto*\n` +
      `🛍️ *Regras:* válido na *retirada no balcão* e na *entrega*, de *segunda a sábado*.\n\n` +
      `_Benefício exclusivo *Maizum Alimentos Congelados* em parceria com a *Escola de Futebol RS9*._`,

    `🎈💚 *Vem aí o aniversário do(a) ${athleteFirst}!* 💛⚽\n\n` +
      `Olá, ${guardianFirst}! A equipe da *Escola de Futebol RS9* lembrou que ${dayRef} é o aniversário do(a) *${athleteFull}*${agePhrase} e trouxe uma vantagem especial para a família!\n\n` +
      `❄️ *10% OFF em salgados congelados Maizum:*\n` +
      `Ideal para comprar com calma nesta semana, guardar em casa e servir quentinho na comemoração!\n` +
      `🎟️ *Cupom:* *RS9*\n` +
      `🌐 *Faça seu pedido em:* www.cardapiozum.com.br\n` +
      `📅 Válido de *segunda-feira a sábado*, na *retirada no balcão* e na *entrega*.\n\n` +
      `_Um oferecimento *Maizum Alimentos Congelados* em parceria com a *Escola de Futebol RS9*._`,

    `🌟🎂 *O grande dia do(a) ${athleteFirst} é nesta semana!* ⚽🎉\n\n` +
      `Olá, ${guardianFirst}! ${dayRef.charAt(0).toUpperCase() + dayRef.slice(1)} celebramos o aniversário do(a) atleta *${athleteFull}*${agePhrase}! 🥳\n\n` +
      `🥟 *Antecipe os salgados da festa com desconto:*\n` +
      `A *Maizum* liberou *10% de desconto* em *salgados congelados* no site www.cardapiozum.com.br — é só pedir antes, guardar em casa e aproveitar o dia!\n` +
      `🎟️ *Cupom:* *RS9*\n` +
      `📌 *Condições:* válido para *retirada no balcão e entrega*, de *segunda a sábado*.\n\n` +
      `_Oferecimento *Maizum Alimentos Congelados* · Em parceria com a *Escola de Futebol RS9*._`,
  ];

  return variations[safeIndex];
}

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

export function buildBirthdayMessage(
  athleteName: string,
  guardianName: string,
  age: number,
  variantIndex = 0
) {
  const athleteFirst = firstName(athleteName);
  const athleteFull = titleCase(athleteName);
  const guardianFirst = firstName(guardianName);
  const agePhrase = age > 0 ? ` pelos *${age} anos*` : "";
  const ageOf = age > 0 ? ` de *${age} anos*` : "";
  const safeIndex = ((variantIndex % 5) + 5) % 5;

  const variations = [
    `🎉⚽ *Feliz aniversário, ${athleteFirst}!* ⚽🎉\n\n` +
      `Olá, ${guardianFirst}! Hoje é dia de festa na *Escola de Futebol RS9*! Parabéns ao(à) atleta *${athleteFull}*${agePhrase}! Desejamos muita saúde, alegria, amizades e muitos gols dentro e fora de campo. 🥳🎂\n\n` +
      `🎁 *Presente especial de aniversário:*\n` +
      `Para deixar a comemoração ainda mais gostosa, a *Maizum* oferece *10% de desconto em salgados prontos*!\n` +
      `🎟️ *Cupom:* *RS9*\n` +
      `🌐 *Peça pelo site:* www.maizumhot.com.br\n` +
      `📍 Válido na *retirada no balcão* e na *entrega*, de *segunda a sábado*.\n\n` +
      `💛💚 _Um oferecimento *Maizum* em parceria com a *Escola de Futebol RS9*._`,

    `🥳🎂 *Parabéns, ${athleteFirst}!* ⚽✨\n\n` +
      `Olá, ${guardianFirst}! A família *RS9* e a *Maizum* passaram para comemorar o aniversário${ageOf} do(a) atleta *${athleteFull}*! Que este novo ano de vida traga ainda mais energia, sonhos realizados e momentos inesquecíveis! 💚💛\n\n` +
      `🥟 *Vai comemorar? Tem desconto nos salgados prontos!*\n` +
      `Use o cupom *RS9* em www.maizumhot.com.br e garanta *10% de desconto* no seu pedido.\n` +
      `✅ Válido para *retirada no balcão e entrega*\n` +
      `📅 Utilização de *segunda-feira a sábado*\n\n` +
      `_Um oferecimento *Maizum* · Parceira oficial *Escola de Futebol RS9*._`,

    `⚽🎉 *Hoje o golaço é do(a) ${athleteFirst}!* 🎉⚽\n\n` +
      `Olá, ${guardianFirst}! Desejamos um feliz aniversário${ageOf} para *${athleteFull}*, cheio de saúde, sorrisos, disciplina e grandes conquistas! É uma alegria acompanhar esse(a) craque na nossa escolinha! 🥳💚\n\n` +
      `🎉 *Mimo da parceria RS9 + Maizum:*\n` +
      `Aproveite *10% de desconto* em *salgados prontos* comprando pelo site www.maizumhot.com.br!\n` +
      `🎟️ *Cupom:* *RS9*\n` +
      `🛍️ *Regras:* válido para *retirada no balcão* e *entrega*, de *segunda a sábado*.\n\n` +
      `_Homenagem oferecida por *Maizum* em parceria com a *Escola de Futebol RS9*._`,

    `🎂💚 *Dia de celebrar o(a) ${athleteFirst}!* 💛⚽\n\n` +
      `Olá, ${guardianFirst}! Hoje a torcida inteira da *Escola de Futebol RS9* vibra pelo aniversário${ageOf} de *${athleteFull}*! Que nunca faltem alegria, saúde, diversão e grandes jogadas neste novo ciclo! 🥳🎉\n\n` +
      `🎁 *Desconto especial para a festa:*\n` +
      `Garanta *10% OFF em salgados prontos* usando o cupom *RS9* no site www.maizumhot.com.br.\n` +
      `🚗 Válido tanto na *retirada no balcão* quanto na *entrega*\n` +
      `🗓️ Disponível de *segunda-feira a sábado*\n\n` +
      `_Um oferecimento *Maizum* em parceria com a *Escola de Futebol RS9*._`,

    `🌟⚽ *Feliz aniversário, ${athleteFirst}!* 🎂🥳\n\n` +
      `Olá, ${guardianFirst}! Parabéns ao(à) atleta *${athleteFull}*${agePhrase}! Que cada treino, cada sorriso e cada desafio deste novo ano tragam ainda mais conquistas e felicidade! 💚💛\n\n` +
      `🥟 *Presente Maizum para os responsáveis RS9:*\n` +
      `Compre *salgados prontos* com *10% de desconto* em www.maizumhot.com.br usando o cupom *RS9*!\n` +
      `📌 *Condições:* válido para *retirada no balcão e entrega*, de *segunda a sábado*.\n\n` +
      `_Oferecimento *Maizum* · Em parceria com a *Escola de Futebol RS9*._`,
  ];

  return variations[safeIndex];
}
