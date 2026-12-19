export type Role = "user" | "assistant" | "system";

export interface Usage {
  prompt: number;
  completion: number;
  cost: number;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface AgentStep {
  id: string;
  kind: "search" | "read" | "tool";
  label: string;
  detail?: string;
  status: "running" | "done" | "error";
}

export interface Msg {
  id: string;
  role: Role;
  content: string;
  reasoning?: string;
  steps?: AgentStep[];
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
  agentMode?: boolean;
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
