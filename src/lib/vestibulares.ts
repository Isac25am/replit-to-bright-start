// Datas dos vestibulares e helpers de countdown.
// Estendível: adicione novas chaves para suportar mais vestibulares.

export type VestibularKey = "ENEM_2027" | "UERJ_2027_QE1";

export interface VestibularInfo {
  key: VestibularKey;
  nome: string;
  descricaoCurta: string;
  // Primeira data de aplicação (usada para countdown).
  dataProva: string; // ISO yyyy-mm-dd
  // false enquanto a banca não divulgar a data oficial (a UI mostra "data prevista").
  dataConfirmada: boolean;
  banca: string;
  formatoQuestoes: "multipla_escolha" | "mista";
}

export const VESTIBULARES: Record<VestibularKey, VestibularInfo> = {
  ENEM_2027: {
    key: "ENEM_2027",
    nome: "ENEM 2027",
    descricaoCurta: "Exame Nacional do Ensino Médio — 7 e 14 de novembro de 2027",
    // Dois domingos de aplicação (7 e 14/11); o countdown usa o primeiro.
    dataProva: "2027-11-07",
    dataConfirmada: true,
    banca: "INEP/ENEM",
    formatoQuestoes: "multipla_escolha",
  },
  UERJ_2027_QE1: {
    key: "UERJ_2027_QE1",
    nome: "UERJ 2027 — 1º EQ",
    descricaoCurta: "Primeiro Exame de Qualificação — UERJ",
    // PROVISÓRIA: a UERJ ainda não divulgou a data da 1ª fase; 06/06/2027 é uma estimativa.
    // Quando sair a data oficial, ajustar aqui e trocar dataConfirmada para true.
    dataProva: "2027-06-06",
    dataConfirmada: false,
    banca: "UERJ",
    formatoQuestoes: "mista",
  },
};

// Chaves antigas que já estão gravadas em perfis e blocos de estudo existentes.
const CHAVES_ANTIGAS: Record<string, VestibularKey> = { ENEM_2026: "ENEM_2027" };

const temChave = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);

export function resolveVestibularKey(key: string): VestibularKey | undefined {
  if (temChave(VESTIBULARES, key)) return key as VestibularKey;
  if (temChave(CHAVES_ANTIGAS, key)) return CHAVES_ANTIGAS[key];
  return undefined;
}

export function getVestibular(key: string): VestibularInfo | undefined {
  const k = resolveVestibularKey(key);
  return k ? VESTIBULARES[k] : undefined;
}

export function diasRestantes(isoDate: string, base?: Date): number {
  const now = base ?? new Date();
  const target = new Date(`${isoDate}T00:00:00`);
  const ms = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

export function proximaVestibularInfo(
  selecionados: string[],
  base?: Date,
): VestibularInfo | null {
  const lista = selecionados
    .map((k) => getVestibular(k))
    .filter((v): v is VestibularInfo => Boolean(v))
    .sort((a, b) => a.dataProva.localeCompare(b.dataProva));
  const now = base ?? new Date();
  const futuros = lista.filter((v) => new Date(`${v.dataProva}T00:00:00`) >= now);
  return futuros[0] ?? lista[0] ?? null;
}

export const MATERIAS = [
  "Matemática",
  "Linguagens e Códigos",
  "Redação",
  "Ciências da Natureza",
  "Ciências Humanas",
] as const;

export type Materia = (typeof MATERIAS)[number];

export function inicioDaSemana(base?: Date): Date {
  const d = new Date(base ?? new Date());
  const day = d.getDay(); // 0 = domingo
  const diff = (day === 0 ? -6 : 1 - day);
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
