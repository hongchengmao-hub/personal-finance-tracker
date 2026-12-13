// The one place that talks to Google's Gemini API.
//
// The rest of the app only knows the small ChatModel interface below, not the SDK.
// That is what makes the AI testable: tests pass a fake ChatModel into createApp(),
// so they never call Google, cost nothing, and always get the same answer.
import {
  GoogleGenAI,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
} from '@google/genai';

export type ModelRequest = {
  // Standing instructions: who the assistant is and the rules it must follow.
  systemInstruction: string;
  // The conversation so far, including earlier tool calls and their results.
  contents: Content[];
  // The tools the model may ask us to run.
  tools: FunctionDeclaration[];
};

export type ModelReply = {
  // The model's whole turn, added back into `contents` for the next round.
  content: Content;
  // Tools the model wants us to run (empty when it answered in plain text).
  functionCalls: FunctionCall[];
  text: string;
};

export interface ChatModel {
  generate(request: ModelRequest): Promise<ModelReply>;
}

// Caps on every call, so one question can't produce a huge (slow, quota-eating) answer.
const MAX_OUTPUT_TOKENS = 1024;
// Low temperature = more predictable answers, which suits numbers and tool calls.
const TEMPERATURE = 0.2;

export function createGeminiModel(apiKey: string, model: string): ChatModel {
  const ai = new GoogleGenAI({ apiKey });

  return {
    async generate(request) {
      const response = await ai.models.generateContent({
        model,
        contents: request.contents,
        config: {
          systemInstruction: request.systemInstruction,
          tools: [{ functionDeclarations: request.tools }],
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          temperature: TEMPERATURE,
        },
      });

      // Keep the model's turn exactly as it came back. Newer Gemini models attach a
      // "thought signature" to tool calls and expect it to be sent back unchanged.
      const content = response.candidates?.[0]?.content ?? { role: 'model', parts: [] };
      return {
        content,
        functionCalls: response.functionCalls ?? [],
        text: response.text ?? '',
      };
    },
  };
}
