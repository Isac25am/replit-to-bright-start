import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PasswordField } from "@/components/auth/password-field";
import { traduzirErroAuth, senhaValida, redirectSeguro, MIN_PASSWORD_LENGTH } from "@/lib/auth-errors";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = redirectSeguro(s["redirect"]);
    return r ? { redirect: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Entrar — Polaris Roadmap" },
      { name: "description", content: "Entre ou crie sua conta gratuita no Polaris Roadmap." },
      { property: "og:title", content: "Entrar — Polaris Roadmap" },
      { property: "og:description", content: "Entre ou crie sua conta gratuita no Polaris Roadmap." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function confirmRedirect() {
  return `${window.location.origin}/auth`;
}

async function reenviarConfirmacao(email: string) {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: confirmRedirect() },
  });
  if (error) toast.error(traduzirErroAuth(error));
  else toast.success("Enviamos um novo e-mail de confirmação. Confira sua caixa de entrada e o spam.");
}

function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();

  useEffect(() => {
    if (!loading && user) navigate({ to: redirect ?? "/dashboard", replace: true });
  }, [user, loading, navigate, redirect]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-full bg-gradient-to-br from-deep-blue to-forest" />
            <span className="text-lg font-bold tracking-tight">Polaris Roadmap</span>
          </Link>
        </div>
      </header>
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <h1 className="text-3xl font-bold tracking-tight">Bem-vindo de volta</h1>
          <p className="mt-2 text-muted-foreground">Acesse sua conta ou crie uma gratuita.</p>
          {redirect && (
            <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
              Entre para continuar de onde você parou.
            </p>
          )}

          <Tabs defaultValue="signin" className="mt-8">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Entrar</TabsTrigger>
              <TabsTrigger value="signup">Criar conta</TabsTrigger>
            </TabsList>
            <TabsContent value="signin"><SignInForm /></TabsContent>
            <TabsContent value="signup"><SignUpForm /></TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}

function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [naoConfirmado, setNaoConfirmado] = useState(false);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNaoConfirmado(false);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      if (error.code === "email_not_confirmed" || /not confirmed/i.test(error.message)) setNaoConfirmado(true);
      toast.error(traduzirErroAuth(error));
    } else toast.success("Tudo certo! Entrando...");
  }

  return (
    <form onSubmit={handle} className="mt-6 space-y-4">
      <div>
        <Label htmlFor="si-email">E-mail</Label>
        <Input id="si-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <PasswordField id="si-pwd" label="Senha" value={password} onChange={setPassword} />
      <div className="flex justify-end">
        <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
          Esqueci minha senha
        </Link>
      </div>
      {naoConfirmado && (
        <div className="rounded-md border border-border bg-muted p-3 text-sm">
          <p>Você precisa confirmar seu e-mail antes de entrar.</p>
          <Button type="button" variant="link" className="h-auto p-0" onClick={() => reenviarConfirmacao(email.trim())}>
            Reenviar e-mail de confirmação
          </Button>
        </div>
      )}
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Entrando..." : "Entrar"}</Button>
    </form>
  );
}

function SignUpForm() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [enviadoPara, setEnviadoPara] = useState<string | null>(null);

  async function handle(e: React.FormEvent) {
    e.preventDefault();
    if (!senhaValida(password)) {
      toast.error(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    setBusy(true);
    const addr = email.trim();
    const { data, error } = await supabase.auth.signUp({
      email: addr,
      password,
      options: { emailRedirectTo: confirmRedirect(), data: { nome: nome.trim() } },
    });
    setBusy(false);
    if (error) return void toast.error(traduzirErroAuth(error));
    if (data.user && data.user.identities?.length === 0) {
      return void toast.error("Este e-mail já está cadastrado. Tente entrar ou redefinir a senha.");
    }
    if (!data.session) setEnviadoPara(addr);
  }

  if (enviadoPara) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-surface p-6 text-center">
        <MailCheck className="mx-auto h-10 w-10 text-forest" />
        <h2 className="mt-3 text-lg font-semibold">Confirme seu e-mail</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Enviamos um link de confirmação para <strong>{enviadoPara}</strong>. Clique nele para ativar sua conta.
          Não chegou? Confira a pasta de spam.
        </p>
        <Button variant="outline" className="mt-4" onClick={() => reenviarConfirmacao(enviadoPara)}>
          Reenviar e-mail de confirmação
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handle} className="mt-6 space-y-4">
      <div>
        <Label htmlFor="su-nome">Como você quer ser chamado</Label>
        <Input id="su-nome" required maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="su-email">E-mail</Label>
        <Input id="su-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <PasswordField id="su-pwd" label="Senha" value={password} onChange={setPassword} showStrength autoComplete="new-password" />
      <Button type="submit" className="w-full" disabled={busy || !senhaValida(password)}>
        {busy ? "Criando..." : "Criar conta gratuita"}
      </Button>
    </form>
  );
}
