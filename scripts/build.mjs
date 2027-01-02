// Builds dist/: the server as one file (esbuild, so the image needs no node_modules), and
// dist/public: the page, its script (every area in it), its style (Tailwind) and the theme's fonts.
import { execFileSync } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { build } from "esbuild";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/public/fonts", { recursive: true });
const shared = { bundle: true, format: "esm", logLevel: "warning" };
await Promise.all([
  build({
    ...shared,
    entryPoints: ["server/src/main.ts"],
    platform: "node",
    target: "node22",
    outfile: "dist/server.mjs",
  }),
  build({
    ...shared,
    // What an area loads only when it needs it (the Network's drawing) is a file of its own.
    entryPoints: { app: "app/src/main.tsx" },
    splitting: true,
    chunkNames: "chunks/[name]-[hash]",
    platform: "browser",
    target: "es2022",
    minify: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    outdir: "dist/public",
  }),
  build({
    ...shared,
    format: "iife",
    entryPoints: ["app/src/early.ts"],
    platform: "browser",
    target: "es2022",
    minify: true,
    outfile: "dist/public/early.js",
  }),
]);
execFileSync(
  "npx",
  ["--no-install", "@tailwindcss/cli", "-i", "app/src/app.css", "-o", "dist/public/app.css", "--minify"],
  { stdio: "inherit" },
);
// The theme's dark colours follow the device. The switch (packages/frame/src/theme.ts) sets data-theme to have
// either on any device, so the same colours are written once more under it, from the theme's tokens.
const tokens = JSON.parse(readFileSync("node_modules/@sustenaut/theme/tokens.json", "utf8"));
const own = (theme) => {
  const colours = Object.keys(tokens.dark).map((name) => {
    const property = name.startsWith("shadow-") ? `--${name}-value` : `--${name}`; // as theme.css names them
    return `${property}:${tokens[theme][name][0]}`;
  });
  return `:root[data-theme="${theme}"]{color-scheme:${theme};${colours.join(";")}}\n`;
};
appendFileSync("dist/public/app.css", `\n:root{color-scheme:light dark}\n${own("light")}${own("dark")}`);
for (const file of ["index.html", "icon.svg"]) cpSync(`app/${file}`, `dist/public/${file}`);
const fonts = "node_modules/@sustenaut/theme/fonts";
for (const file of readdirSync(fonts)) cpSync(`${fonts}/${file}`, `dist/public/fonts/${file}`);
