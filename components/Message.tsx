"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { Msg } from "@/lib/types";
import { Markdown } from "./Markdown";
import { modelLabel } from "@/lib/models";

interface Props {
  msg: Msg;
  isLast: boolean;
  streaming: boolean;
  onRegenerate?: () => void;
  onDelete?: () => void;
}

export function MessageView({ msg, isLast, streaming, onRegenerate, onDelete }: Props) {
  const [copied, setCopied] = useState(false);
  const [openReasoning, setOpenReasoning] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* presse-papiers indisponible */
    }
  };

  if (msg.role === "user") {
    return (
      <div className="group flex justify-end py-3">
        <div className="flex max-w-[86%] items-start gap-1">
          <div className="rounded-[18px] rounded-br-md bg-bubble px-4 py-2.5 text-[14.5px] leading-relaxed text-ink">
            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
          </div>
          <button
            onClick={onDelete}
            className="mt-2 rounded p-1 text-dim opacity-0 transition hover:bg-side hover:text-ink focus:opacity-100 group-hover:opacity-100"
            aria-label="Supprimer"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    );
  }

  const empty = !msg.content && !streaming && !msg.error && !(msg.steps?.length);

  return (
    <div className="group py-3">
      {/* étapes du mode agent */}
      {msg.steps && msg.steps.length > 0 && (
        <div className="mb-2.5 overflow-hidden rounded-xl border border-line/80 bg-side/40">
          <div className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-dim">
            <Sparkles size={11} className="text-accent" />
            Agent
            {msg.steps.some((s) => s.status === "running") && (
              <span className="ml-1 flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1 w-1 rounded-full bg-accent animate-pulseDot"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </span>
            )}
          </div>
          <div className="border-t border-line/70 px-3 py-2">
            {msg.steps.map((s) => (
              <div key={s.id} className="flex items-start gap-2 py-1 text-[12px] leading-snug">
                <span className="mt-0.5 shrink-0">
                  {s.status === "running" ? (
                    <span className="block h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-line border-t-accent" />
                  ) : s.status === "done" ? (
                    <Check size={12} className="text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertCircle size={12} className="text-red-500" />
                  )}
                </span>
                <span className="min-w-0 flex-1 break-words text-ink/90">{s.label}</span>
                {s.detail && <span className="shrink-0 font-mono text-[10px] text-dim">{s.detail}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* raisonnement */}
      {msg.reasoning && (
        <div className="mb-2.5 overflow-hidden rounded-xl border border-line/80 bg-side/50">
          <button
            onClick={() => setOpenReasoning((v) => !v)}
            className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-[11.5px] font-medium text-dim transition hover:text-ink"
          >
            <ChevronDown
              size={12}
              className={`transition-transform ${openReasoning ? "" : "-rotate-90"}`}
            />
            Raisonnement
            {streaming && !msg.content && (
              <span className="ml-1 flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1 w-1 rounded-full bg-accent animate-pulseDot"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </span>
            )}
          </button>
          {openReasoning && (
            <div className="scroll-thin max-h-64 overflow-y-auto whitespace-pre-wrap border-t border-line/70 px-3 py-2.5 text-[12.5px] leading-relaxed text-dim">
              {msg.reasoning}
            </div>
          )}
        </div>
      )}

      {/* corps */}
      {msg.content ? (
        <div className={streaming ? "caret" : undefined}>
          <Markdown content={msg.content} />
        </div>
      ) : streaming ? (
        <div className="flex items-center gap-1.5 py-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-dim animate-pulseDot"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
      ) : null}

      {msg.error && (
        <div className="mt-2 flex items-start gap-1.5 rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3 py-2 text-[12.5px] leading-relaxed text-red-600">
          <AlertCircle size={13} className="mt-0.5 shrink-0" />
          <span>{msg.error}</span>
        </div>
      )}

      {empty && !msg.error && (
        <p className="text-[12.5px] italic text-dim">Rien reçu.</p>
      )}

      {/* actions */}
      {!streaming && (msg.content || msg.error) && (
        <div className="mt-1.5 flex items-center gap-0.5 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100">
          {msg.content && (
            <button
              onClick={copy}
              className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-dim transition hover:bg-side hover:text-ink"
            >
              {copied ? <Check size={11} /> : <Copy size={11} />}
              {copied ? "copié" : "copier"}
            </button>
          )}
          {isLast && onRegenerate && (
            <button
              onClick={onRegenerate}
              className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-dim transition hover:bg-side hover:text-ink"
            >
              <RefreshCw size={11} /> régénérer
            </button>
          )}
          {onDelete && (
            <button
              onClick={onDelete}
              className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-dim transition hover:bg-side hover:text-red-500"
              aria-label="Supprimer"
            >
              <Trash2 size={11} />
            </button>
          )}
          <span className="ml-auto font-mono text-[10px] text-dim/60">
            {modelLabel(msg.model ?? "")}
          </span>
        </div>
      )}
    </div>
  );
}
