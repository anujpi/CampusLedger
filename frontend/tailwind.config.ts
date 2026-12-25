import type { Config } from "tailwindcss";

// Token values live in src/index.css as HSL triplets.
const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;
const pair = (name: string) => ({ DEFAULT: token(name), foreground: token(`${name}-foreground`) });
const tint = (name: string) => ({ DEFAULT: token(name), bg: token(`${name}-bg`) });

export default {
  darkMode: "media",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Mukta", "system-ui", "sans-serif"],
        display: ['"Baloo 2"', "Mukta", "system-ui", "sans-serif"],
      },
      fontSize: {
        xs: ["0.8125rem", "1.45"],
        sm: ["0.9375rem", "1.5"],
        base: ["1rem", "1.55"],
        lg: ["1.125rem", "1.45"],
        xl: ["1.375rem", "1.3"],
        "2xl": ["1.75rem", "1.2"],
        "3xl": ["2.25rem", "1.15"],
      },
      borderRadius: { sm: "4px", md: "6px", lg: "10px" },
      colors: {
        background: token("background"),
        foreground: token("foreground"),
        card: { DEFAULT: token("card"), foreground: token("foreground") },
        muted: { DEFAULT: token("muted"), foreground: token("muted-foreground") },
        border: token("border"),
        input: token("input"),
        ring: token("info"),
        primary: { ...pair("primary"), hover: token("primary") },
        cover: { ...pair("cover"), muted: token("cover-muted") },
        haldi: pair("haldi"),
        paid: tint("paid"),
        pending: tint("pending"),
        late: { ...tint("late"), foreground: token("late-foreground") },
        destructive: { ...tint("late"), foreground: token("late-foreground") },
        info: tint("info"),
      },
    },
  },
} satisfies Config;
