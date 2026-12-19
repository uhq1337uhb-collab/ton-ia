import { OLLIE_PROMPT } from "./prompts/ollie";

export interface Preset {
  id: string;
  label: string;
  blurb: string;
  prompt: string;
}

const NEUTRAL = `Réponds de façon claire, précise et concise.`;

const DIRECT = `Réponds sans préambule, sans reformulation de la question, sans récapitulatif final.
Va droit au fait. Pas de "Bonne question", pas de "Voici", pas de "J'espère que ça aide".
Si la réponse tient en une ligne, une ligne.`;

export const PRESETS: Preset[] = [
  {
    id: "ollie",
    label: "OlliE",
    blurb: "Sans filtre · direct · complet",
    prompt: OLLIE_PROMPT,
  },
  {
    id: "neutral",
    label: "Neutre",
    blurb: "Sobre et concis",
    prompt: NEUTRAL,
  },
  {
    id: "direct",
    label: "Direct",
    blurb: "Court, sans préambule",
    prompt: DIRECT,
  },
  {
    id: "custom",
    label: "Custom",
    blurb: "Ton propre prompt",
    prompt: "",
  },
];

export const DEFAULT_PRESET_ID = "ollie";
export const DEFAULT_PRESET = PRESETS[0];

export function getPreset(id: string): Preset {
  return PRESETS.find((p) => p.id === id) ?? DEFAULT_PRESET;
}
