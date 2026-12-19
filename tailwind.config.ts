import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        elev: "var(--elev)",
        side: "var(--side)",
        "side-2": "var(--side-2)",
        ink: "var(--ink)",
        "ink-2": "var(--ink-2)",
        dim: "var(--dim)",
        line: "var(--line)",
        accent: "var(--accent)",
        "accent-soft": "var(--accent-soft)",
        bubble: "var(--user-bubble)",
      },
      fontFamily: {
        serif: ['"Newsreader"', "Georgia", "serif"],
        sans: ['"Instrument Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      maxWidth: {
        prose72: "46rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(20,15,10,.04), 0 8px 28px -12px rgba(20,15,10,.12)",
        composer: "0 2px 6px rgba(20,15,10,.04), 0 14px 40px -18px rgba(20,15,10,.22)",
      },
      keyframes: {
        rise: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fade: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        pop: {
          "0%": { opacity: "0", transform: "scale(.97) translateY(4px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        pulseDot: {
          "0%, 100%": { opacity: "0.25", transform: "scale(.8)" },
          "50%": { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        rise: "rise .2s cubic-bezier(.2,.8,.2,1)",
        fade: "fade .2s ease-out",
        pop: "pop .16s cubic-bezier(.2,.8,.2,1)",
        pulseDot: "pulseDot 1.1s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
