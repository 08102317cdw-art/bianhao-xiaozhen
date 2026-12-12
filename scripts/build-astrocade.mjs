import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { build } from "vite";

const outDir = resolve("dist/astrocade");
await build({
  configFile: false,
  mode: "astrocade",
  resolve: { alias: { "@town/i18n": resolve("src/ui/i18n") } },
  plugins: [react({ jsxImportSource: "@town/i18n" })],
  publicDir: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir,
    lib: { entry: "src/astrocade.tsx", formats: ["es"], fileName: () => "game.js", cssFileName: "game" },
  },
});

const css = await readFile(resolve(outDir, "game.css"), "utf8");
await writeFile(resolve(outDir, "index.html"), `<!doctype html>
<html lang="zh-Hans">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>奇案小镇</title>
  <style>${css}</style>
</head>
<body><div id="root"></div><script type="module" src="./game.js"></script></body>
</html>
`);
await writeFile(resolve(outDir, "game_config.json"), "{}\n");
await writeFile(resolve(outDir, "asset_map.json"), await readFile(new URL("./astrocade-assets.json", import.meta.url)));
await writeFile(resolve(outDir, "README.md"), `# 奇案小镇

原创中文单人推理游戏，包含教学和五章四十案。调查死亡通报，
上门问询并回看夜间足迹，从真假交错的口供中找出黑手党。

平台从 index.html 加载页面，由 game.js 注册游玩入口。asset_map.json
保留平台素材索引，五章新插画、肖像和配乐随构建打包。游戏进度通过 Astrocade 的玩家存档接口保存。
`);
