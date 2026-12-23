// Builds dist/: the server as one file (esbuild, so the image needs no node_modules), and
// dist/public: the page, its script (every area in it), its style (Tailwind) and the theme's fonts.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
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
    entryPoints: ["app/src/main.tsx"],
    platform: "browser",
    target: "es2022",
    minify: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    outfile: "dist/public/app.js",
  }),
]);
execFileSync(
  "npx",
  ["--no-install", "@tailwindcss/cli", "-i", "app/src/app.css", "-o", "dist/public/app.css", "--minify"],
  { stdio: "inherit" },
);
for (const file of ["index.html", "icon.svg"]) cpSync(`app/${file}`, `dist/public/${file}`);
const fonts = "node_modules/@sustenaut/theme/fonts";
for (const file of readdirSync(fonts)) cpSync(`${fonts}/${file}`, `dist/public/fonts/${file}`);
