import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "rgb(var(--color-primary-rgb) / <alpha-value>)",
          foreground: "rgb(var(--color-primary-foreground-rgb) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "rgb(var(--color-accent-rgb) / <alpha-value>)",
          foreground: "rgb(var(--color-accent-foreground-rgb) / <alpha-value>)",
        },
        surface: {
          DEFAULT: "rgb(var(--color-surface-rgb) / <alpha-value>)",
          muted: "rgb(var(--color-surface-muted-rgb) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "rgb(var(--color-ink-rgb) / <alpha-value>)",
          muted: "rgb(var(--color-ink-muted-rgb) / <alpha-value>)",
        },
        success: "rgb(var(--color-success-rgb) / <alpha-value>)",
        warning: "rgb(var(--color-warning-rgb) / <alpha-value>)",
        danger: "rgb(var(--color-danger-rgb) / <alpha-value>)",
        border: "rgb(var(--color-border-rgb) / <alpha-value>)",
        brand: {
          50: "#F0FDF4",
          100: "#DCFCE7",
          200: "#BBF7D0",
          300: "#86EFAC",
          400: "#34D399",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
          800: "#065F46",
          900: "#064E3B",
          950: "#042A20",
        },
        amberAccent: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          400: "#FBBF24",
          500: "#F59E0B",
          600: "#D97706",
        },
        sage: {
          50: "#F4F8F6",
          100: "#E6F0EB",
          200: "#CDE1D7",
          300: "#A4C6B6",
        },
      },
      borderRadius: {
        DEFAULT: "0.5rem",
      },
      fontFamily: {
        // Atkinson Hyperlegible everywhere (body + headings): purpose-built
        // for low-vision/older readers. Verdana fallback per gov guidance.
        sans: ['"Atkinson Hyperlegible"', "var(--font-atkinson)", "Verdana", "system-ui", "sans-serif"],
        display: ['"Atkinson Hyperlegible"', "var(--font-atkinson)", "Verdana", "system-ui", "sans-serif"],
        serif: ['"Atkinson Hyperlegible"', "var(--font-atkinson)", "Verdana", "system-ui", "sans-serif"],
        editorial: ['"Atkinson Hyperlegible"', "var(--font-atkinson)", "Verdana", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "monospace"],
      },
      animation: {
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "ping-slow": "ping 2.5s cubic-bezier(0, 0, 0.2, 1) infinite",
        "float-subtle": "float 5s ease-in-out infinite",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
