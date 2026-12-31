import { defineConfig } from "vite";

export default defineConfig({
  base: "/desireli/",
  build: {
    target: "es2020",
    cssMinify: true,
    assetsInlineLimit: 4096,
  },
});
