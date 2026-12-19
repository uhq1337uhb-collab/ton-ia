"use client";

import { useEffect, useState } from "react";
import { Check, Download, KeyRound, Moon, RotateCcw, Sun, Upload, X } from "lucide-react";
import { PRESETS, getPreset } from "@/lib/presets";
import { useStore } from "@/lib/store";
import type { Conv } from "@/lib/types";

interface Props {
  conv: Conv | null;
  onClose: () => void;
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  hint?: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <label className="text-[12.5px] font-medium">{label}</label>
        <span className="font-mono text-[11px] text-dim">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-line accent-accent"
      />
      {hint && <p className="mt-1 text-[10.5px] leading-snug text-dim">{hint}</p>}
    </div>
  );
}

export function SettingsPanel({ conv, onClose }: Props) {
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const patchConv = useStore((s) => s.patchConv);
  const convs = useStore((s) => s.convs);
  const importAll = useStore((s) => s.importAll);
  const wipe = useStore((s) => s.wipe);
  const apiKey = useStore((s) => s.apiKey);
  const setApiKey = useStore((s) => s.setApiKey);

  const [sys, setSys] = useState(conv?.systemPrompt ?? "");
  const [saved, setSaved] = useState(false);
  const [key, setKey] = useState(apiKey);
  const [keySaved, setKeySaved] = useState(false);

  useEffect(() => {
    setKey(apiKey);
  }, [apiKey]);

  useEffect(() => {
    setSys(conv?.systemPrompt ?? "");
  }, [conv?.id, conv?.systemPrompt]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = () => {
    if (!conv) return;
    patchConv(conv.id, { systemPrompt: sys });
    setSaved(true);
    setTimeout(() => setSaved(false), 1400);
  };

  const applyPreset = (id: string) => {
    if (!conv) return;
    const p = getPreset(id);
    if (id === "custom") {
      patchConv(conv.id, { presetId: "custom" });
      return;
    }
    patchConv(conv.id, { presetId: id, systemPrompt: p.prompt });
    setSys(p.prompt);
  };

  const exportAll = () => {
    const blob = new Blob([JSON.stringify(convs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ton-ia-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFile = (file: File) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const parsed = JSON.parse(String(r.result));
        if (Array.isArray(parsed)) importAll(parsed as Conv[]);
      } catch {
        /* ignore */
      }
    };
    r.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-elev shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="font-serif text-[17px] font-semibold">Réglages</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-dim transition hover:bg-side hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        <div className="scroll-thin flex-1 space-y-6 overflow-y-auto p-5">
          {/* clé api */}
          <section>
            <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-dim">
              <KeyRound size={11} /> Clé OpenRouter
            </h3>
            <div className="flex gap-2">
              <input
                type="password"
                value={key}
                onChange={(e) => {
                  setKey(e.target.value);
                  setKeySaved(false);
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  setApiKey(key.trim());
                  setKeySaved(true);
                  setTimeout(() => setKeySaved(false), 1400);
                }}
                placeholder="sk-or-v1-…"
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 font-mono text-[12px] outline-none focus:border-accent/60"
              />
              <button
                onClick={() => {
                  setApiKey(key.trim());
                  setKeySaved(true);
                  setTimeout(() => setKeySaved(false), 1400);
                }}
                className="flex shrink-0 items-center gap-1 rounded-lg bg-accent px-3 py-2 text-[12px] font-medium text-white transition hover:opacity-90"
              >
                {keySaved ? <Check size={11} /> : null}
                {keySaved ? "enregistrée" : "enregistrer"}
              </button>
            </div>
            <p className="mt-2 text-[10.5px] leading-snug text-dim">
              Reste sur cet appareil, envoyée uniquement à OpenRouter. Modèles à 0 $ uniquement, repli
              automatique sur le routeur gratuit.
            </p>
          </section>

          {/* preset */}
          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-dim">
              Preset de comportement
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {PRESETS.map((p) => {
                const active = conv?.presetId === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => applyPreset(p.id)}
                    disabled={!conv}
                    className={`rounded-lg border p-2.5 text-left transition disabled:opacity-40 ${
                      active
                        ? "border-accent bg-accent-soft"
                        : "border-line hover:border-accent/40"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12.5px] font-medium">{p.label}</span>
                      {active && <Check size={11} className="text-accent" />}
                    </div>
                    <div className="mt-0.5 text-[10.5px] leading-snug text-dim">{p.blurb}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* system prompt */}
          <section>
            <div className="mb-1.5 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-dim">
                System prompt
              </h3>
              <button
                onClick={save}
                disabled={!conv}
                className="flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-[11px] font-medium text-white transition hover:opacity-90 disabled:opacity-40"
              >
                {saved ? <Check size={10} /> : null}
                {saved ? "enregistré" : "enregistrer"}
              </button>
            </div>
            <textarea
              value={sys}
              onChange={(e) => {
                setSys(e.target.value);
                if (conv) patchConv(conv.id, { presetId: "custom" });
              }}
              placeholder="Prompt système appliqué à cette conversation…"
              className="scroll-thin h-40 w-full resize-y rounded-lg border border-line bg-bg p-3 font-mono text-[11.5px] leading-relaxed outline-none focus:border-accent/50"
            />
          </section>

          {/* params */}
          <section className="space-y-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-widest text-dim">
              Paramètres du modèle
            </h3>
            <Slider
              label="Temperature"
              value={conv?.temperature ?? 1}
              min={0}
              max={2}
              step={0.05}
              onChange={(v) => conv && patchConv(conv.id, { temperature: v })}
              hint="Bas = déterministe, haut = créatif. 0.7–1.0 pour du code, 1.0–1.3 pour de la prose."
            />
            <Slider
              label="Top P"
              value={conv?.topP ?? 1}
              min={0.1}
              max={1}
              step={0.05}
              onChange={(v) => conv && patchConv(conv.id, { topP: v })}
            />
            <Slider
              label="Max tokens"
              value={conv?.maxTokens ?? 8192}
              min={256}
              max={65536}
              step={256}
              onChange={(v) => conv && patchConv(conv.id, { maxTokens: v })}
              hint="Plafond de la réponse. 8192 couvre la plupart des échanges, monte pour de gros fichiers."
            />
          </section>

          {/* appearance */}
          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-dim">
              Apparence
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => setTheme("light")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-[12px] transition ${
                  theme === "light" ? "border-accent bg-accent-soft" : "border-line"
                }`}
              >
                <Sun size={13} /> Clair
              </button>
              <button
                onClick={() => setTheme("dark")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-[12px] transition ${
                  theme === "dark" ? "border-accent bg-accent-soft" : "border-line"
                }`}
              >
                <Moon size={13} /> Sombre
              </button>
            </div>
          </section>

          {/* data */}
          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-dim">
              Données
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={exportAll}
                className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] transition hover:border-accent/50"
              >
                <Download size={12} /> Exporter tout
              </button>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[12px] transition hover:border-accent/50">
                <Upload size={12} /> Importer
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) importFile(f);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                onClick={() => {
                  if (confirm("Supprimer toutes les conversations ? Action irréversible.")) wipe();
                }}
                className="flex items-center gap-1.5 rounded-lg border border-red-500/40 px-3 py-1.5 text-[12px] text-red-500 transition hover:bg-red-500/10"
              >
                <RotateCcw size={12} /> Tout effacer
              </button>
            </div>
            <p className="mt-2 text-[10.5px] leading-snug text-dim">
              Tout est stocké dans le navigateur. Aucun serveur ne conserve l'historique.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
