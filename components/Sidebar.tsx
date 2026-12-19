"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { useStore } from "@/lib/store";
import type { Conv } from "@/lib/types";

function bucket(ts: number): string {
  const now = new Date();
  const d = new Date(ts);
  const dayMs = 86_400_000;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (ts >= startOfToday) return "Aujourd'hui";
  if (ts >= startOfToday - dayMs) return "Hier";
  if (ts >= startOfToday - 7 * dayMs) return "7 derniers jours";
  if (d.getFullYear() === now.getFullYear())
    return d.toLocaleDateString("fr-FR", { month: "long" });
  return String(d.getFullYear());
}

export function Sidebar({ onSettings }: { onSettings: () => void }) {
  const convs = useStore((s) => s.convs);
  const activeId = useStore((s) => s.activeId);
  const theme = useStore((s) => s.theme);
  const createConv = useStore((s) => s.createConv);
  const selectConv = useStore((s) => s.selectConv);
  const deleteConv = useStore((s) => s.deleteConv);
  const renameConv = useStore((s) => s.renameConv);
  const duplicateConv = useStore((s) => s.duplicateConv);
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const setTheme = useStore((s) => s.setTheme);

  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    const list = n
      ? convs.filter(
          (c) =>
            c.title.toLowerCase().includes(n) ||
            c.messages.some((m) => m.content.toLowerCase().includes(n)),
        )
      : convs;
    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [convs, q]);

  const groups = useMemo(() => {
    const out: Array<{ label: string; items: Conv[] }> = [];
    for (const c of filtered) {
      const label = bucket(c.updatedAt);
      const last = out[out.length - 1];
      if (last && last.label === label) last.items.push(c);
      else out.push({ label, items: [c] });
    }
    return out;
  }, [filtered]);

  const startRename = (c: Conv) => {
    setEditing(c.id);
    setDraft(c.title);
    setMenu(null);
    requestAnimationFrame(() => inputRef.current?.select());
  };

  const commitRename = (id: string) => {
    renameConv(id, draft);
    setEditing(null);
  };

  const newChat = () => {
    createConv();
    if (window.innerWidth < 900) toggleSidebar(false);
  };

  return (
    <aside className="safe-t flex h-full w-[272px] shrink-0 flex-col border-r border-line bg-side">
      {/* en-tête */}
      <div className="flex items-center gap-2 px-3 pb-2 pt-3">
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent">
          <span className="font-serif text-[15px] font-semibold leading-none text-white">
            T
          </span>
        </div>
        <span className="font-serif text-[15.5px] font-medium tracking-[-0.01em]">
          Ton Ia
        </span>
        <button
          onClick={() => toggleSidebar(false)}
          className="ml-auto rounded-md p-1.5 text-dim transition hover:bg-side-2 hover:text-ink md:hidden"
          aria-label="Fermer"
        >
          <X size={15} />
        </button>
      </div>

      {/* nouvelle conversation */}
      <div className="px-2.5 pt-1">
        <button
          onClick={newChat}
          className="flex w-full items-center gap-2 rounded-xl border border-line-2/70 bg-elev/60 px-3 py-2 text-[13px] font-medium text-ink transition hover:border-accent/40 hover:bg-elev hover:shadow-sm"
        >
          <Plus size={14} className="text-accent" strokeWidth={2.4} />
          Nouvelle conversation
        </button>
      </div>

      {/* recherche */}
      <div className="px-2.5 pt-2">
        <div className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-dim transition focus-within:bg-side-2">
          <Search size={13} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher"
            className="w-full bg-transparent text-[12.5px] outline-none placeholder:text-dim/70"
          />
          {q && (
            <button onClick={() => setQ("")} className="text-dim hover:text-ink">
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* liste */}
      <div className="scroll-thin mt-1 flex-1 overflow-y-auto px-2 pb-2">
        {groups.length === 0 && (
          <p className="px-2.5 py-6 text-[12px] leading-relaxed text-dim">
            {q ? "Rien trouvé." : "Aucune conversation pour le moment."}
          </p>
        )}

        {groups.map((g) => (
          <div key={g.label} className="mb-1">
            <h3 className="px-2.5 pb-1 pt-2.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-dim/80">
              {g.label}
            </h3>
            {g.items.map((c) => {
              const active = c.id === activeId;
              return (
                <div key={c.id} className="group relative">
                  {editing === c.id ? (
                    <div className="flex items-center gap-1 rounded-lg bg-elev px-1.5 py-1">
                      <input
                        ref={inputRef}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename(c.id);
                          if (e.key === "Escape") setEditing(null);
                        }}
                        onBlur={() => commitRename(c.id)}
                        className="min-w-0 flex-1 rounded border border-accent/60 bg-bg px-1.5 py-1 text-[12.5px] outline-none"
                      />
                      <button
                        onClick={() => commitRename(c.id)}
                        className="rounded p-1 text-accent hover:bg-side-2"
                      >
                        <Check size={12} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          selectConv(c.id);
                          if (window.innerWidth < 900) toggleSidebar(false);
                        }}
                        className={`block w-full rounded-lg px-2.5 py-2 pr-8 text-left transition ${
                          active
                            ? "bg-elev text-ink shadow-sm"
                            : "text-ink-2 hover:bg-side-2"
                        }`}
                      >
                        <span className="line-clamp-2 text-[12.5px] leading-snug">
                          {c.title}
                        </span>
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenu(menu === c.id ? null : c.id);
                        }}
                        className={`absolute right-1 top-1.5 rounded p-1 text-dim transition hover:bg-side-2 hover:text-ink ${
                          menu === c.id
                            ? "opacity-100"
                            : "opacity-0 focus:opacity-100 group-hover:opacity-100"
                        }`}
                        aria-label="Options"
                      >
                        <MoreHorizontal size={13} />
                      </button>

                      {menu === c.id && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => setMenu(null)}
                          />
                          <div className="absolute right-1 top-7 z-20 w-[152px] animate-pop overflow-hidden rounded-xl border border-line bg-elev py-1 shadow-soft">
                            <MenuItem
                              icon={<Pencil size={12} />}
                              label="Renommer"
                              onClick={() => startRename(c)}
                            />
                            <MenuItem
                              icon={<Copy size={12} />}
                              label="Dupliquer"
                              onClick={() => {
                                duplicateConv(c.id);
                                setMenu(null);
                              }}
                            />
                            <MenuItem
                              icon={<Trash2 size={12} />}
                              label="Supprimer"
                              danger
                              onClick={() => {
                                deleteConv(c.id);
                                setMenu(null);
                              }}
                            />
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* pied */}
      <div className="border-t border-line px-2 py-2">
        <button
          onClick={onSettings}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-ink-2 transition hover:bg-side-2"
        >
          <Settings size={14} className="text-dim" />
          Réglages
          <span className="ml-auto flex items-center gap-1">
            <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
              gratuit
            </span>
          </span>
        </button>
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-ink-2 transition hover:bg-side-2"
        >
          {theme === "dark" ? <Sun size={14} className="text-dim" /> : <Moon size={14} className="text-dim" />}
          {theme === "dark" ? "Thème clair" : "Thème sombre"}
        </button>
      </div>
    </aside>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] transition hover:bg-side-2 ${
        danger ? "text-red-500" : "text-ink-2"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
