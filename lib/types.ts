export type Role = "user" | "assistant" | "system";

export interface Usage {
  prompt: number;
  completion: number;
  cost: number;
}

export interface Msg {
  id: string;
  role: Role;
  content: string;
  reasoning?: string;
  model?: string;
  usage?: Usage;
  error?: string;
  createdAt: number;
}

export interface Conv {
  id: string;
  title: string;
  model: string;
  presetId: string;
  systemPrompt: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  messages: Msg[];
  createdAt: number;
  updatedAt: number;
}

export interface ModelInfo {
  id: string;
  name: string;
  ctx: number;
  prompt: number;
  completion: number;
  group: string;
  note?: string;
}

export interface SendOpts {
  conv: Conv;
  onDelta: (chunk: string) => void;
  onReasoning: (chunk: string) => void;
  onUsage: (u: Usage) => void;
  signal: AbortSignal;
}
