type GameStorage = Pick<Storage, "getItem" | "setItem">;

interface AstrocadeApi {
  getAsset(id: string): { url: string } | undefined;
  getUserGameState(): Promise<{ state: unknown; success?: boolean }>;
  saveUserGameState(state: Record<string, string>): Promise<unknown>;
}

export type AstrocadeWindow = Window & {
  lib?: AstrocadeApi;
};

let platformStorage: GameStorage | undefined;

export function gameStorage(): GameStorage | null {
  try {
    return platformStorage ?? globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function platformAsset(id: string): string {
  return (window as AstrocadeWindow).lib?.getAsset(id)?.url ?? "";
}

export async function connectPlatformStorage(api?: AstrocadeApi) {
  let values: Record<string, string> = {};
  let connected = false;
  let saving = false;
  let changed = false;
  if (api) {
    let timer: number | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => { timer = window.setTimeout(reject, 3500); });
      const { state, success } = await Promise.race([api.getUserGameState(), timeout]);
      connected = success !== false;
      if (state && typeof state === "object") {
        values = Object.fromEntries(Object.entries(state).filter((entry) => typeof entry[1] === "string"));
      }
    } catch {
      // 访客或暂时离线时，仍可游玩并在本次打开期间保留进度。
    } finally {
      window.clearTimeout(timer);
    }
  }
  async function save() {
    if (!api || !connected || saving) return;
    saving = true;
    try {
      while (changed) {
        changed = false;
        await api.saveUserGameState({ ...values });
      }
    } catch {
      // 保留待保存的数据，下一次有修改时再提交。
      changed = true;
    } finally {
      saving = false;
    }
  }
  platformStorage = {
    getItem: (key) => values[key] ?? null,
    setItem(key, value) {
      if (values[key] === value) return;
      values[key] = value;
      changed = true;
      void save();
    },
  };
}
