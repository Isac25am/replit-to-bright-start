// Helper server-only para chamadas de IA. NUNCA importar de código de cliente.
// Usa a chave própria do Google AI Studio (GEMINI_API_KEY) pelo endpoint compatível com OpenAI.
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText } from "ai";

export const PRIMARY_MODEL = "gemini-4-hydrogen";
export const FALLBACK_MODEL = "gemini-3.8-flash";

function getGemini() {
  const key = process.env["GEMINI_API_KEY"];
  if (!key) throw new Error("GEMINI_API_KEY não configurada.");
  return createOpenAICompatible({
    name: "gemini",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKey: key,
    supportsStructuredOutputs: true,
  });
}

type GenArgs = Omit<Parameters<typeof generateText>[0], "model">;

// Tenta o modelo principal; em qualquer erro (incluindo limite/429) repete no modelo reserva.
export async function gerarComFallback(args: GenArgs) {
  const gemini = getGemini();
  try {
    return await generateText({ ...args, model: gemini(PRIMARY_MODEL), maxRetries: 1 } as Parameters<typeof generateText>[0]);
  } catch (err) {
    console.warn(`Falha em ${PRIMARY_MODEL}, usando ${FALLBACK_MODEL}:`, err);
    return await generateText({ ...args, model: gemini(FALLBACK_MODEL) } as Parameters<typeof generateText>[0]);
  }
}
