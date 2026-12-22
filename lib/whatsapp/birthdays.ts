import { titleCase } from "@/lib/utils";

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

export function birthdayAgeIfToday(birthDate: string | null | undefined, year: number, month: number, day: number): number | null {
  if (!birthDate) return null;
  const [by, bm, bd] = birthDate.split("-").map(Number);
  if (!by || !bm || !bd || bm !== month) return null;
  const lastDayOfMonth = new Date(Date.UTC(year, bm, 0)).getUTCDate();
  const celebrationDay = Math.min(bd, lastDayOfMonth);
  if (celebrationDay !== day) return null;
  return year - by;
}

function firstName(fullName: string) {
  return titleCase(fullName).split(/\s+/)[0] || titleCase(fullName);
}

export function buildBirthdayMessage(athleteName: string, guardianName: string, age: number) {
  const athleteFirst = firstName(athleteName);
  const athleteFull = titleCase(athleteName);
  const guardianFirst = firstName(guardianName);
  const ageLabel = age > 0 ? ` de *${age} anos*` : "";

  return (
    `🎉⚽ *Feliz aniversário, ${athleteFirst}!* ⚽🎉\n\n` +
    `Olá, ${guardianFirst}! Hoje é um dia muito especial para a família *Escola de Futebol RS9*!\n\n` +
    `Desejamos ao(à) atleta *${athleteFull}* um feliz aniversário${ageLabel}, com muita saúde, alegria, conquistas e muitos gols dentro e fora de campo! 🥳🎂\n\n` +
    `Um grande abraço de toda a equipe RS9! 💚💛`
  );
}
