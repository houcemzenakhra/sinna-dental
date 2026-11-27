import type { Config } from "tailwindcss";

// Sinna palette
// Main     : Teal  — clinical calm, hygiene, trust
// Accent   : Coral — healthy gums, warmth, calls to action
// Enhancer : Mint  — freshness / fluoride glow, highlights and focus
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#effcfa", 100: "#c9f6ee", 200: "#95ecdd", 300: "#58dac7",
          400: "#27bfad", 500: "#0fa394", 600: "#0a8379", 700: "#0d6962",
          800: "#10544f", 900: "#124643", 950: "#032a29",
        },
        coral: {
          50: "#fff3f1", 100: "#ffe4e0", 200: "#ffccc5", 300: "#ffa89c",
          400: "#ff7a6b", 500: "#f8553f", 600: "#e53a22", 700: "#c12d18",
          800: "#a02818", 900: "#84271b",
        },
        mint: {
          50: "#ecfffb", 100: "#cefff5", 200: "#a2ffed", 300: "#66fbe2",
          400: "#2aeccf", 500: "#08d2b8", 600: "#00a996",
        },
        ink: {
          50: "#f5f8f8", 100: "#e6eded", 200: "#cfdbdb", 300: "#a9bebe",
          400: "#7c9898", 500: "#5f7c7d", 600: "#4b6465", 700: "#3e5253",
          800: "#354546", 900: "#1d2a2b", 950: "#0f1a1b",
        },
        enamel: "#f7fbfa",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', "system-ui", "sans-serif"],
        arabic: ['"IBM Plex Sans Arabic"', "Tahoma", "sans-serif"],
      },
      borderRadius: { xl2: "1.25rem" },
      boxShadow: {
        glass: "0 8px 32px -8px rgba(13,105,98,0.18), inset 0 1px 0 rgba(255,255,255,0.6)",
        glow: "0 0 0 4px rgba(42,236,207,0.25)",
        lift: "0 20px 40px -20px rgba(13,105,98,0.35)",
      },
      keyframes: {
        floaty: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-12px)" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        blob: {
          "0%,100%": { transform: "translate(0,0) scale(1)" },
          "33%": { transform: "translate(30px,-40px) scale(1.1)" },
          "66%": { transform: "translate(-20px,20px) scale(0.95)" },
        },
        pulseRing: { "0%": { transform: "scale(.8)", opacity: ".7" }, "100%": { transform: "scale(2.2)", opacity: "0" } },
      },
      animation: {
        floaty: "floaty 6s ease-in-out infinite",
        shimmer: "shimmer 1.6s infinite",
        blob: "blob 18s ease-in-out infinite",
        pulseRing: "pulseRing 1.8s cubic-bezier(.2,.6,.4,1) infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
