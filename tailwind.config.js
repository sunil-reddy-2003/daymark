/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        leaf: "#CDFF9B",
        emerald: "#203D43",
        canvas: "#F6F8F4",
        muted: "#75858A",
        line: "#E4EAE5",
      },
      borderRadius: { card: "22px" },
    },
  },
  plugins: [],
};
