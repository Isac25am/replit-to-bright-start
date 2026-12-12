import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getProfile, updateProfile } from "@/lib/profile.functions";
import { VESTIBULARES, resolveVestibularKey } from "@/lib/vestibulares";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

const OPCOES_HORAS = Array.from({ length: 16 }, (_, i) => (i + 2) / 2);

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Configurar perfil — Polaris Roadmap" }] }),
  component: Onboarding,
});

function Onboarding() {
  const fetchProfile = useServerFn(getProfile);
  const saveProfile = useServerFn(updateProfile);
  const navigate = useNavigate();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile"], queryFn: () => fetchProfile(),
  });

  const [nome, setNome] = useState("");
  const [vestibulares, setVestibulares] = useState<string[]>(["ENEM_2027"]);
  const [horas, setHoras] = useState(2);
  const [dias, setDias] = useState(5);
  const [auto, setAuto] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setNome(profile.nome ?? "");
      setVestibulares(
        ((profile.vestibulares as string[] | null) ?? ["ENEM_2027"]).map((k) => resolveVestibularKey(k) ?? k),
      );
      setHoras(Number(profile.horas_dia ?? 2));
      setDias(profile.dias_semana ?? 5);
      setAuto((profile.autoavaliacao as Record<string, number>) ?? {});
      if (profile.onboarding_concluido) navigate({ to: "/dashboard" });
    }
  }, [profile, navigate]);

  function toggleVest(k: string) {
    setVestibulares((v) => v.includes(k) ? v.filter((x) => x !== k) : [...v, k]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (vestibulares.length === 0) { toast.error("Escolha pelo menos um vestibular."); return; }
    setBusy(true);
    try {
      await saveProfile({ data: {
        nome, vestibulares, horas_dia: horas, dias_semana: dias,
        autoavaliacao: auto, onboarding_concluido: true,
      }});
      toast.success("Perfil salvo!");
      navigate({ to: "/dashboard" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally { setBusy(false); }
  }

  if (isLoading) return <div className="p-12 text-muted-foreground">Carregando...</div>;

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <p className="text-xs font-semibold uppercase tracking-widest text-forest">Vamos começar</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Me conta sobre você</h1>
      <p className="mt-2 text-muted-foreground">
        Essas informações ajudam a IA a montar o cronograma ideal para os seus dias.
      </p>

      <form onSubmit={handleSubmit} className="mt-10 space-y-8">
        <section>
          <Label htmlFor="nome">Seu nome</Label>
          <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
        </section>

        <section>
          <Label>Quais vestibulares você vai prestar?</Label>
          <div className="mt-3 grid gap-3">
            {Object.values(VESTIBULARES).map((v) => (
              <label key={v.key} className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 cursor-pointer hover:border-primary/50 transition">
                <Checkbox checked={vestibulares.includes(v.key)} onCheckedChange={() => toggleVest(v.key)} />
                <div>
                  <p className="font-semibold">{v.nome}</p>
                  <p className="text-sm text-muted-foreground">{v.descricaoCurta}</p>
                </div>
              </label>
            ))}
          </div>
        </section>

        <section>
          <Label>Quantas horas por dia você consegue estudar?</Label>
          <p className="text-xs text-muted-foreground mt-1">Escolha uma opção. Você poderá ajustar depois.</p>
          <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8" role="group" aria-label="Horas de estudo por dia">
            {OPCOES_HORAS.map((opcao) => (
              <Button key={opcao} type="button" size="sm" variant={horas === opcao ? "default" : "outline"} aria-pressed={horas === opcao} onClick={() => setHoras(opcao)}>
                {opcao % 1 === 0 ? `${opcao}h` : `${Math.floor(opcao)}h30`}
              </Button>
            ))}
          </div>
        </section>

        <section>
          <Label>Quantos dias por semana você consegue estudar?</Label>
          <div className="mt-3 grid grid-cols-7 gap-2" role="group" aria-label="Dias de estudo por semana">
            {Array.from({ length: 7 }, (_, i) => i + 1).map((opcao) => (
              <Button key={opcao} type="button" size="sm" variant={dias === opcao ? "default" : "outline"} aria-pressed={dias === opcao} onClick={() => setDias(opcao)}>
                {opcao}
              </Button>
            ))}
          </div>
        </section>


        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? "Salvando..." : "Concluir e ver meu cronograma"}
        </Button>
      </form>
    </div>
  );
}
