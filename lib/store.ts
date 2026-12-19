"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Conv, Msg } from "./types";
import { DEFAULT_MODEL, FREE_MODEL, isKnownModel } from "./models";
import { DEFAULT_PRESET, DEFAULT_PRESET_ID } from "./presets";

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function newConv(model = DEFAULT_MODEL): Conv {
  const now = Date.now();
  return {
    id: uid(),
    title: "Nouvelle conversation",
    model,
    presetId: DEFAULT_PRESET_ID,
    systemPrompt: DEFAULT_PRESET.prompt,
    temperature: 1,
    topP: 1,
    maxTokens: 8192,
    agentMode: false,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

interface State {
  convs: Conv[];
  activeId: string | null;
  theme: "light" | "dark";
  sidebarOpen: boolean;
  apiKey: string;

  createConv: (model?: string) => string;
  selectConv: (id: string) => void;
  deleteConv: (id: string) => void;
  renameConv: (id: string, title: string) => void;
  duplicateConv: (id: string) => void;
  patchConv: (id: string, patch: Partial<Conv>) => void;

  addMsg: (convId: string, msg: Msg) => void;
  patchMsg: (convId: string, msgId: string, patch: Partial<Msg>) => void;
  appendToMsg: (convId: string, msgId: string, field: "content" | "reasoning", chunk: string) => void;
  deleteFrom: (convId: string, msgId: string) => void;

  setTheme: (t: "light" | "dark") => void;
  toggleSidebar: (v?: boolean) => void;
  setApiKey: (k: string) => void;
  importAll: (convs: Conv[]) => void;
  wipe: () => void;
}

const touch = (c: Conv): Conv => ({ ...c, updatedAt: Date.now() });

export const isFreeModel = (id: string) =>
  id === FREE_MODEL || /:free$/.test(id);

/* ── reprise de l'ancien stockage « fable » ─────────────────── */
const STORE_KEY = "ton-ia-v1";
const LEGACY_KEY = "fable-store-v1";

function adoptLegacy() {
  if (typeof window === "undefined") return;
  try {
    if (localStorage.getItem(STORE_KEY)) return;
    const old = localStorage.getItem(LEGACY_KEY);
    if (!old) return;
    localStorage.setItem(STORE_KEY, old);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* stockage indisponible */
  }
}
adoptLegacy();

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      convs: [],
      activeId: null,
      theme: "light",
      sidebarOpen: true,
      apiKey: "",

      createConv: (model) => {
        const c = newConv(model);
        set((s) => ({ convs: [c, ...s.convs], activeId: c.id }));
        return c.id;
      },

      selectConv: (id) => set({ activeId: id }),

      deleteConv: (id) =>
        set((s) => {
          const convs = s.convs.filter((c) => c.id !== id);
          const activeId =
            s.activeId === id ? (convs[0]?.id ?? null) : s.activeId;
          return { convs, activeId };
        }),

      renameConv: (id, title) =>
        set((s) => ({
          convs: s.convs.map((c) =>
            c.id === id ? { ...c, title: title.trim() || "Sans titre" } : c,
          ),
        })),

      duplicateConv: (id) =>
        set((s) => {
          const src = s.convs.find((c) => c.id === id);
          if (!src) return {};
          const copy: Conv = {
            ...src,
            id: uid(),
            title: `${src.title} (copie)`,
            messages: src.messages.map((m) => ({ ...m, id: uid() })),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          return { convs: [copy, ...s.convs], activeId: copy.id };
        }),

      patchConv: (id, patch) =>
        set((s) => ({
          convs: s.convs.map((c) => (c.id === id ? touch({ ...c, ...patch }) : c)),
        })),

      addMsg: (convId, msg) =>
        set((s) => ({
          convs: s.convs.map((c) => {
            if (c.id !== convId) return c;
            const title =
              c.messages.length === 0 && msg.role === "user"
                ? msg.content.slice(0, 60).replace(/\s+/g, " ").trim() || "Sans titre"
                : c.title;
            return touch({ ...c, title, messages: [...c.messages, msg] });
          }),
        })),

      patchMsg: (convId, msgId, patch) =>
        set((s) => ({
          convs: s.convs.map((c) =>
            c.id === convId
              ? touch({
                  ...c,
                  messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)),
                })
              : c,
          ),
        })),

      appendToMsg: (convId, msgId, field, chunk) =>
        set((s) => ({
          convs: s.convs.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === msgId
                      ? { ...m, [field]: (m[field] ?? "") + chunk }
                      : m,
                  ),
                }
              : c,
          ),
        })),

      deleteFrom: (convId, msgId) =>
        set((s) => ({
          convs: s.convs.map((c) => {
            if (c.id !== convId) return c;
            const idx = c.messages.findIndex((m) => m.id === msgId);
            if (idx < 0) return c;
            return touch({ ...c, messages: c.messages.slice(0, idx) });
          }),
        })),

      setTheme: (t) => set({ theme: t }),
      toggleSidebar: (v) => set((s) => ({ sidebarOpen: v ?? !s.sidebarOpen })),
      setApiKey: (k) => set({ apiKey: k.trim() }),

      importAll: (convs) =>
        set((s) => ({
          convs: [...convs, ...s.convs],
          activeId: convs[0]?.id ?? s.activeId,
        })),

      wipe: () => set({ convs: [], activeId: null }),
    }),
    {
      name: STORE_KEY,
      version: 3,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<State>;
        const convs = (state.convs ?? []).map((c) => {
          const presetId = c.presetId === "x10000" ? "custom" : c.presetId;
          return {
            ...c,
            presetId: presetId || DEFAULT_PRESET_ID,
            agentMode: c.agentMode ?? false,
            model:
              isFreeModel(c.model) || isKnownModel(c.model) ? c.model : FREE_MODEL,
          };
        });
        return { ...state, convs } as State;
      },
      partialize: (s) => ({
        convs: s.convs,
        activeId: s.activeId,
        theme: s.theme,
        sidebarOpen: s.sidebarOpen,
        apiKey: s.apiKey,
      }),
    },
  ),
);

export function useActive(): Conv | null {
  return useStore((s) => s.convs.find((c) => c.id === s.activeId) ?? null);
}
