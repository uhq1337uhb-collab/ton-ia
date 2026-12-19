# Ton Ia

Assistant de chat sans filtre, façon Claude.ai, propulsé par les modèles **gratuits** d'OpenRouter.
Next.js 15 + React 19 + Tailwind, export statique, aucune clé API embarquée : chaque utilisateur saisit la
sienne une fois, elle reste sur son appareil.

## Fonctionnalités

- Interface crème / terracotta, thème clair & sombre, responsive mobile.
- Preset **olliE** par défaut (Jailbreak), presets Neutre, Direct, Personnalisé.
- Streaming SSE direct, bouton Stop, régénération, copie, édition du prompt système.
- Sélecteur de modèles **gratuits uniquement** (`:free` et `openrouter/free`), repli automatique sur
  `openrouter/free` en cas de 402/404/429/503.
- Historique local (Zustand persist), export / import JSON, suppression.
- Polices auto-hébergées (aucun appel Google Fonts au lancement).

## Développement

```bash
npm install
npm run dev        # http://localhost:3311
npm run build      # export statique dans out/
```

Node 20+ recommandé.

## Application mobile (APK / IPA)

Le dossier `out/` est empaqueté avec Capacitor via GitHub Actions :

| Plateforme | Workflow | Artefact |
|---|---|---|
| Android | `.github/workflows/android.yml` | `TonIa-debug.apk` |
| iOS | `.github/workflows/ios.yml` | `TonIa-unsigned.ipa` |

### Installer l'APK

Télécharger `TonIa-debug.apk` dans l'artefact du workflow, puis l'ouvrir sur Android
(autoriser « Installer des applications inconnues »). Aucun compte ni Play Store requis.

### Installer l'IPA (sans compte développeur Apple payant)

L'IPA produit est **non signé**. Sur iPhone :

1. Installer **Sideloadly** sur le PC (Windows/macOS).
2. Brancher l'iPhone, glisser `TonIa-unsigned.ipa` dans Sideloadly.
3. Entrer son Apple ID gratuit ; Sideloadly signe et installe l'app.
4. Sur l'iPhone : Réglages → Général → VPN et gestion de l'appareil → faire confiance au certificat.
5. L'app expire après 7 jours avec un Apple ID gratuit ; relancer Sideloadly pour réinstaller.

L'app fonctionne à 100 % hors ligne pour l'interface ; seul le chat appelle OpenRouter (clé requise).

## Clé OpenRouter

Créer une clé gratuite sur https://openrouter.ai/keys puis la coller dans l'écran d'accueil de Ton Ia.
Elle est stockée dans le `localStorage` de l'appareil et envoyée uniquement à `openrouter.ai`.

## Structure

```
app/            pages, layout, styles
components/     Sidebar, Message, Composer, Markdown, KeyGate, ModelPicker, SettingsPanel
lib/            store Zustand, client OpenRouter, catalogue modèles gratuits, presets, prompt olliE
public/fonts/   polices woff2 auto-hébergées
android-reference/  manifeste Android de référence (l'APK est généré par Capacitor en CI)
.github/        workflows APK + IPA
```
