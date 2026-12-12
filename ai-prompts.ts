// Prompts e schemas compartilhados para geração de conteúdo pela IA.
// Tudo em português, com instruções para máxima fidelidade à banca.

import { z } from "zod";
import { resolveVestibularKey } from "./vestibulares";

export const BANCAS_GUIA: Record<string, string> = {
  ENEM_2027: `
Banca: INEP / ENEM.
Estilo: questões de múltipla escolha (5 alternativas A-E). Enunciado contextualizado, em geral começa com um texto-base (fragmento literário, gráfico, situação prática). Cobra interpretação e aplicação, raramente decoreba pura.
Alternativas: longas, com pegadinhas plausíveis (distratores que confundem quem leu rápido).
Áreas: Linguagens e Códigos, Ciências Humanas, Ciências da Natureza, Matemática, Redação dissertativa-argumentativa.
Tom: linguagem acessível e cotidiana, mas rigor conceitual no que está sendo testado.
`,
  UERJ_2027_QE1: `
Banca: UERJ (Universidade do Estado do Rio de Janeiro). Primeiro Exame de Qualificação.
Estilo: mistura de múltipla escolha (4 alternativas A-D) e questões discursivas curtas (2-3 questões). Texto-base obrigatório.
Cobra leitura literária (incluindo a obra do ano — atenção a "Ainda Estou Aqui", de Marcelo Rubens Paiva), interpretação fina, e conceitos clássicos do ensino médio.
Tom: mais formal e acadêmico que o ENEM. Enunciados objetivos.
`,
};

export function guiaDaBanca(vestibular: string): string {
  const key = resolveVestibularKey(vestibular) ?? "ENEM_2027";
  return BANCAS_GUIA[key] ?? BANCAS_GUIA["ENEM_2027"] ?? "";
}

// Schema do cronograma semanal
export const planoSemanalSchema = z.object({
  itens: z.array(
    z.object({
      diaIndice: z.number(),
      materia: z.string(),
      topico: z.string(),
      descricao: z.string(),
      duracaoMin: z.number(),
      vestibular: z.string(),
    }),
  ),
});

export const aulaSchema = z.object({
  aulaMarkdown: z.string().min(50),
  apostilaMarkdown: z.string().min(50),
});

// Sem regex/min/max: o Gemini recusa schemas com restrições demais ("too many states").
// A validação de letras e quantidade é feita depois, em normalizarQuestoes.
export const questoesSchema = z.object({
  questoes: z.array(
    z.object({
      topico: z.string(),
      enunciado: z.string(),
      alternativas: z.array(
        z.object({
          letra: z.string(),
          texto: z.string(),
          explicacao: z.string(),
        }),
      ),
      correta: z.string(),
      explicacao: z.string(),
      dificuldade: z.enum(["facil", "media", "dificil"]),
    }),
  ),
});

export function normalizarQuestoes(out: z.infer<typeof questoesSchema>, max: number, alternativasEsperadas: 4 | 5) {
  const letra = (l: string) => l.trim().replace(/[^A-Za-z]/g, "").charAt(0).toUpperCase();
  return out.questoes
    .map((q) => ({
      ...q,
      correta: letra(q.correta),
      alternativas: q.alternativas.slice(0, alternativasEsperadas).map((a) => ({ ...a, letra: letra(a.letra) })),
    }))
    .filter((q) => q.enunciado.trim().length > 0 && q.alternativas.length === alternativasEsperadas && q.alternativas.every((a, i) => a.letra === String.fromCharCode(65 + i)) && q.correta >= "A" && q.correta <= String.fromCharCode(64 + alternativasEsperadas) && q.alternativas.some((a) => a.letra === q.correta))
    .slice(0, max);
}

export const relatorioSchema = z.object({
  relatorioMarkdown: z.string().min(50),
});
