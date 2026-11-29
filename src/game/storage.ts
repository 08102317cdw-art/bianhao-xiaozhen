import type { GameState } from "./types.ts";

const KEY = "qingshi-gongduan-v1";

export interface SaveData {
  version: 1;
  completed: string[];
  tutorialDone: boolean;
  match: GameState | null;
}

export function emptySave(): SaveData {
  return { version: 1, completed: [], tutorialDone: false, match: null };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== 1) return emptySave();
    const match = parsed.match && isGame(parsed.match) ? parsed.match : null;
    return {
      version: 1,
      completed: Array.isArray(parsed.completed) ? parsed.completed.filter((id) => typeof id === "string") : [],
      tutorialDone: parsed.tutorialDone === true,
      match,
    };
  } catch {
    return emptySave();
  }
}

export function writeSave(data: SaveData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function isGame(value: GameState): boolean {
  return Boolean(value && value.scenario && Array.isArray(value.players) && value.players.length > 0 && value.phase);
}
