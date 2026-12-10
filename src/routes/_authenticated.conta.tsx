import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/auth/password-field";
import { traduzirErroAuth, senhaValida, MIN_PASSWORD_LENGTH } from "@/lib/auth-errors";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/conta")({
  head: () => ({
    meta: [
      { title: "Minha conta — Polaris Roadmap" },
      { name: "description", content: "Gerencie sua conta e altere sua senha." },
      { property: "og:title", content: "Minha conta — Polaris Roadmap" },
      { property: "og:description", content: "Gerencie sua conta e altere sua senha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Conta,
});

function Conta() {
  const { user } = useAuth();
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirma, setConfirma] = useState("");
  const [busy, setBusy] = useState(false);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    if (!senhaValida(nova)) return void toast.error(`A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
    if (nova !== confirma) return void toast.error("As senhas não coincidem.");
    setBusy(true);
    // Confere a senha atual de verdade, sem depender de uma configuração do projeto
    // (sem ela, o campo "senha atual" seria apenas decorativo).
    const email = user?.email;
    if (!email) {
      setBusy(false);
      return void toast.error("Não consegui identificar sua conta. Saia e entre novamente.");
    }
    const { error: reauthError } = await supabase.auth.signInWithPassword({ email, password: atual });
    if (reauthError) {
      setBusy(false);
      const incorreta = reauthError.code === "invalid_credentials" || /invalid login/i.test(reauthError.message);
      return void toast.error(incorreta ? "Senha atual incorreta." : traduzirErroAuth(reauthError));
    }
    const { error } = await supabase.auth.updateUser({ password: nova, current_password: atual });
    setBusy(false);
    if (error) return void toast.error(traduzirErroAuth(error));
    toast.success("Senha alterada com sucesso!");
    setAtual(""); setNova(""); setConfirma("");
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight">Minha conta</h1>
      <p className="mt-2 text-muted-foreground">Conectado como <strong>{user?.email}</strong></p>

      <section className="mt-10 rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Alterar senha</h2>
        <form onSubmit={handle} className="mt-4 space-y-4">
          <PasswordField id="ct-atual" label="Senha atual" value={atual} onChange={setAtual} />
          <PasswordField id="ct-nova" label="Nova senha" value={nova} onChange={setNova} showStrength autoComplete="new-password" />
          <PasswordField id="ct-conf" label="Confirme a nova senha" value={confirma} onChange={setConfirma} autoComplete="new-password" />
          {confirma && nova !== confirma && <p className="text-sm text-destructive">As senhas não coincidem.</p>}
          <Button type="submit" disabled={busy || !atual || !senhaValida(nova) || nova !== confirma}>
            {busy ? "Salvando..." : "Salvar nova senha"}
          </Button>
        </form>
      </section>
    </div>
  );
}
