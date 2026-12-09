import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { traduzirErroAuth } from "@/lib/auth-errors";
import { toast } from "sonner";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Esqueci minha senha — Polaris Roadmap" },
      { name: "description", content: "Receba um link para criar uma nova senha." },
      { property: "og:title", content: "Esqueci minha senha — Polaris Roadmap" },
      { property: "og:description", content: "Receba um link para criar uma nova senha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) toast.error(traduzirErroAuth(error));
    else setEnviado(true);
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        {enviado ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-center">
            <MailCheck className="mx-auto h-10 w-10 text-forest" />
            <h1 className="mt-3 text-xl font-semibold">Verifique seu e-mail</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Se existir uma conta com <strong>{email.trim()}</strong>, você vai receber um link para criar uma nova
              senha em alguns minutos. Confira também a pasta de spam.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => setEnviado(false)}>Enviar novamente</Button>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight">Esqueci minha senha</h1>
            <p className="mt-2 text-muted-foreground">
              Informe o e-mail da sua conta e enviaremos um link para você criar uma nova senha.
            </p>
            <form onSubmit={handle} className="mt-8 space-y-4">
              <div>
                <Label htmlFor="fp-email">E-mail</Label>
                <Input id="fp-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Enviando..." : "Enviar link de redefinição"}
              </Button>
            </form>
          </>
        )}
        <p className="mt-6 text-center text-sm">
          <Link to="/auth" className="font-medium text-primary hover:underline">Voltar para o login</Link>
        </p>
      </div>
    </div>
  );
}
