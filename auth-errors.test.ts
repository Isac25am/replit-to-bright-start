import { describe, expect, it } from "vitest";
import { forcaSenha, redirectSeguro, senhaValida, traduzirErroAuth } from "@/lib/auth-errors";

describe("auth rules", () => {
  it("rejects passwords under 8 characters", () => {
    expect(senhaValida("1234567")).toBe(false);
    expect(senhaValida("12345678")).toBe(true);
    expect(forcaSenha("abc").rotulo).toBe("Muito curta");
  });
  it("translates the main errors to Portuguese", () => {
    expect(traduzirErroAuth({ code: "invalid_credentials" })).toBe("E-mail ou senha incorretos.");
    expect(traduzirErroAuth({ code: "user_already_exists" })).toMatch(/já está cadastrado/);
    expect(traduzirErroAuth({ code: "email_not_confirmed" })).toMatch(/não foi confirmado/);
    expect(traduzirErroAuth({ status: 429, message: "x" })).toMatch(/Muitas tentativas/);
  });
  it("only returns to same-site pages after sign-in", () => {
    expect(redirectSeguro("/estudar/1")).toBe("/estudar/1");
    expect(redirectSeguro("//evil.com")).toBeUndefined();
    expect(redirectSeguro("https://evil.com")).toBeUndefined();
  });
});
