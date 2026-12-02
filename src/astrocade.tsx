import { createRoot, type Root } from "react-dom/client";
import App from "./App.tsx";
import { connectPlatformStorage, type AstrocadeWindow } from "./platform.ts";
import "./styles.css";

declare global {
  interface Window {
    run?: (mode: "play" | "edit") => Promise<void>;
  }
}

let root: Root | undefined;
let currentRun = 0;

// 两章单人推理共用网页入口的界面和游戏引擎。
async function run(mode: "play" | "edit") {
  const run = ++currentRun;
  const target = document.getElementById("root");
  if (!target) return;
  root?.unmount();
  root = undefined;
  await connectPlatformStorage(mode === "play" ? (window as AstrocadeWindow).lib : undefined);
  if (run !== currentRun) return;
  root = createRoot(target);
  root.render(mode === "edit" ? <><p role="status">章节预览 · 切换到游玩模式开始调查</p><div inert><App /></div></> : <App />);
}

window.run = run;
