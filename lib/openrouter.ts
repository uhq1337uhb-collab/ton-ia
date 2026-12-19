"use client";

import type { Conv, Usage } from "./types";
import { FREE_MODEL } from "./models";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

export interface StreamHandlers {
  onDelta: (chunk: string) => void;
  onReasoning: (chunk: string) => void;
  onUsage: (u: Usage) => void;
  onError: (message: string) => void;
  onDone: () => void;
  onModel?: (id: string) => void;
}

interface WireMsg {
  role: string;
  content: string;
}

function buildMessages(conv: Conv): WireMsg[] {
  const out: WireMsg[] = [];
  const sys = conv.systemPrompt.trim();
  if (sys) out.push({ role: "system", content: sys });
  for (const m of conv.messages) {
    if (m.role === "system") continue;
    if (!m.content.trim()) continue;
    out.push({ role: m.role, content: m.content });
  }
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

function payload(conv: Conv, model: string) {
  return JSON.stringify({
    model,
    messages: buildMessages(conv),
    stream: true,
    temperature: conv.temperature,
    top_p: conv.topP,
    max_tokens: conv.maxTokens,
    usage: { include: true },
  });
}

const RETRYABLE = new Set([402, 404, 429, 503]);

export async function streamChat(
  conv: Conv,
  key: string,
  h: StreamHandlers,
  signal: AbortSignal,
): Promise<void> {
  if (!key.trim()) {
    h.onError("Ajoute ta clé OpenRouter dans les réglages.");
    h.onDone();
    return;
  }

  let model = conv.model || FREE_MODEL;
  let res: Response | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: headers(key),
        signal,
        body: payload(conv, model),
      });
    } catch (e) {
      if (signal.aborted) {
        h.onDone();
        return;
      }
      h.onError("Connexion impossible. Vérifie le réseau.");
      h.onDone();
      return;
    }

    if (res.ok) break;

    if (res.status === 401 || res.status === 403) {
      h.onError("Clé OpenRouter refusée. Vérifie-la dans les réglages.");
      h.onDone();
      return;
    }

    if (RETRYABLE.has(res.status) && model !== FREE_MODEL && attempt === 0) {
      model = FREE_MODEL;
      h.onModel?.(FREE_MODEL);
      continue;
    }

    let detail = "";
    try {
      const j = await res.json();
      detail = j?.error?.message ?? "";
    } catch {
      /* corps illisible */
    }
    h.onError(
      detail ||
        (res.status === 402
          ? "Ce modèle demande des crédits. Le routeur gratuit prend le relais — réessaie."
          : `Erreur ${res.status}.`),
    );
    h.onDone();
    return;
  }

  if (!res || !res.ok || !res.body) {
    h.onError("Réponse indisponible.");
    h.onDone();
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";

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
        if (data === "[DONE]") {
          h.onDone();
          return;
        }

        let json: any;
        try {
          json = JSON.parse(data);
        } catch {
          continue;
        }

        if (json.error) {
          h.onError(json.error?.message ?? "Erreur du fournisseur.");
          continue;
        }

        const delta = json.choices?.[0]?.delta;
        if (typeof delta?.content === "string" && delta.content) h.onDelta(delta.content);
        if (typeof delta?.reasoning === "string" && delta.reasoning) h.onReasoning(delta.reasoning);
        if (typeof delta?.reasoning_content === "string" && !delta?.reasoning) {
          h.onReasoning(delta.reasoning_content);
        }

        if (json.usage) {
          h.onUsage({
            prompt: json.usage.prompt_tokens ?? 0,
            completion: json.usage.completion_tokens ?? 0,
            cost: json.usage.total_cost ?? json.usage.cost ?? 0,
          });
        }
      }
    }
  } catch (e) {
    if (!signal.aborted) h.onError("Flux interrompu.");
  }

  h.onDone();
}

export const usd = (n: number) => (n > 0 ? `$${n.toFixed(4)}` : "gratuit");
