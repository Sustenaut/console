// Builds dist/ with the frame's build: the server as one file, and the page beside it with every area in it.
import { buildApp } from "@sustenaut/frame/build";

await buildApp({
  server: "server/src/main.ts",
  page: "app/src/main.tsx",
  style: "app/src/app.css",
  files: ["app/index.html", "app/icon.svg"],
});
