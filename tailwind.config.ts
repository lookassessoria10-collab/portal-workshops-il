import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        il: {
          accent: "#b7dc18",
          accentDark: "#8fb000",
          gold: "#c9a46a",
          goldDark: "#8a633d",
          cream: "#f2ece3",
          warm: "#7b563a",
          black: "#111111",
          graphite: "#2b2b2b",
          paper: "#fbfaf8",
          line: "#dedbd5",
          mist: "#f3f3ee"
        }
      },
      fontFamily: {
        sans: ["Arial", "Helvetica Neue", "Helvetica", "sans-serif"]
      },
      // Cantos mais generosos, no espírito do liquid glass (afeta só a aparência).
      borderRadius: {
        md: "0.875rem",
        lg: "1.375rem"
      },
      boxShadow: {
        panel: "0 1px 0 rgba(255, 255, 255, 0.85) inset, 0 24px 60px -28px rgba(70, 45, 20, 0.35), 0 2px 6px -2px rgba(70, 45, 20, 0.12)"
      }
    }
  },
  plugins: []
};

export default config;
