/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#F8F7F3",
        beige: "#E9E5DC",
        mist: "#DCE8E8",
        sage: "#DDE5D8",
        ink: "#343B38",
        muted: "#777777",
        line: "#EAE8E2",
        accent: "#9A6B4F",
        accentdark: "#7C5339",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ['"Playfair Display"', "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 10px 30px rgba(52,59,56,0.08)",
        card: "0 2px 10px rgba(52,59,56,0.06)",
      },
    },
  },
  plugins: [],
};
