/// <reference types="@cloudflare/workers-types" />

declare module '@cloudflare/ai-chat' {
  export class AIChatAgent<TEnv = Record<string, unknown>> {
    env: TEnv;
    _request?: Request;
    messages: Array<{ role: string; content: string }>;
    maxPersistedMessages?: number;
    onChatMessage(): Promise<Response>;
  }
}
