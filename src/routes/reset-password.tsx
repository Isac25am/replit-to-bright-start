import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/auth/password-field";
import { traduzirErroAuth, senhaValida, MIN_PASSWORD_LENGTH } from "@/lib/auth-errors";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — Polaris Roadmap" },
      { name: "description", content: "Defina uma nova senha para sua conta." },
      { property: "og:title", content: "Nova senha — Polaris Roadmap" },
      { property: "og:description", content: "Defina uma nova senha para sua conta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"verificando" | "pronto" | "invalido">("verificando");
  const [senha, setSenha] = useState("");
  const [confirma, setConfirma] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (/error=/.test(window.location.hash + window.location.search)) {
      setStatus("invalido");
      return;
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setStatus("pronto");
    });
    supabase.auth.getSession().then(({ data }) => {
      setStatus((s) => (s === "pronto" ? s : data.session ? "pronto" : "invalido"));
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    if (!senhaValida(senha)) return void toast.error(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
    if (senha !== confirma) return void toast.error("As senhas não coincidem.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setBusy(false);
    if (error) return void toast.error(traduzirErroAuth(error));
    toast.success("Senha alterada com sucesso! Você já está conectado.");
    navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-bold tracking-tight">Criar nova senha</h1>
        {status === "verificando" && <p className="mt-4 text-muted-foreground">Verificando o link...</p>}
        {status === "invalido" && (
          <div className="mt-4 rounded-xl border border-border bg-surface p-6">
            <p className="text-sm">
              Este link de redefinição é inválido ou expirou. Solicite um novo para continuar.
            </p>
            <Link to="/forgot-password" className="mt-4 inline-block">
              <Button>Solicitar novo link</Button>
            </Link>
          </div>
        )}
        {status === "pronto" && (
          <form onSubmit={handle} className="mt-8 space-y-4">
            <PasswordField id="rp-pwd" label="Nova senha" value={senha} onChange={setSenha} showStrength autoComplete="new-password" />
            <PasswordField id="rp-pwd2" label="Confirme a nova senha" value={confirma} onChange={setConfirma} autoComplete="new-password" />
            {confirma && senha !== confirma && <p className="text-sm text-destructive">As senhas não coincidem.</p>}
            <Button type="submit" className="w-full" disabled={busy || !senhaValida(senha) || senha !== confirma}>
              {busy ? "Salvando..." : "Salvar nova senha"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
