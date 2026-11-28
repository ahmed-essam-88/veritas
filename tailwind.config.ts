import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { ink: "#14110f", paper: "#f6f1e7", rule: "#d9cfba", brand: "#8b1e1e", brandDark: "#5e1010", ok: "#1f6b4a", warn: "#a86a00", bad: "#9b1c1c", mute: "#6b645a" },
    fontFamily: { serif: ["Georgia","Cambria","Times New Roman","serif"], sans: ["system-ui","Segoe UI","Tahoma","Arial","sans-serif"] },
  } },
  plugins: [],
};
export default config;
