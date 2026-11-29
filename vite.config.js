import { defineConfig } from "vite";

// base: "./" makes the production build path-portable (works from a subfolder on
// GitHub Pages, Netlify, Vercel, S3, etc. without rewriting asset URLs).
export default defineConfig({
  base: "./",
  // let a temporary Cloudflare tunnel (*.trycloudflare.com) reach `vite preview`
  // so the site can be opened on other devices
  preview: { allowedHosts: [".trycloudflare.com"] },
  build: {
    target: "es2020",
    outDir: "dist",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
    // two pages: the portfolio journey + the work-experience treasure map
    rollupOptions: {
      input: {
        main: "index.html",
        experience: "experience.html",
        workfolio: "workfolio.html",
        illustrations: "illustrations.html",
        uiux: "uiux.html",
        gamedesign: "gamedesign.html",
        gameasset: "gameasset.html",
      },
    },
  },
});
