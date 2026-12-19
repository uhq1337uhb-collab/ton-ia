"use client";

import { useEffect, useRef } from "react";
import { ArrowUp, Square, Sparkles, Wrench } from "lucide-react";
import { ModelPicker } from "./ModelPicker";
import { getPreset } from "@/lib/presets";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  streaming: boolean;
  model: string;
  onModel: (id: string) => void;
  presetId: string;
  onOpenPresets: () => void;
  agentMode?: boolean;
  onAgentMode?: (v: boolean) => void;
  disabled?: boolean;
}

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  streaming,
  model,
  onModel,
  presetId,
  onOpenPresets,
  agentMode = false,
  onAgentMode,
  disabled,
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const preset = getPreset(presetId);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 210)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !streaming && !disabled;

  return (
    <div className="safe-b mx-auto w-full max-w-prose72 px-4 pt-2">
      <div className="rounded-[22px] border border-line-2/80 bg-elev shadow-composer transition focus-within:border-accent/45">
        <textarea
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (canSend) onSend();
            }
          }}
          rows={1}
          placeholder="Écris à Ton Ia…"
          className="scroll-thin block max-h-[210px] w-full resize-none bg-transparent px-4 pb-1 pt-3.5 text-[14.5px] leading-relaxed outline-none placeholder:text-dim/70"
        />

        <div className="flex items-center gap-1 px-2 pb-2 pt-1">
          <ModelPicker value={model} onChange={onModel} compact />

          <button
            onClick={() => onAgentMode?.(!agentMode)}
            aria-pressed={agentMode}
            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-medium transition ${
              agentMode
                ? "bg-accent-soft text-accent"
                : "text-dim hover:bg-side hover:text-ink"
            }`}
            title="Mode agent : recherche web et lecture de pages avant de répondre"
          >
            <Wrench size={12} />
            <span>Agent</span>
            {agentMode && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
          </button>

          <button
            onClick={onOpenPresets}
            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-dim transition hover:bg-side hover:text-ink"
            title="Preset de comportement"
          >
            <Sparkles size={12} />
            <span className="max-w-[110px] truncate">{preset.label}</span>
          </button>

          <div className="ml-auto flex items-center gap-1">
            {streaming ? (
              <button
                onClick={onStop}
                className="grid h-8 w-8 place-items-center rounded-full bg-ink text-bg transition hover:opacity-85"
                aria-label="Arrêter"
              >
                <Square size={11} fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={onSend}
                disabled={!canSend}
                className="grid h-8 w-8 place-items-center rounded-full bg-accent text-white transition hover:opacity-90 disabled:bg-line disabled:text-dim"
                aria-label="Envoyer"
              >
                <ArrowUp size={15} strokeWidth={2.6} />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-1.5 text-center text-[10.5px] text-dim/60">
        Entrée pour envoyer · Maj+Entrée pour un saut de ligne
      </p>
    </div>
  );
}
