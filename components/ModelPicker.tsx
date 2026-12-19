"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search, Zap } from "lucide-react";
import { CURATED, GROUPS, fetchFreeModels, findModel, fmtCtx, fmtPrice, groupModels, mergeModels } from "@/lib/models";
import type { ModelInfo } from "@/lib/types";

interface Props {
  value: string;
  onChange: (id: string) => void;
  compact?: boolean;
}

export function ModelPicker({ value, onChange, compact }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [pool, setPool] = useState<ModelInfo[]>(CURATED);
  const ref = useRef<HTMLDivElement>(null);
  const current = findModel(value);

  useEffect(() => {
    if (!open || pool.length > CURATED.length) return;
    let alive = true;
    fetchFreeModels()
      .then((live) => {
        if (alive) setPool(mergeModels(live));
      })
      .catch(() => {
        /* catalogue live indisponible, liste locale conservée */
      });
    return () => {
      alive = false;
    };
  }, [open, pool.length]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const needle = q.trim().toLowerCase();
  const filtered = needle
    ? pool.filter(
        (m) =>
          m.name.toLowerCase().includes(needle) ||
          m.id.toLowerCase().includes(needle) ||
          (m.note ?? "").toLowerCase().includes(needle),
      )
    : pool;

  const grouped = groupModels(filtered);

  const pick = (m: ModelInfo) => {
    onChange(m.id);
    setOpen(false);
    setQ("");
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex max-w-[280px] items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium text-ink transition hover:bg-side"
      >
        <span className="truncate">{current?.name ?? value}</span>
        {current && current.group === "Gratuit" && (
          <span className="rounded bg-emerald-500/15 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
            free
          </span>
        )}
        <ChevronDown size={13} className="shrink-0 text-dim" />
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-50 mb-2 w-[380px] overflow-hidden rounded-xl border border-line bg-elev shadow-2xl animate-rise">
          <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
            <Search size={14} className="shrink-0 text-dim" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Chercher un modèle…"
              className="w-full bg-transparent text-[13px] outline-none placeholder:text-dim"
            />
          </div>

          <div className="scroll-thin max-h-[380px] overflow-y-auto p-1.5">
            {GROUPS.map((g) => {
              const items = grouped[g] ?? [];
              if (!items.length) return null;
              return (
                <div key={g} className="mb-1">
                  <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-dim">
                    {g}
                  </div>
                  {items.map((m) => {
                    const active = m.id === value;
                    return (
                      <button
                        key={m.id}
                        onClick={() => pick(m)}
                        className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition hover:bg-side ${
                          active ? "bg-side" : ""
                        }`}
                      >
                        <div className="mt-0.5 w-3.5 shrink-0">
                          {active && <Check size={13} className="text-accent" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[13px] font-medium">{m.name}</span>
                            {m.note && (
                              <span className="shrink-0 rounded bg-accent-soft px-1 py-0.5 text-[9px] font-medium text-accent">
                                {m.note}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-dim">
                            <span>{fmtCtx(m.ctx)} ctx</span>
                            <span>·</span>
                            {m.group === "Premium" ? (
                              <span className="text-amber-600 dark:text-amber-400">
                                crédits OpenRouter · repli gratuit auto
                              </span>
                            ) : m.group === "Gratuit" ? (
                              <span className="text-emerald-600 dark:text-emerald-400">gratuit</span>
                            ) : (
                              <span>{fmtPrice(m.prompt)}/M</span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="px-3 py-8 text-center text-[12px] text-dim">Aucun modèle</div>
            )}
          </div>

          {!compact && (
            <div className="flex items-center gap-1.5 border-t border-line bg-side px-3 py-2 text-[10px] text-dim">
              <Zap size={11} />
              <span>Tarifs OpenRouter par million de tokens</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
