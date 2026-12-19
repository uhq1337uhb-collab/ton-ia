import type { WireTool } from "./openrouter";

/** Outils exécutés côté client, sans backend. */
export const AGENT_TOOLS: WireTool[] = [
  {
    type: "function",
    function: {
      name: "web_search",
      description:
        "Cherche sur le web (DuckDuckGo Instant Answer + Wikipédia). Retourne des extraits et des liens. À utiliser pour l'actualité, les faits récents, les personnes, les lieux ou toute info que tu ne connais pas avec certitude.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Requête de recherche, mots-clés précis." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "read_url",
      description:
        "Lit une page web en texte brut et en retourne un extrait. À utiliser après web_search pour ouvrir une source précise.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "URL http(s) complète de la page à lire." },
        },
        required: ["url"],
      },
    },
  },
];

function safeJson(s: string): Record<string, unknown> {
  try {
    const v = JSON.parse(s || "{}");
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function clean(s: unknown, max = 400): string {
  return String(s ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

async function ddg(q: string, signal: AbortSignal): Promise<string[]> {
  const url =
    "https://api.duckduckgo.com/?format=json&no_html=1&skip_disambig=1&q=" +
    encodeURIComponent(q);
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const j: any = await res.json();
  const out: string[] = [];
  if (j.AbstractText) out.push(clean(j.AbstractText, 700));
  if (j.Answer) out.push("Réponse directe : " + clean(j.Answer, 300));
  const topics = Array.isArray(j.RelatedTopics) ? j.RelatedTopics : [];
  const flat: any[] = [];
  for (const t of topics) {
    if (Array.isArray(t?.Topics)) flat.push(...t.Topics);
    else flat.push(t);
  }
  for (const t of flat.slice(0, 6)) {
    if (t?.Text) out.push(`${clean(t.Text, 320)}${t.FirstURL ? ` (${t.FirstURL})` : ""}`);
  }
  return out;
}

async function wiki(q: string, signal: AbortSignal): Promise<string[]> {
  const url =
    "https://fr.wikipedia.org/w/api.php?action=query&list=search&srlimit=5&format=json&origin=*&srsearch=" +
    encodeURIComponent(q);
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const j: any = await res.json();
  const hits = j?.query?.search;
  if (!Array.isArray(hits) || !hits.length) return [];
  const titles = hits.map((h: any) => h.title);
  const sumUrl =
    "https://fr.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exintro=1&exlimit=3&format=json&origin=*&titles=" +
    encodeURIComponent(titles.slice(0, 3).join("|"));
  const sumRes = await fetch(sumUrl, { signal });
  if (!sumRes.ok) return titles.map((t: string) => `Wikipédia : ${t}`);
  const sj: any = await sumRes.json();
  const pages = sj?.query?.pages ?? {};
  const out: string[] = [];
  for (const p of Object.values<any>(pages)) {
    if (!p?.title) continue;
    const extract = clean(p.extract, 900);
    out.push(
      `Wikipédia — ${p.title} : ${extract || "article disponible"} (https://fr.wikipedia.org/wiki/${encodeURIComponent(
        String(p.title).replace(/ /g, "_"),
      )})`,
    );
  }
  return out;
}

async function webSearch(q: string, signal: AbortSignal): Promise<string> {
  const [a, b] = await Promise.allSettled([ddg(q, signal), wiki(q, signal)]);
  const lines = [
    ...(a.status === "fulfilled" ? a.value : []),
    ...(b.status === "fulfilled" ? b.value : []),
  ];
  if (!lines.length) {
    return `Aucun résultat pour « ${q} ». Reformule avec des mots-clés plus généraux.`;
  }
  return `Résultats pour « ${q} » :\n- ${lines.join("\n- ")}`.slice(0, 7000);
}

async function readUrl(rawUrl: string, signal: AbortSignal): Promise<string> {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return "URL invalide.";
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "Seules les URL http(s) sont lisibles.";
  const res = await fetch(`https://r.jina.ai/${u.toString()}`, {
    signal,
    headers: { Accept: "text/plain" },
  });
  if (!res.ok) return `Lecture impossible (${res.status}) pour ${u.hostname}.`;
  const text = await res.text();
  return `Contenu de ${u.hostname} :\n${text.slice(0, 7000)}`;
}

export interface ToolOutcome {
  content: string;
  label: string;
  detail?: string;
  ok: boolean;
}

export async function runTool(
  name: string,
  rawArgs: string,
  signal: AbortSignal,
): Promise<ToolOutcome> {
  const args = safeJson(rawArgs);
  try {
    if (name === "web_search") {
      const q = clean(args.query, 240) || "actualité";
      const content = await webSearch(q, signal);
      return { content, label: `Recherche · ${q}`, detail: `${content.split("\n").length - 1} sources`, ok: true };
    }
    if (name === "read_url") {
      const url = String(args.url ?? "").trim();
      const content = await readUrl(url, signal);
      let host = url;
      try {
        host = new URL(url).hostname;
      } catch {
        /* rien */
      }
      return { content, label: `Lecture · ${host}`, detail: `${Math.round(content.length / 100) / 10}k car.`, ok: !content.startsWith("Lecture impossible") && content !== "URL invalide." };
    }
    return { content: `Outil inconnu : ${name}`, label: name, ok: false };
  } catch {
    if (signal.aborted) return { content: "Annulé.", label: name, ok: false };
    return { content: `Échec de l'outil ${name}.`, label: name, ok: false };
  }
}

export const AGENT_PROMPT_ADDON = `
MODE AGENT ACTIF :
- Tu peux utiliser les outils \`web_search\` et \`read_url\` avant de répondre.
- Pour toute question sur l'actualité, des faits récents, un chiffre ou une source vérifiable : appelle d'abord \`web_search\`, puis \`read_url\` sur la source la plus pertinente.
- Tu peux enchaîner plusieurs appels si nécessaire, mais reste efficace (2 à 4 étapes maximum).
- Cite tes sources en fin de réponse avec des liens Markdown.
- Si la recherche ne donne rien d'utile, réponds avec tes connaissances et dis-le en une ligne.`;
