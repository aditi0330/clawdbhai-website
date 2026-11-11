import Groq from "groq-sdk";
import { GROQ_MODEL_IDS, GROQ_EXTRA_MODEL_IDS, type ModelId } from "./plans";

const groqClient = new Groq({ apiKey: process.env.GROQ_API_KEY });

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionResult {
  content: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
}

/**
 * Route a chat completion request to the appropriate provider.
 * Pass `userApiKey` to use the user's own Groq key instead of the platform key.
 */
export async function chatCompletion(
  modelId: string,
  messages: ChatMessage[],
  maxOutputTokens: number,
  userApiKey?: string,
): Promise<CompletionResult> {
  const client = userApiKey ? new Groq({ apiKey: userApiKey }) : groqClient;
  // Resolve the API model ID (falls back to modelId as-is if not in map)
  const apiModelId = GROQ_MODEL_IDS[modelId as ModelId] ?? GROQ_EXTRA_MODEL_IDS[modelId] ?? modelId;

  const response = await client.chat.completions.create({
    model: apiModelId,
    messages,
    temperature: 0.7,
    max_tokens: maxOutputTokens,
  });

  if (!response.choices?.length) throw new Error("LLM returned no choices");
  const choice = response.choices[0];
  const content = choice.message.content ?? "";
  const usage = response.usage ?? { prompt_tokens: 0, completion_tokens: 0 };

  return {
    content,
    inputTokens: usage.prompt_tokens,
    outputTokens: usage.completion_tokens,
    model: modelId,
  };
}
