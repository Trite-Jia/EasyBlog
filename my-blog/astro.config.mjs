import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import tailwind from "@tailwindcss/vite";
import math from "remark-math";
import katex from "rehype-katex";
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/vendor", { recursive: true });
copyFileSync(
  "node_modules/mermaid/dist/mermaid.min.js",
  "public/vendor/mermaid.min.js",
);
export default defineConfig({
  devToolbar: { enabled: false },
  site: process.env.SITE_URL || "https://trite-jia.github.io",
  base: process.env.BASE_PATH || "/",
  trailingSlash: "always",
  integrations: [mdx()],
  markdown: {
    remarkPlugins: [math],
    rehypePlugins: [katex],
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      wrap: false,
    },
  },
  vite: {
    plugins: [tailwind()],
    server: { watch: { ignored: ["**/public/vendor/**"] } },
  },
});
