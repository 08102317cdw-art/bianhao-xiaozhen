import type { DeathCause, PlayerState } from "./types.ts";

const KEY = "bianhao-xiaozhen:level-stats";

export interface LevelRecord {
  games: number;
  wins: number;
  streak: number;
}

interface StatsFile {
  levels: Record<string, LevelRecord>;
  seen: string[];
}

type StatsStorage = Pick<Storage, "getItem" | "setItem">;

function emptyRecord(): LevelRecord {
  return { games: 0, wins: 0, streak: 0 };
}

function whole(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function readLevelStats(storage: StatsStorage | null = defaultStorage()): Record<string, LevelRecord> {
  return readFile(storage).levels;
}

export function recordLevelResult(
  levelId: string,
  won: boolean,
  matchId: string,
  storage: StatsStorage | null = defaultStorage(),
): LevelRecord {
  const file = readFile(storage);
  const current = file.levels[levelId] ?? emptyRecord();
  if (!matchId || file.seen.includes(matchId)) return current;
  const next: LevelRecord = {
    games: current.games + 1,
    wins: current.wins + (won ? 1 : 0),
    streak: won ? current.streak + 1 : 0,
  };
  file.levels[levelId] = next;
  file.seen = [...file.seen, matchId].slice(-120);
  writeFile(storage, file);
  return next;
}

export function formatWinRate(record: LevelRecord): string {
  if (record.games <= 0) return "0.00%";
  return `${(100 * record.wins / record.games).toFixed(2)}%`;
}

export function isCleanWin(deaths: { playerId: string; cause: DeathCause }[], players: Pick<PlayerState, "id" | "faction">[]): boolean {
  return deaths.every((death) => {
    if (death.cause !== "execution") return true;
    const person = players.find((player) => player.id === death.playerId);
    return person?.faction === "evil";
  });
}

export function victoryMessage(clean: boolean): string {
  return clean ? "你获胜了，而且没有处刑错任何人！" : "你获胜了。";
}

export function victoryRemark(record: LevelRecord, clean: boolean): string {
  if (!clean) {
    return record.streak >= 2 ? "虽然冤枉过好人，连胜还是保住了。" : "有人被冤枉了，好在黑手党已经出局。";
  }
  if (record.streak >= 3) return "连着几局都没有冤枉人。";
  if (record.games > 1 && record.wins === record.games) return "这一关目前还没输过。";
  return "这一刀落得很准。";
}

function defaultStorage(): StatsStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readFile(storage: StatsStorage | null): StatsFile {
  if (!storage) return { levels: {}, seen: [] };
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return { levels: {}, seen: [] };
    const parsed = JSON.parse(raw) as Partial<StatsFile> | null;
    const levels: Record<string, LevelRecord> = {};
    const source = parsed?.levels;
    if (source && typeof source === "object") {
      for (const [id, value] of Object.entries(source)) {
        if (!value || typeof value !== "object") continue;
        const games = whole((value as LevelRecord).games);
        const wins = Math.min(games, whole((value as LevelRecord).wins));
        levels[id] = { games, wins, streak: Math.min(wins, whole((value as LevelRecord).streak)) };
      }
    }
    const seen = Array.isArray(parsed?.seen) ? parsed.seen.filter((id): id is string => typeof id === "string") : [];
    return { levels, seen };
  } catch {
    return { levels: {}, seen: [] };
  }
}

function writeFile(storage: StatsStorage | null, file: StatsFile) {
  if (!storage) return;
  try {
    storage.setItem(KEY, JSON.stringify(file));
  } catch {
    // The in-memory result still shows on this victory screen.
  }
}
