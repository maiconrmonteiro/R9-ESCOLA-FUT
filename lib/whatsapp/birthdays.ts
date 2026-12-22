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
    `🎉⚽ *Feliz aniversário, ${athleteFirst}!* ⚽🎉\n\nOlá, ${guardianFirst}! Hoje é dia de festa na *Escola de Futebol RS9*!\n\nParabéns ao(à) atleta *${athleteFull}*${agePhrase}! Desejamos muita saúde, alegria, amizades e muitos gols dentro e fora de campo. 🥳🎂\n\n💛💚 _Um oferecimento *Maizum Alimentos Congelados* em parceria com a *Escola de Futebol RS9*._`,
    `🥳🎂 *Parabéns, ${athleteFirst}!* ⚽✨\n\nOlá, ${guardianFirst}! A família *RS9* e a *Maizum* passaram aqui para comemorar o aniversário${ageOf} do(a) atleta *${athleteFull}*!\n\nQue este novo ano de vida traga ainda mais energia, sonhos realizados e momentos inesquecíveis em campo! 💚💛\n\n_Um oferecimento *Maizum Alimentos Congelados* · Parceira oficial *Escola de Futebol RS9*._`,
    `⚽🎉 *Hoje o golaço é do(a) ${athleteFirst}!* 🎉⚽\n\nOlá, ${guardianFirst}! Queremos desejar um feliz aniversário${ageOf} para *${athleteFull}*, cheio de saúde, sorrisos, disciplina e grandes conquistas!\n\nÉ uma alegria acompanhar a evolução desse(a) craque na nossa escolinha! 🥳💚\n\n_Homenagem oferecida por *Maizum Alimentos Congelados* em parceria com a *Escola de Futebol RS9*._`,
    `🎂💚 *Dia de celebrar o(a) ${athleteFirst}!* 💛⚽\n\nOlá, ${guardianFirst}! Hoje a torcida inteira da *Escola de Futebol RS9* vibra pelo aniversário${ageOf} de *${athleteFull}*!\n\nQue nunca faltem alegria, saúde, diversão e grandes jogadas neste novo ciclo! 🥳🎉\n\n_Um oferecimento *Maizum Alimentos Congelados* em parceria com a *Escola de Futebol RS9*._`,
    `🌟⚽ *Feliz aniversário, ${athleteFirst}!* 🎂🥳\n\nOlá, ${guardianFirst}! Parabéns ao(à) atleta *${athleteFull}*${agePhrase}! Que cada treino, cada sorriso e cada desafio deste novo ano tragam ainda mais conquistas e felicidade!\n\nUm grande abraço de toda a nossa equipe! 💚💛\n\n_Oferecimento *Maizum Alimentos Congelados* · Em parceria com a *Escola de Futebol RS9*._`,
  ];

  return variations[safeIndex];
}
