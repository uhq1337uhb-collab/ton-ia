"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Menu, PanelLeft, Sparkles } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { Composer } from "@/components/Composer";
import { MessageView } from "@/components/Message";
import { SettingsPanel } from "@/components/SettingsPanel";
import { KeyGate } from "@/components/KeyGate";
import { useActive, useStore, uid } from "@/lib/store";
import { streamTurn, type WireMsg } from "@/lib/openrouter";
import { AGENT_PROMPT_ADDON, AGENT_TOOLS, runTool } from "@/lib/tools";
import { DEFAULT_MODEL, FREE_MODEL } from "@/lib/models";
import type { AgentStep, Msg, Usage } from "@/lib/types";

const MAX_ROUNDS = 5;

export default function Page() {
  const conv = useActive();
  const theme = useStore((s) => s.theme);
  const apiKey = useStore((s) => s.apiKey);
  const sidebarOpen = useStore((s) => s.sidebarOpen);
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const createConv = useStore((s) => s.createConv);
  const addMsg = useStore((s) => s.addMsg);
  const patchMsg = useStore((s) => s.patchMsg);
  const appendToMsg = useStore((s) => s.appendToMsg);
  const deleteFrom = useStore((s) => s.deleteFrom);
  const patchConv = useStore((s) => s.patchConv);

  const [input, setInput] = useState("");
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (stickRef.current) el.scrollTop = el.scrollHeight;
  }, [conv?.messages, streamingId]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };

  const run = useCallback(
    async (convId: string, history: Msg[]) => {
      const c = useStore.getState().convs.find((x) => x.id === convId);
      if (!c) return;

      const assistantId = uid();
      const snapshot = { ...c, messages: history };
      const agent = Boolean(c.agentMode);

      addMsg(convId, {
        id: assistantId,
        role: "assistant",
        content: "",
        model: c.model,
        steps: agent ? [] : undefined,
        createdAt: Date.now(),
      });
      setStreamingId(assistantId);

      const ac = new AbortController();
      abortRef.current = ac;

      // Regroupe les deltas par frame : moins de rendus, texte plus fluide.
      let pendingContent = "";
      let pendingReasoning = "";
      let raf = 0;
      const flush = () => {
        raf = 0;
        if (pendingContent) {
          appendToMsg(convId, assistantId, "content", pendingContent);
          pendingContent = "";
        }
        if (pendingReasoning) {
          appendToMsg(convId, assistantId, "reasoning", pendingReasoning);
          pendingReasoning = "";
        }
      };
      const schedule = () => {
        if (raf) return;
        raf =
          typeof requestAnimationFrame === "function"
            ? requestAnimationFrame(flush)
            : (setTimeout(flush, 32) as unknown as number);
      };

      let acc = "";
      let steps: AgentStep[] = [];
      let usage: Usage = { prompt: 0, completion: 0, cost: 0 };
      let modelUsed = c.model;

      const setSteps = () => patchMsg(convId, assistantId, { steps: [...steps] });

      try {
        if (agent) {
          const sys = snapshot.systemPrompt
            ? `${snapshot.systemPrompt}\n${AGENT_PROMPT_ADDON}`
            : AGENT_PROMPT_ADDON;
          snapshot.systemPrompt = sys;
        }

        const wire: WireMsg[] = [];
        for (let round = 0; round < MAX_ROUNDS; round++) {
          if (ac.signal.aborted) break;
          const useTools = agent && round < MAX_ROUNDS - 1;
          let extraReasoning = "";

          const turn = await streamTurn(
            snapshot,
            useStore.getState().apiKey,
            {
              onDelta: (chunk) => {
                acc += chunk;
                pendingContent += chunk;
                schedule();
              },
              onReasoning: (chunk) => {
                extraReasoning += chunk;
                pendingReasoning += chunk;
                schedule();
              },
              onUsage: (u) => {
                usage = {
                  prompt: usage.prompt + u.prompt,
                  completion: usage.completion + u.completion,
                  cost: usage.cost + u.cost,
                };
                patchMsg(convId, assistantId, { usage });
              },
              onError: (m) => {
                if (m) patchMsg(convId, assistantId, { error: m });
              },
              onModel: (id) => {
                modelUsed = id;
                patchMsg(convId, assistantId, { model: id });
              },
            },
            ac.signal,
            useTools ? { tools: AGENT_TOOLS, extra: wire } : { extra: wire },
          );
          flush();
          if (turn.model) {
            modelUsed = turn.model;
            patchMsg(convId, assistantId, { model: turn.model });
          }
          if (ac.signal.aborted) break;
          if (turn.error) break;

          if (!agent || !turn.toolCalls.length) break;

          // Mode agent : exécute les outils puis relance le modèle.
          const calls = turn.toolCalls.slice(0, 4);
          wire.push({
            role: "assistant",
            content: turn.content || null,
            tool_calls: calls.map((t) => ({
              id: t.id,
              type: "function" as const,
              function: { name: t.name, arguments: t.arguments },
            })),
          });

          for (const call of calls) {
            if (ac.signal.aborted) break;
            const stepId = uid();
            const step: AgentStep = {
              id: stepId,
              kind: "tool",
              label: `${call.name}…`,
              status: "running",
            };
            steps = [...steps, step];
            setSteps();
            const outcome = await runTool(call.name, call.arguments, ac.signal);
            steps = steps.map((s) =>
              s.id === stepId
                ? { ...s, label: outcome.label, detail: outcome.detail, status: outcome.ok ? "done" : "error" }
                : s,
            );
            setSteps();
            wire.push({
              role: "tool",
              tool_call_id: call.id,
              content: outcome.content,
            });
          }
        }
      } catch {
        if (!ac.signal.aborted) {
          patchMsg(convId, assistantId, { error: "Flux interrompu." });
        }
      } finally {
        flush();
      }

      const state = useStore.getState().convs.find((x) => x.id === convId);
      const saved = state?.messages.find((m) => m.id === assistantId);
      if (saved && !ac.signal.aborted && !saved.error && !acc.trim()) {
        patchMsg(convId, assistantId, {
          error: "Réponse vide. Réessaie ou change de modèle.",
        });
      }
      if (modelUsed) patchMsg(convId, assistantId, { model: modelUsed });
      setStreamingId(null);
      abortRef.current = null;
    },
    [addMsg, appendToMsg, patchMsg],
  );

  const send = async () => {
    const text = input.trim();
    if (!text || streamingId) return;

    let convId = conv?.id;
    if (!convId) convId = createConv();

    const userMsg: Msg = {
      id: uid(),
      role: "user",
      content: text,
      createdAt: Date.now(),
    };

    const prev = useStore.getState().convs.find((c) => c.id === convId);
    if (!prev) return;

    addMsg(convId, userMsg);
    setInput("");
    stickRef.current = true;

    await run(convId, [...prev.messages, userMsg]);
  };

  const regenerate = async () => {
    if (!conv || streamingId) return;
    const msgs = conv.messages;
    let lastUser = -1;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === "user") {
        lastUser = i;
        break;
      }
    }
    if (lastUser < 0) return;
    const kept = msgs.slice(0, lastUser + 1);
    if (msgs[lastUser + 1]) deleteFrom(conv.id, msgs[lastUser + 1].id);
    await run(conv.id, kept);
  };

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreamingId(null);
  };

  const totals = useMemo(() => {
    if (!conv) return { prompt: 0, completion: 0 };
    return conv.messages.reduce(
      (a, m) => ({
        prompt: a.prompt + (m.usage?.prompt ?? 0),
        completion: a.completion + (m.usage?.completion ?? 0),
      }),
      { prompt: 0, completion: 0 },
    );
  }, [conv]);

  const streaming = streamingId !== null;
  const empty = !conv || conv.messages.length === 0;

  if (!apiKey) {
    return <KeyGate />;
  }

  return (
    <div className="flex h-full">
      <div
        className={`hidden h-full shrink-0 md:block ${
          sidebarOpen ? "" : "md:hidden"
        }`}
      >
        <Sidebar onSettings={() => setSettingsOpen(true)} />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-[60] md:hidden">
          <div
            className="absolute inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => toggleSidebar(false)}
          />
          <div className="absolute inset-y-0 left-0 animate-rise shadow-2xl">
            <Sidebar onSettings={() => setSettingsOpen(true)} />
          </div>
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col bg-bg">
        <header className="flex h-12 shrink-0 items-center gap-2 px-3">
          <button
            onClick={() => toggleSidebar()}
            className="rounded-lg p-2 text-dim transition hover:bg-side hover:text-ink"
            aria-label="Menu"
          >
            {sidebarOpen ? (
              <PanelLeft size={17} className="hidden md:block" />
            ) : (
              <Menu size={17} />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[13px] font-medium text-ink/80">
              {conv?.title ?? "Ton Ia"}
            </h1>
          </div>

          <button
            onClick={() => setSettingsOpen(true)}
            className="rounded-lg px-2.5 py-1.5 text-[12px] text-dim transition hover:bg-side hover:text-ink"
          >
            Réglages
          </button>
        </header>

        <div
          ref={scrollRef}
          onScroll={onScroll}
          className="scroll-thin flex-1 overflow-y-auto"
        >
          {empty ? (
            <Welcome onPick={setInput} />
          ) : (
            <div className="mx-auto w-full max-w-prose72 px-4 pb-6 pt-2">
              {conv!.messages.map((m, i) => (
                <MessageView
                  key={m.id}
                  msg={m}
                  isLast={i === conv!.messages.length - 1}
                  streaming={streaming && m.id === streamingId}
                  onRegenerate={i === conv!.messages.length - 1 ? regenerate : undefined}
                  onDelete={() => deleteFrom(conv!.id, m.id)}
                />
              ))}
              {streaming && !conv!.messages.some((m) => m.id === streamingId) && (
                <div className="py-4 text-[13px] text-dim">…</div>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-line/60 bg-bg/80 backdrop-blur">
          <Composer
            value={input}
            onChange={setInput}
            onSend={send}
            onStop={stop}
            streaming={streaming}
            model={conv?.model ?? DEFAULT_MODEL}
            onModel={(id) => {
              if (conv) patchConv(conv.id, { model: id });
              else createConv(id);
            }}
            presetId={conv?.presetId ?? "ollie"}
            onOpenPresets={() => setSettingsOpen(true)}
            agentMode={conv?.agentMode ?? false}
            onAgentMode={(v) => {
              if (conv) patchConv(conv.id, { agentMode: v });
            }}
          />
          {totals.prompt > 0 && (
            <div className="pb-2 text-center font-mono text-[10px] text-dim/70">
              {totals.prompt}↑ {totals.completion}↓ · gratuit
            </div>
          )}
        </div>
      </main>

      {settingsOpen && (
        <SettingsPanel conv={conv} onClose={() => setSettingsOpen(false)} />
      )}
    </div>
  );
}

/* ── accueil ─────────────────────────────────────────────────── */
function Welcome({ onPick }: { onPick: (t: string) => void }) {
  const createConv = useStore((s) => s.createConv);
  const hasConvs = useStore((s) => s.convs.length > 0);

  const ideas = [
    "Explique-moi les pointeurs en C, avec un dessin ASCII",
    "Écris un serveur HTTP en Rust sans framework",
    "Relis ce paragraphe et rends-le deux fois plus net",
    "Écris une scène de polar, 600 mots, pluie et néon",
  ];

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-prose72">
        <div className="mb-9 text-center">
          <div className="mx-auto mb-5 grid h-11 w-11 place-items-center rounded-2xl bg-accent shadow-[0_8px_24px_-8px_rgba(201,100,66,.7)]">
            <Sparkles size={19} className="text-white" strokeWidth={2.2} />
          </div>
          <h2 className="font-serif text-[30px] font-normal leading-tight tracking-[-0.02em] text-ink">
            {hasConvs ? "Nouvelle conversation" : "Bonjour, je suis Ton Ia"}
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-dim">
            {hasConvs
              ? "Reprends le fil ou lance autre chose."
              : "Choisis une amorce, ou écris simplement ce que tu veux."}
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {ideas.map((t) => (
            <button
              key={t}
              onClick={() => {
                createConv();
                onPick(t);
              }}
              className="group rounded-2xl border border-line/80 bg-elev/70 px-4 py-3.5 text-left text-[12.5px] leading-snug transition hover:-translate-y-px hover:border-accent/40 hover:bg-elev hover:shadow-sm"
            >
              <span className="text-dim transition group-hover:text-ink">{t}</span>
            </button>
          ))}
        </div>

        <p className="mt-8 text-center text-[11px] text-dim/80">
          {FREE_MODEL} · modèles gratuits uniquement · historique local
        </p>
      </div>
    </div>
  );
}
