import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

// Fórmulas em LaTeX ($...$) viram fórmulas de verdade em vez de códigos e sinais soltos.
const MD = (props: { children: string }) => (
  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{props.children}</ReactMarkdown>
);
const MDInline = (props: { children: string }) => (
  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} components={{ p: ({ children }) => <span>{children}</span> }}>{props.children}</ReactMarkdown>
);
import { getOrGenerateLesson } from "@/lib/lesson.functions";
import { generateQuestionsForPlanItem, submitAttempt } from "@/lib/question.functions";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, XCircle, Clock, BookOpen, Repeat, Brain, Coffee, Sparkles, Lock } from "lucide-react";

// O react-markdown não renderiza HTML cru, então os <details><summary> que a IA gera para esconder
// respostas viriam como texto. Aqui eles viram um bloco recolhível de verdade (conteúdo ainda passa pelo markdown).
const DETAILS_RE = /<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;

function Markdown({ texto }: { texto: string }) {
  const partes: Array<{ resposta: false; conteudo: string } | { resposta: true; titulo: string; conteudo: string }> = [];
  let ultimo = 0;
  for (const m of texto.matchAll(DETAILS_RE)) {
    const inicio = m.index ?? 0;
    if (inicio > ultimo) partes.push({ resposta: false, conteudo: texto.slice(ultimo, inicio) });
    partes.push({ resposta: true, titulo: (m[1] ?? "Resposta").trim() || "Resposta", conteudo: (m[2] ?? "").trim() });
    ultimo = inicio + m[0].length;
  }
  if (ultimo < texto.length) partes.push({ resposta: false, conteudo: texto.slice(ultimo) });
  return (
    <>
      {partes.map((p, i) =>
        p.resposta ? (
          <details key={i} className="my-3 rounded-lg border border-border bg-muted/40 p-3">
            <summary className="cursor-pointer text-sm font-semibold">{p.titulo}</summary>
            <div className="mt-2"><MD>{p.conteudo}</MD></div>
          </details>
        ) : (
          <MD key={i}>{p.conteudo}</MD>
        ),
      )}
    </>
  );
}

// Guarda neste navegador que o aluno já praticou as questões deste bloco (libera a apostila).
function lerFlag(chave: string): boolean {
  try { return localStorage.getItem(chave) === "1"; } catch { return false; }
}
function gravarFlag(chave: string) {
  try { localStorage.setItem(chave, "1"); } catch { /* sem armazenamento: libera só nesta sessão */ }
}

function AvisoIA() {
  return (
    <div className="mb-4">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
        <Sparkles className="h-3 w-3" />
        Conteúdo gerado por IA no estilo da banca. Pode conter erros: confira com seu professor ou materiais oficiais.
      </span>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/estudar/$planItemId")({
  head: () => ({ meta: [{ title: "Estudar — Polaris Roadmap" }] }),
  component: Estudar,
});

function Estudar() {
  const { planItemId } = Route.useParams();
  const getLesson = useServerFn(getOrGenerateLesson);
  const getQuestions = useServerFn(generateQuestionsForPlanItem);
  const [activeTab, setActiveTab] = useState("aula");

  const { data, isLoading, error } = useQuery({
    queryKey: ["lesson", planItemId],
    queryFn: () => getLesson({ data: { planItemId } }),
    staleTime: Infinity,
  });

  const questionsQ = useQuery({
    queryKey: ["questions", planItemId],
      queryFn: () => getQuestions({ data: { planItemId, quantidade: 10 } }),
    enabled: activeTab === "questoes",
    staleTime: Infinity,
  });

  // Prática de recuperação: a apostila só abre depois que o aluno tenta as questões.
  // Se as questões não puderem ser geradas, a apostila é liberada para o aluno não ficar travado.
  const chavePratica = `pratica-feita:${planItemId}`;
  const [praticaFeita, setPraticaFeita] = useState(() => lerFlag(chavePratica));
  const [respondidas, setRespondidas] = useState<Set<string>>(new Set());
  const totalQuestoes = questionsQ.data?.questoes.length ?? 0;
  const apostilaBloqueada = !praticaFeita && !questionsQ.isError;

  useEffect(() => {
    setPraticaFeita(lerFlag(chavePratica));
    setRespondidas(new Set());
    setActiveTab("aula");
  }, [chavePratica]);

  function registrarResposta(id: string) {
    const novas = new Set(respondidas);
    novas.add(id);
    setRespondidas(novas);
    if (totalQuestoes > 0 && novas.size >= totalQuestoes) {
      gravarFlag(chavePratica);
      setPraticaFeita(true);
    }
  }

  if (isLoading) return <EstudarSkeleton />;

  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-destructive">{error instanceof Error ? error.message : "Erro ao carregar aula."}</p>
        <Link to="/dashboard"><Button variant="link">Voltar</Button></Link>
      </div>
    );
  }

  const { item, session } = data;

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Link to="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Voltar ao cronograma
      </Link>

      <div className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          {item.tipo === "revisao" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-warm-amber/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-warm-amber">
              <Repeat className="h-3 w-3" /> Revisão {item.passada}ª passada
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-forest/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-forest">
              <BookOpen className="h-3 w-3" /> Estudo inicial
            </span>
          )}
          <span className="text-xs font-semibold uppercase tracking-widest text-forest">{item.materia}</span>
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{item.topico}</h1>
        {item.descricao && <p className="mt-2 text-muted-foreground">{item.descricao}</p>}

        <div className="mt-4 grid gap-3 sm:grid-cols-3 rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-sm">
            <Clock className="h-4 w-4 text-deep-blue" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Tempo</p>
              <p className="font-semibold">{item.duracao_min} min</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Brain className="h-4 w-4 text-deep-blue" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Método</p>
              <p className="font-semibold">Active recall</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Coffee className="h-4 w-4 text-deep-blue" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Pausas</p>
              <p className="font-semibold">5 min a cada 25</p>
            </div>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-8">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="aula">Aula</TabsTrigger>
          <TabsTrigger value="apostila" disabled={apostilaBloqueada}>
            {apostilaBloqueada && <Lock className="mr-1 h-3 w-3" />}
            Apostila
          </TabsTrigger>
          <TabsTrigger value="questoes">
            Questões
            {questionsQ.data && (
              <span className="ml-1.5 rounded-full bg-deep-blue/15 px-1.5 py-0.5 text-[10px] font-bold text-deep-blue">10</span>
            )}
          </TabsTrigger>
        </TabsList>
        {apostilaBloqueada && (
          <p className="mt-2 text-xs text-muted-foreground">
            A apostila abre depois que você tentar as questões: lembrar antes de reler ajuda a fixar o conteúdo.
          </p>
        )}

        <TabsContent value="aula">
          <article className="prose-avanca rounded-2xl border border-border bg-surface p-8 mt-4">
            <AvisoIA />
            <Markdown texto={session.aula_markdown ?? ""} />
          </article>
          {!praticaFeita && (
            <div className="mt-4 rounded-2xl border border-border bg-soft-blue p-5 text-center">
              <p className="text-sm">Antes de abrir a apostila, teste o que você aprendeu.</p>
              <Button className="mt-3" onClick={() => setActiveTab("questoes")}>Praticar agora</Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="apostila">
          <article className="prose-avanca rounded-2xl border border-border bg-surface p-8 mt-4">
            <div className="mb-6 pb-4 border-b border-border">
              <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Apostila</p>
              <h2 className="text-2xl font-bold tracking-tight mt-0.5">{item.topico}</h2>
              <p className="text-sm text-muted-foreground mt-1">{item.materia} · {item.vestibular}</p>
            </div>
            <AvisoIA />
            <Markdown texto={session.apostila_markdown ?? ""} />
          </article>
        </TabsContent>

        <TabsContent value="questoes">
          <div className="rounded-2xl border border-border bg-surface p-6 mt-4">
            <div className="mb-5 pb-4 border-b border-border">
              <p className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Questões</p>
              <h3 className="font-bold mt-0.5">10 questões no estilo {item.vestibular}</h3>
              <p className="text-sm text-muted-foreground">{item.topico} · mistura tópicos relacionados de {item.materia}</p>
            </div>

            <AvisoIA />
            {questionsQ.isFetching ? (
              <QuestoesSkeleton />
            ) : questionsQ.error ? (
              <div className="text-center py-8">
                <p className="text-destructive text-sm mb-3">Erro ao gerar questões.</p>
                <Button size="sm" variant="outline" onClick={() => questionsQ.refetch()}>Tentar novamente</Button>
              </div>
            ) : questionsQ.data ? (
              <QuestionsList questoes={questionsQ.data.questoes} onRespondida={registrarResposta} />
            ) : null}
          </div>
        </TabsContent>
      </Tabs>
    </main>
  );
}

function EstudarSkeleton() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <Skeleton className="h-4 w-40" />
      <div className="mt-4 space-y-3">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <div className="grid gap-3 sm:grid-cols-3 rounded-2xl border p-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
        </div>
      </div>
      <div className="mt-8">
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="mt-4 h-96 w-full rounded-2xl" />
      </div>
    </main>
  );
}

function QuestoesSkeleton() {
  return (
    <div className="space-y-6">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="border-l-4 border-border pl-4 space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <div className="mt-3 space-y-2">
            {[0, 1, 2, 3, 4].map((j) => <Skeleton key={j} className="h-10 w-full rounded-lg" />)}
          </div>
        </div>
      ))}
    </div>
  );
}

type Q = {
  id: string;
  enunciado: string;
  alternativas: Array<{ letra: string; texto: string }> | unknown;
  correta: string;
  explicacao: string | null;
  topico?: string;
};

function QuestionsList({ questoes, onRespondida }: { questoes: Q[]; onRespondida: (id: string) => void }) {
  return (
    <ol className="space-y-8">
      {questoes.map((q, i) => (
        <QuestionItem key={q.id} q={q} index={i + 1} onRespondida={onRespondida} />
      ))}
    </ol>
  );
}

function QuestionItem({ q, index, onRespondida }: { q: Q; index: number; onRespondida: (id: string) => void }) {
  const submit = useServerFn(submitAttempt);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ acertou: boolean; correta: string; explicacao: string | null } | null>(null);
  const mut = useMutation({
    mutationFn: async (letra: string) => submit({ data: { questionId: q.id, escolhida: letra } }),
    onSuccess: (r) => {
      setResultado(r);
      onRespondida(q.id);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro."),
  });

  const alts = Array.isArray(q.alternativas)
    ? (q.alternativas as Array<{ letra: string; texto: string; explicacao?: string }>)
    : [];

  return (
    <li className="border-l-4 border-deep-blue/30 pl-4">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Questão {index}</p>
      <div className="mt-1 text-foreground leading-relaxed"><MD>{q.enunciado}</MD></div>
      <div className="mt-4 space-y-2">
        {alts.map((a) => {
          const isPicked = escolhida === a.letra;
          const isCorreta = resultado && a.letra === resultado.correta;
          const isWrong = resultado && isPicked && !resultado.acertou;
          return (
            <button
              key={a.letra}
              disabled={!!resultado || mut.isPending}
              onClick={() => { setEscolhida(a.letra); mut.mutate(a.letra); }}
              className={`w-full text-left flex gap-3 rounded-lg border p-3 ${
                isCorreta ? "border-forest bg-mint"
                : isWrong ? "border-destructive bg-destructive/10"
                : isPicked ? "border-deep-blue bg-soft-blue"
                : "border-border hover:border-deep-blue/40"
              }`}
            >
              <span className="font-bold shrink-0">{a.letra}.</span>
              <span className="flex-1">
                <span className="block"><MDInline>{a.texto}</MDInline></span>
                {resultado && a.explicacao && (
                  <span className="mt-1 block text-sm text-muted-foreground">
                    <strong>{isCorreta ? "Por que está certa: " : "Por que está errada: "}</strong>
                    {a.explicacao}
                  </span>
                )}
              </span>
              {isCorreta && <CheckCircle2 className="h-5 w-5 text-forest shrink-0" />}
              {isWrong && <XCircle className="h-5 w-5 text-destructive shrink-0" />}
            </button>
          );
        })}
      </div>
      {resultado && (
        <div className="mt-4 rounded-lg bg-muted p-4">
          <p className="font-semibold text-sm">
            {resultado.acertou ? "✓ Acertou!" : `✗ A correta é ${resultado.correta}.`}
          </p>
          {q.topico && <p className="mt-1 text-xs text-muted-foreground">Tópico: {q.topico}</p>}
          {q.explicacao && <p className="mt-2 text-sm text-muted-foreground whitespace-pre-line">{q.explicacao}</p>}
        </div>
      )}
    </li>
  );
}
