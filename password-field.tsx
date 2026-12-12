import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { forcaSenha, MIN_PASSWORD_LENGTH } from "@/lib/auth-errors";

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  showStrength?: boolean;
  autoComplete?: string;
}

const CORES = ["bg-muted", "bg-destructive", "bg-chart-5", "bg-chart-4", "bg-chart-2"];

export function PasswordField({ id, label, value, onChange, showStrength = false, autoComplete = "current-password" }: Props) {
  const [visivel, setVisivel] = useState(false);
  const { nivel, rotulo } = forcaSenha(value);
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1">
        <Input
          id={id}
          type={visivel ? "text" : "password"}
          required
          autoComplete={autoComplete}
          minLength={showStrength ? MIN_PASSWORD_LENGTH : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          {visivel ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {showStrength && (
        <div className="mt-2" aria-live="polite">
          <div className="flex gap-1">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className={cn("h-1.5 flex-1 rounded-full", i <= nivel ? CORES[nivel] : "bg-muted")} />
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {rotulo ? `Estimativa de força: ${rotulo}. ` : ""}Mínimo de {MIN_PASSWORD_LENGTH} caracteres. A verificação final também pode recusar senhas já expostas em vazamentos.
          </p>
        </div>
      )}
    </div>
  );
}
