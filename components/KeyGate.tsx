"use client";

import { useState } from "react";
import { ArrowRight, KeyRound, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";

export function KeyGate() {
  const setApiKey = useStore((s) => s.setApiKey);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    const v = key.trim();
    if (!v.startsWith("sk-or-")) {
      setError("Une clé OpenRouter commence par sk-or-");
      return;
    }
    setError("");
    setApiKey(v);
  };

  return (
    <div className="flex h-full items-center justify-center px-4">
      <div className="w-full max-w-[420px] animate-rise">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-accent shadow-[0_10px_30px_-10px_rgba(201,100,66,.8)]">
            <Sparkles size={20} className="text-white" strokeWidth={2.2} />
          </div>
          <h1 className="font-serif text-[27px] font-normal tracking-[-0.02em]">Ton Ia</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-dim">
            Une clé OpenRouter, et c'est parti. Elle reste sur cet appareil.
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-elev p-4 shadow-sm">
          <label className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-dim">
            <KeyRound size={11} /> clé api
          </label>
          <input
            type="password"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="sk-or-v1-…"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 font-mono text-[12.5px] outline-none transition focus:border-accent/60"
          />
          {error && <p className="mt-2 text-[11.5px] text-red-500">{error}</p>}

          <button
            onClick={submit}
            disabled={!key.trim()}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-[13px] font-medium text-white transition hover:opacity-92 disabled:opacity-40"
          >
            Entrer <ArrowRight size={14} />
          </button>
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-dim/80">
          Gratuite sur{" "}
          <a
            href="https://openrouter.ai/keys"
            target="_blank"
            rel="noreferrer"
            className="underline decoration-line underline-offset-2 transition hover:text-ink"
          >
            openrouter.ai/keys
          </a>
          . Aucun serveur, aucun compte, rien qui sorte d'ici.
        </p>
      </div>
    </div>
  );
}
