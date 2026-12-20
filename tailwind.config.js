/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        leaf: "#b9cabe",
        emerald: "#2d2e2b",
        canvas: "#ebf1ed",
        muted: "#50605a",
        line: "#b9cabe",
        ink: "#121212",
        slate: "#81938a",
      },
      borderRadius: { card: "22px" },
    },
  },
  plugins: [],
};
