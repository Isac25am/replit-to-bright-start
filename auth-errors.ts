// Translates Cloud Auth errors into clear Portuguese messages.
export const MIN_PASSWORD_LENGTH = 8;

type AuthLikeError = { message?: string | undefined; code?: string | undefined; status?: number | undefined } | null | undefined;

export function traduzirErroAuth(error: AuthLikeError): string {
  if (!error) return "Algo deu errado. Tente novamente.";
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();

  if (code === "invalid_credentials" || msg.includes("invalid login credentials"))
    return "E-mail ou senha incorretos.";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed"))
    return "Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada.";
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered"))
    return "Este e-mail já está cadastrado. Tente entrar ou redefinir a senha.";
  if (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    error.status === 429 ||
    msg.includes("rate limit") ||
    msg.includes("for security purposes")
  )
    return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
  if (code === "weak_password" || msg.includes("weak") || msg.includes("pwned") || msg.includes("leaked") || msg.includes("exposed") || msg.includes("compromised"))
    return "Essa senha é fraca ou já apareceu em vazamentos de dados. Escolha outra.";
  if (code === "same_password" || msg.includes("different from the old"))
    return "A nova senha precisa ser diferente da atual.";
  if (msg.includes("current password") || code === "reauthentication_needed")
    return "Senha atual incorreta ou não informada.";
  if (msg.includes("password should be at least"))
    return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (code === "otp_expired" || msg.includes("expired"))
    return "O link expirou ou já foi usado. Solicite um novo.";
  if (code === "validation_failed" || msg.includes("invalid email") || msg.includes("unable to validate email"))
    return "Informe um e-mail válido.";
  if (msg.includes("failed to fetch") || msg.includes("network"))
    return "Sem conexão com o servidor. Verifique sua internet.";
  return "Algo deu errado. Tente novamente.";
}

export function forcaSenha(senha: string): { nivel: 0 | 1 | 2 | 3 | 4; rotulo: string } {
  if (!senha) return { nivel: 0, rotulo: "" };
  if (senha.length < MIN_PASSWORD_LENGTH) return { nivel: 1, rotulo: "Muito curta" };
  let pontos = 0;
  if (/[a-z]/.test(senha) && /[A-Z]/.test(senha)) pontos++;
  if (/\d/.test(senha)) pontos++;
  if (/[^A-Za-z0-9]/.test(senha)) pontos++;
  if (senha.length >= 12) pontos++;
  if (pontos <= 1) return { nivel: 2, rotulo: "Fraca" };
  if (pontos <= 2) return { nivel: 3, rotulo: "Boa" };
  return { nivel: 4, rotulo: "Forte" };
}

export function senhaValida(senha: string): boolean {
  return senha.length >= MIN_PASSWORD_LENGTH;
}

export function redirectSeguro(r: unknown): string | undefined {
  return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") && !r.startsWith("/auth") ? r : undefined;
}
