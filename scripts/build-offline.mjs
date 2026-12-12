// Vite library mode embeds the audio banks, portraits and scenic artwork as
// data URLs. Keep this optional export independent of the normal web bundles.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

const result = await build({
  configFile: false,
  resolve: { alias: { "@town/i18n": resolve("src/ui/i18n") } },
  plugins: [react({ jsxImportSource: "@town/i18n" })],
  publicDir: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    write: false,
    lib: { entry: "src/main.tsx", formats: ["es"], fileName: () => "game.js", cssFileName: "game" },
  },
});
const output = Array.isArray(result) ? result[0].output : result.output;
const script = output.find(file => file.fileName === "game.js")?.code;
const style = output.find(file => file.fileName === "game.css")?.source;
if (output.length !== 2 || !script || !style) throw Error("Offline build requires one JS bundle and one stylesheet.");

const icon = await readFile("public/favicon.svg", "base64");
const html = (await readFile("index.html", "utf8"))
  .replace("./favicon.svg", "data:image/svg+xml;base64," + icon)
  .replace("</head>", () => `<style>${style}</style></head>`)
  .replace('<script type="module" src="/src/main.tsx"></script>',
    () => `<script type="module">${script.replace(/<\/script/gi, "<\\/script")}</script>`);
await mkdir("dist", {recursive: true});
await writeFile("dist/numbered-town.html", html);
console.log("Offline game saved to dist/numbered-town.html");
