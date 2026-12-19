import type { Conv } from "./types";
import { FREE_MODEL } from "./models";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

export interface WireTool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface WireMsg {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
}

export interface TurnResult {
  content: string;
  reasoning: string;
  toolCalls: Array<{ id: string; name: string; arguments: string }>;
  usage: { prompt: number; completion: number; cost: number };
  model: string;
  error?: string;
}

export interface StreamHandlers {
  onDelta: (chunk: string) => void;
  onReasoning: (chunk: string) => void;
  onUsage: (u: { prompt: number; completion: number; cost: number }) => void;
  onError: (message: string) => void;
  onModel?: (id: string) => void;
}

export interface StreamOpts {
  tools?: WireTool[];
  /** Messages additionnels placés après l'historique (boucle agent). */
  extra?: WireMsg[];
}

function buildMessages(conv: Conv, extra?: WireMsg[]): WireMsg[] {
  const out: WireMsg[] = [];
  const sys = conv.systemPrompt.trim();
  if (sys) out.push({ role: "system", content: sys });
  for (const m of conv.messages) {
    if (m.role === "system") continue;
    if (!m.content.trim()) continue;
    out.push({ role: m.role, content: m.content });
  }
  if (extra?.length) out.push(...extra);
  return out;
}

function headers(key: string): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${key}`,
  };
  if (typeof window !== "undefined") {
    h["HTTP-Referer"] = window.location.origin;
    h["X-Title"] = "Ton Ia";
  }
  return h;
}

function payload(conv: Conv, model: string, opts?: StreamOpts): string {
  const body: Record<string, unknown> = {
    model,
    messages: buildMessages(conv, opts?.extra),
    stream: true,
    temperature: conv.temperature,
    top_p: conv.topP,
    max_tokens: conv.maxTokens,
    usage: { include: true },
  };
  if (opts?.tools?.length) {
    body.tools = opts.tools;
    body.tool_choice = "auto";
  }
  return JSON.stringify(body);
}

const RETRYABLE = new Set([400, 402, 404, 429, 503]);

function friendly(status: number, detail?: string): string {
  if (status === 401 || status === 403) return "Clé OpenRouter refusée. Vérifie-la dans les réglages.";
  if (status === 402) return "Ce modèle demande des crédits OpenRouter. Bascule sur un modèle gratuit.";
  if (status === 429) return "Trop de requêtes. Patiente quelques secondes.";
  if (status >= 500) return "OpenRouter est momentanément indisponible.";
  return detail?.slice(0, 180) || `Erreur OpenRouter (${status}).`;
}

async function errorText(res: Response): Promise<string | undefined> {
  try {
    const raw = await res.text();
    const j = JSON.parse(raw);
    return j?.error?.message ?? raw.slice(0, 180);
  } catch {
    return undefined;
  }
}

/**
 * Une manche de streaming. Retourne le texte, le raisonnement et les appels
 * d'outils accumulés. Le repli gratuit est automatique pour tout modèle
 * payant ou indisponible (402/404/429/503/400).
 */
export async function streamTurn(
  conv: Conv,
  key: string,
  h: StreamHandlers,
  signal: AbortSignal,
  opts?: StreamOpts,
): Promise<TurnResult> {
  const result: TurnResult = {
    content: "",
    reasoning: "",
    toolCalls: [],
    usage: { prompt: 0, completion: 0, cost: 0 },
    model: conv.model || FREE_MODEL,
  };

  if (!key.trim()) {
    result.error = "Ajoute ta clé OpenRouter dans les réglages.";
    h.onError(result.error);
    return result;
  }

  let model = conv.model || FREE_MODEL;
  let res: Response | null = null;
  let lastError = "";

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: headers(key),
        body: payload(conv, model, opts),
        signal,
      });
    } catch (e) {
      if (signal.aborted) return result;
      lastError = "Réseau indisponible.";
      if (attempt === 0 && model !== FREE_MODEL) {
        model = FREE_MODEL;
        result.model = model;
        h.onModel?.(model);
        continue;
      }
      result.error = lastError;
      h.onError(lastError);
      return result;
    }

    if (res.ok && res.body) break;

    const detail = await errorText(res);
    lastError = friendly(res.status, detail);
    const canFallback = attempt === 0 && model !== FREE_MODEL && RETRYABLE.has(res.status);
    if (canFallback) {
      model = FREE_MODEL;
      result.model = model;
      h.onModel?.(model);
      continue;
    }
    result.error = lastError;
    h.onError(lastError);
    return result;
  }

  if (!res || !res.ok || !res.body) {
    result.error = lastError || "OpenRouter n'a pas répondu.";
    h.onError(result.error);
    return result;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";

  // Outils en cours d'assemblage, indexés par position dans delta.tool_calls.
  const toolAcc = new Map<number, { id: string; name: string; arguments: string }>();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });

      let nl: number;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line || !line.startsWith("data:")) continue;

        const data = line.slice(5).trim();
        if (data === "[DONE]") break;

        let json: any;
        try {
          json = JSON.parse(data);
        } catch {
          continue;
        }

        if (json.error) {
          const msg = json.error?.message ?? "Erreur du fournisseur.";
          result.error = msg;
          h.onError(msg);
          continue;
        }

        const delta = json.choices?.[0]?.delta;
        if (typeof delta?.content === "string" && delta.content) {
          result.content += delta.content;
          h.onDelta(delta.content);
        }
        if (typeof delta?.reasoning === "string" && delta.reasoning) {
          result.reasoning += delta.reasoning;
          h.onReasoning(delta.reasoning);
        }
        if (typeof delta?.reasoning_content === "string" && delta.reasoning_content) {
          result.reasoning += delta.reasoning_content;
          h.onReasoning(delta.reasoning_content);
        }

        if (Array.isArray(delta?.tool_calls)) {
          for (const tc of delta.tool_calls) {
            const idx = typeof tc.index === "number" ? tc.index : 0;
            const cur = toolAcc.get(idx) ?? { id: "", name: "", arguments: "" };
            if (tc.id) cur.id = tc.id;
            if (tc.function?.name) cur.name += tc.function.name;
            if (tc.function?.arguments) cur.arguments += tc.function.arguments;
            toolAcc.set(idx, cur);
          }
        }

        if (json.usage) {
          result.usage = {
            prompt: json.usage.prompt_tokens ?? 0,
            completion: json.usage.completion_tokens ?? 0,
            cost: json.usage.total_cost ?? json.usage.cost ?? 0,
          };
          h.onUsage(result.usage);
        }
      }
    }
  } catch {
    if (!signal.aborted) {
      result.error = "Flux interrompu.";
      h.onError(result.error);
    }
  }

  result.toolCalls = [...toolAcc.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([i, t]) => ({
      id: t.id || `call_${i}_${Date.now()}`,
      name: t.name,
      arguments: t.arguments || "{}",
    }));

  return result;
}

export const usd = (n: number) => (n > 0 ? `$${n.toFixed(4)}` : "gratuit");
