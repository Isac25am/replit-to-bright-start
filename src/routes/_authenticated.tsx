import { createFileRoute, Outlet, redirect, useNavigate, Link, useLocation } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
  },
  component: AuthLayout,
});

function AuthLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const isOnboarding = location.pathname.startsWith("/onboarding");

  async function sair() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      {!isOnboarding && (
        <header className="border-b border-border-subtle bg-surface">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link to="/dashboard" className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full bg-gradient-to-br from-deep-blue to-forest" />
              <span className="text-lg font-bold tracking-tight">Polaris Roadmap</span>
            </Link>
            <nav className="flex items-center gap-4">
              <Link to="/dashboard" className="text-sm font-medium text-muted-foreground hover:text-foreground" activeProps={{ className: "text-sm font-medium text-foreground" }}>
                Cronograma
              </Link>
              <Link to="/progresso" className="text-sm font-medium text-muted-foreground hover:text-foreground" activeProps={{ className: "text-sm font-medium text-foreground" }}>
                Progresso
              </Link>
              <Link to="/conta" className="text-sm font-medium text-muted-foreground hover:text-foreground" activeProps={{ className: "text-sm font-medium text-foreground" }}>
                Minha conta
              </Link>
              <Button variant="ghost" size="sm" onClick={sair}>Sair</Button>
            </nav>
          </div>
        </header>
      )}
      <Outlet />
    </div>
  );
}
