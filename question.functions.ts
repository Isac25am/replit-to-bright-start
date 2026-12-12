import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { Output } from "ai";
import { z } from "zod";
import { gerarComFallback } from "./ai-gateway.server";
import { guiaDaBanca, normalizarQuestoes, questoesSchema, relatorioSchema } from "./ai-prompts";

export const generateQuestionsForPlanItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ planItemId: z.string().uuid(), quantidade: z.number().int().min(1).max(10).default(10) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: item, error: itErr } = await supabase
      .from("study_blocks").select("*").eq("id", data.planItemId).eq("user_id", userId).single();
    if (itErr || !item) throw new Error("Tópico não encontrado.");

    // Reuse if already generated for this plan item
    const { data: existing } = await supabase
      .from("generated_questions").select("*").eq("plan_item_id", item.id).eq("user_id", userId);
    const questoesExistentes = existing ?? [];
    if (questoesExistentes.length >= data.quantidade) {
      return { questoes: questoesExistentes.slice(0, data.quantidade) };
    }

    // Prática intercalada: mistura o tópico do bloco com tópicos relacionados (mesma matéria) do próprio plano do aluno.
    const { data: outros } = await supabase
      .from("study_blocks")
      .select("topico")
      .eq("user_id", userId)
      .eq("materia", item.materia)
      .neq("topico", item.topico)
      .order("concluido", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30);
    const relacionados = Array.from(new Set((outros ?? []).map((b) => b.topico))).slice(0, 3);
    const permitidos = new Set([item.topico, ...relacionados]);

    const instrucaoTopicos = relacionados.length
      ? `Tópico principal: ${item.topico}
Tópicos relacionados (mesma matéria): ${relacionados.join("; ")}
Cerca de 60% das questões devem ser do tópico principal e as demais dos relacionados, em ORDEM MISTURADA (nunca agrupe por tópico). Em "topico" de cada questão escreva exatamente um dos nomes acima.`
      : `Todas as questões são do tópico "${item.topico}". Em "topico" escreva exatamente esse nome.`;

    const totalNecessario = data.quantidade - questoesExistentes.length;
    const alternativaCount = item.vestibular.startsWith("UERJ") ? 4 : 5;
    const letrasAlternativas = alternativaCount === 4 ? "A-D" : "A-E";
    const prompt = `Você é um elaborador de questões inspirado no formato da banca informada. Não afirme que estas questões são oficiais.

CONTEXTO:
- Vestibular: ${item.vestibular}
- Matéria: ${item.materia}
- ${instrucaoTopicos}

GUIA DA BANCA:
${guiaDaBanca(item.vestibular)}

TAREFA:
Gere exatamente ${totalNecessario} questões inéditas, no formato e dificuldade da banca.
- ENEM: exatamente 5 alternativas (A-E), contextualizadas com texto-base curto antes do enunciado.
- UERJ: exatamente 4 alternativas (A-D), múltipla escolha de qualificação, com texto-base e enunciado objetivo. Não crie questões discursivas neste conjunto.
Cada questão precisa de: enunciado completo, alternativas, letra correta, explicação geral didática e dificuldade (facil|media|dificil).
Em CADA alternativa inclua "explicacao": se for a correta, diga por que está certa; se for errada, diga por que está errada e qual raciocínio equivocado leva a ela (o erro típico de quem a escolhe). Seja específico, em 1-2 frases.
Fórmulas matemáticas: escreva em LaTeX entre $...$ (ex.: $\\frac{a}{b}$). Nunca use HTML nem blocos de código.`;
    const { experimental_output } = await gerarComFallback({
      experimental_output: Output.object({ schema: questoesSchema }),
      prompt,
    });

    const questoes = normalizarQuestoes(experimental_output as z.infer<typeof questoesSchema>, totalNecessario, alternativaCount);
    if (questoes.length !== totalNecessario) throw new Error(`A IA não retornou ${totalNecessario} questões válidas com ${letrasAlternativas} alternativas. Tente novamente.`);

    const rows = questoes.map((q) => ({
      user_id: userId,
      plan_item_id: item.id,
      vestibular: item.vestibular,
      materia: item.materia,
      topico: permitidos.has(q.topico) ? q.topico : item.topico,
      enunciado: q.enunciado,
      alternativas: q.alternativas,
      correta: q.correta,
      explicacao: q.explicacao,
      dificuldade: q.dificuldade,
    }));

    const { data: inserted, error: insErr } = await supabase
      .from("generated_questions").insert(rows).select();
    if (insErr) throw new Error(insErr.message);
    return { questoes: [...questoesExistentes, ...(inserted ?? [])].slice(0, data.quantidade) };
  });

export const submitAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ questionId: z.string().uuid(), escolhida: z.string().regex(/^[A-E]$/) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: q, error } = await supabase
      .from("generated_questions").select("*").eq("id", data.questionId).eq("user_id", userId).single();
    if (error || !q) throw new Error("Questão não encontrada.");

    const acertou = q.correta === data.escolhida;

    const { error: aErr } = await supabase.from("question_attempts").insert({
      user_id: userId,
      question_id: q.id,
      vestibular: q.vestibular,
      materia: q.materia,
      topico: q.topico,
      escolhida: data.escolhida,
      acertou,
    });
    if (aErr) throw new Error(aErr.message);

    return { acertou, correta: q.correta, explicacao: q.explicacao };
  });

export const getOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: attempts } = await supabase
      .from("question_attempts")
      .select("materia, topico, acertou, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(500);

    const lista = attempts ?? [];
    const total = lista.length;
    const acertos = lista.filter((a) => a.acertou).length;
    const taxa = total ? Math.round((acertos / total) * 100) : 0;

    const porMateria: Record<string, { total: number; acertos: number }> = {};
    const porTopico: Record<string, { materia: string; topico: string; total: number; acertos: number }> = {};
    for (const a of lista) {
      const pm = (porMateria[a.materia] ??= { total: 0, acertos: 0 });
      pm.total++;
      if (a.acertou) pm.acertos++;
      const k = `${a.materia} — ${a.topico}`;
      porTopico[k] ??= { materia: a.materia, topico: a.topico, total: 0, acertos: 0 };
      porTopico[k].total++;
      if (a.acertou) porTopico[k].acertos++;
    }

    const fracos = Object.entries(porTopico)
      .map(([k, v]) => ({ chave: k, ...v, taxa: v.total ? v.acertos / v.total : 0 }))
      .filter((t) => t.total >= 2)
      .sort((a, b) => a.taxa - b.taxa)
      .slice(0, 5);

    const { data: planos } = await supabase
      .from("study_blocks").select("concluido").eq("user_id", userId);
    const planTotal = planos?.length ?? 0;
    const planFeitos = planos?.filter((p) => p.concluido).length ?? 0;

    return { total, acertos, taxa, porMateria, fracos, planTotal, planFeitos };
  });

export const generateWeaknessReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ materia: z.string().min(1), topico: z.string().min(1) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: attempts } = await supabase
      .from("question_attempts")
      .select("acertou, escolhida, created_at, question_id")
      .eq("user_id", userId)
      .eq("materia", data.materia)
      .eq("topico", data.topico)
      .order("created_at", { ascending: false })
      .limit(30);

    const lista = attempts ?? [];
    const total = lista.length;
    const erros = lista.filter((a) => !a.acertou).length;

    // Usa os erros reais (enunciado, alternativa marcada e correta) para o relatório ser específico.
    const errosRecentes = lista.filter((a) => !a.acertou).slice(0, 6);
    let errosTexto = "—";
    if (errosRecentes.length > 0) {
      const { data: qs } = await supabase
        .from("generated_questions")
        .select("id, enunciado, correta")
        .in("id", errosRecentes.map((a) => a.question_id));
      const marcada = new Map(errosRecentes.map((a) => [a.question_id, a.escolhida]));
      errosTexto = (qs ?? [])
        .map((x, i) => `${i + 1}. ${x.enunciado.slice(0, 300)} | marcou ${marcada.get(x.id) ?? "?"}, correta ${x.correta}`)
        .join("\n") || "—";
    }

    const prompt = `Você é um tutor analisando o desempenho de um aluno.

DADOS:
- Matéria: ${data.materia}
- Tópico: ${data.topico}
- Tentativas recentes: ${total}, sendo ${erros} erros.
- Erros recentes (enunciado resumido | alternativa marcada e correta):
${errosTexto}

TAREFA:
Escreva um RELATÓRIO DE PONTOS FRACOS em markdown (~300-500 palavras) com:
## Diagnóstico
(o que o aluno está confundindo, apoiado nos erros recentes acima)
## Conceitos-chave para revisar
(lista com 3-6 itens objetivos)
## Plano de recuperação (próximos 7 dias)
(plano concreto, dia-a-dia)
## Sinais de melhora
(como o aluno saberá que está evoluindo)
Use tom acolhedor mas honesto.`;
    const { experimental_output } = await gerarComFallback({
      experimental_output: Output.object({ schema: relatorioSchema }),
      prompt,
    });

    const out = experimental_output as z.infer<typeof relatorioSchema>;

    const { data: saved, error } = await supabase
      .from("weakness_reports")
      .insert({
        user_id: userId,
        materia: data.materia,
        topico: data.topico,
        relatorio_markdown: out.relatorioMarkdown,
      })
      .select().single();
    if (error) throw new Error(error.message);

    return saved;
  });
