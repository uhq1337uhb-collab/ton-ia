import type { ModelInfo } from "./types";

const M = (
  id: string,
  name: string,
  ctx: number,
  group: string,
  note?: string,
): ModelInfo => ({ id, name, ctx, prompt: 0, completion: 0, group, note });

export const GROUPS = ["Gratuit", "Premium", "Code", "Vision"] as const;

/** Modèles à 0 $/M sur OpenRouter. Le routeur gratuit sert de repli. */
export const CURATED: ModelInfo[] = [
  M("openrouter/free", "Routeur gratuit", 200_000, "Gratuit", "auto · rapide · repli"),
  M("z-ai/glm-5.3:free", "GLM 5.3", 1_048_576, "Gratuit", "rapide"),
  M("nvidia/nemotron-3-ultra-550b-a55b:free", "Nemotron 3 Ultra", 1_000_000, "Gratuit"),
  M("nvidia/nemotron-3.5-lightning:free", "Nemotron 3.5 Lightning", 1_000_000, "Gratuit", "ultra rapide"),
  M("google/gemma-4-31b-it:free", "Gemma 4 31B", 262_144, "Gratuit"),
  M("google/gemma-4-26b-a4b-it:free", "Gemma 4 26B A4B", 262_144, "Gratuit"),
  M("recursive/flint-v1.1:free", "Flint 1.1", 262_144, "Gratuit"),
  M("qwen/qwen3-coder-next:free", "Qwen3 Coder Next", 262_144, "Code"),
  M("nvidia/nemotron-3.5-super-vl:free", "Nemotron 3.5 Super VL", 1_000_000, "Vision"),
  M("anthropic/claude-fable-5.2", "Claude Fable 5.2", 1_000_000, "Premium", "crédits requis · repli gratuit"),
];

export const FREE_MODEL = "openrouter/free";
export const DEFAULT_MODEL = FREE_MODEL;
export const PREMIUM_MODEL = "anthropic/claude-fable-5.2";

/** Vrai si le modèle est dans la sélection (gratuit ou premium assumé). */
export function isKnownModel(id: string): boolean {
  return CURATED.some((m) => m.id === id);
}

export function findModel(id: string): ModelInfo | undefined {
  return CURATED.find((m) => m.id === id);
}

export function modelLabel(id: string): string {
  const found = findModel(id);
  if (found) return found.name;
  const base = id.split("/").pop() ?? id;
  return base.replace(/:free$/, "").replace(/[-_]/g, " ");
}

export function fmtCtx(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

export function fmtPrice(p: number): string {
  if (p === 0) return "gratuit";
  return `$${p < 1 ? p.toFixed(2) : p.toFixed(0)}`;
}

export function groupModels(list: ModelInfo[]): Record<string, ModelInfo[]> {
  const out: Record<string, ModelInfo[]> = {};
  for (const g of GROUPS) out[g] = [];
  for (const m of list) {
    if (!out[m.group]) out[m.group] = [];
    out[m.group].push(m);
  }
  return out;
}

/** Devine un groupe lisible pour un modèle gratuit renvoyé par le catalogue. */
export function freeGroup(id: string, modality = ""): string {
  const s = `${id} ${modality}`.toLowerCase();
  if (/coder|code|devstral|qwen3-coder/.test(s)) return "Code";
  if (/vision|image|vl\b|multimodal/.test(s)) return "Vision";
  return "Gratuit";
}

let catalogCache: ModelInfo[] | null = null;

/** Catalogue live OpenRouter, filtré sur les modèles réellement gratuits. */
export async function fetchFreeModels(): Promise<ModelInfo[]> {
  if (catalogCache) return catalogCache;
  const res = await fetch("https://openrouter.ai/api/v1/models");
  if (!res.ok) throw new Error("Catalogue OpenRouter indisponible.");
  const raw = (await res.json()) as {
    data?: Array<{
      id: string;
      name?: string;
      context_length?: number;
      pricing?: { prompt?: string; completion?: string };
      architecture?: { modality?: string; input_modalities?: string[] };
    }>;
  };
  const list = (raw.data ?? [])
    .filter((m) => m.pricing?.prompt === "0" && m.pricing?.completion === "0")
    .map((m) =>
      M(
        m.id,
        (m.name ?? m.id).replace(/\s*\(free\)\s*/i, "").trim(),
        m.context_length ?? 0,
        freeGroup(m.id, m.architecture?.modality ?? ""),
      ),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  catalogCache = list;
  return list;
}

export function mergeModels(live: ModelInfo[]): ModelInfo[] {
  const seen = new Set<string>();
  const out: ModelInfo[] = [];
  for (const m of [...CURATED, ...live]) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    out.push(m);
  }
  return out;
}
