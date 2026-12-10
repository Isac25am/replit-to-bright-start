import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { getOverview, generateWeaknessReport } from "@/lib/question.functions";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Sparkles, Target, CheckCircle2, BookOpen } from "lucide-react";

export const Route = createFileRoute("/_authenticated/progresso")({
  head: () => ({ meta: [{ title: "Progresso — Polaris Roadmap" }] }),
  component: Progresso,
});

function pct(acertos: number, total: number) {
  return total ? Math.round((acertos / total) * 100) : 0;
}

function Progresso() {
  const fetchOverview = useServerFn(getOverview);
  const gerarRelatorio = useServerFn(generateWeaknessReport);
  const [relatorios, setRelatorios] = useState<Record<string, string>>({});

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["overview"],
    queryFn: () => fetchOverview(),
    staleTime: 30_000,
  });

  const relatorio = useMutation({
    mutationFn: (t: { chave: string; materia: string; topico: string }) =>
      gerarRelatorio({ data: { materia: t.materia, topico: t.topico } }),
    onSuccess: (r, t) => setRelatorios((s) => ({ ...s, [t.chave]: r.relatorio_markdown })),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui gerar o relatório agora."),
  });

  if (isLoading) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-10">
        <Skeleton className="h-8 w-48" />
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="mt-8 h-64 rounded-xl" />
      </main>
    );
  }

  if (isError || !data) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-10 text-center">
        <p className="text-muted-foreground">Não consegui carregar seu progresso agora.</p>
        <Button className="mt-4" variant="outline" onClick={() => refetch()}>Tentar de novo</Button>
      </main>
    );
  }

  if (data.total === 0) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Seu progresso</h1>
        <div className="mt-8 rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <Target className="mx-auto h-10 w-10 text-forest" />
          <h2 className="mt-4 text-xl font-bold">Ainda não há dados para mostrar</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            Responda as questões dos blocos de estudo. Conforme você acerta e erra, este painel mostra onde reforçar.
          </p>
          <Link to="/dashboard"><Button className="mt-6">Ir para o cronograma</Button></Link>
        </div>
      </main>
    );
  }

  const materias = Object.entries(data.porMateria).sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Seu progresso</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Baseado nas suas últimas {data.total} questões respondidas.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat icon={<CheckCircle2 className="h-4 w-4 text-forest" />} rotulo="Taxa de acerto" valor={`${data.taxa}%`} detalhe={`${data.acertos} de ${data.total} questões`} />
        <Stat icon={<BookOpen className="h-4 w-4 text-deep-blue" />} rotulo="Blocos concluídos" valor={`${data.planFeitos}/${data.planTotal}`} detalhe="do cronograma" />
        <Stat icon={<Target className="h-4 w-4 text-warm-amber" />} rotulo="Pontos fracos" valor={String(data.fracos.length)} detalhe="tópicos para reforçar" />
      </div>

      <section className="mt-8 rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-lg font-bold">Desempenho por matéria</h2>
        <ul className="mt-4 space-y-4">
          {materias.map(([nome, v]) => (
            <li key={nome}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium">{nome}</span>
                <span className="text-muted-foreground">{v.acertos}/{v.total} · {pct(v.acertos, v.total)}%</span>
              </div>
              <Progress value={pct(v.acertos, v.total)} className="mt-1.5" />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold">Onde reforçar</h2>
        <p className="text-sm text-muted-foreground">
          Tópicos com pelo menos 2 questões respondidas e menor taxa de acerto.
        </p>
        {data.fracos.length === 0 ? (
          <p className="mt-4 rounded-xl border border-border bg-surface p-5 text-sm text-muted-foreground">
            Nenhum ponto fraco claro ainda. Continue respondendo questões para o painel identificar padrões.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.fracos.map((t) => {
              const texto = relatorios[t.chave];
              const gerando = relatorio.isPending && relatorio.variables?.chave === t.chave;
              return (
                <li key={t.chave} className="rounded-xl border border-border bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">{t.materia}</p>
                      <p className="font-semibold">{t.topico}</p>
                      <p className="text-sm text-muted-foreground">{t.acertos} acertos em {t.total} · {Math.round(t.taxa * 100)}%</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={gerando}
                      onClick={() => relatorio.mutate({ chave: t.chave, materia: t.materia, topico: t.topico })}
                    >
                      <Sparkles className="mr-2 h-4 w-4" />
                      {gerando ? "Gerando..." : texto ? "Gerar de novo" : "Gerar relatório"}
                    </Button>
                  </div>
                  {texto && (
                    <div className="mt-4 border-t border-border pt-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                        <Sparkles className="h-3 w-3" /> Relatório gerado por IA. Pode conter erros: confira com seu professor.
                      </span>
                      <article className="prose-avanca mt-3">
                        <ReactMarkdown>{texto}</ReactMarkdown>
                      </article>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

function Stat({ icon, rotulo, valor, detalhe }: { icon: React.ReactNode; rotulo: string; valor: string; detalhe: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        {icon} {rotulo}
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight">{valor}</p>
      <p className="text-xs text-muted-foreground">{detalhe}</p>
    </div>
  );
}
