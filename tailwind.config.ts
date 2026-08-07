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
      boxShadow: {
        panel: "0 18px 60px rgba(17, 17, 17, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
