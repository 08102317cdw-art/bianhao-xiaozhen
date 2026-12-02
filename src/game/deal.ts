import { factionOfRole } from "./roles.ts";
import type { RoleId, Scenario, ScenarioPlayer } from "./types.ts";

export const NAMES = ["沈照", "周晚棠", "许三槐", "林溪", "顾长石", "叶知秋", "曹小满", "方砚", "韩灯", "裴渡", "宋迟", "吴麦", "冯桥", "白露衡", "罗盏", "郑闻", "何夕", "陈朴", "苏晚", "江澄", "秦纸", "孟归", "陆沉香", "丁禾", "高桥", "尹霜"];

export function freshSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] % 1000000000;
}

export function shuffle<T>(rng: () => number, list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = a;
  }
  return copy;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function nightRandom(seed: number, night: number, seat: number, stream = 0) {
  return mulberry32(seed ^ Math.imul(night, 0x9e3779b1) ^ Math.imul(seat, 0x85ebca6b) ^ Math.imul(stream, 0xc2b2ae35));
}

export function caseTemplate(id: string, title: string, subtitle: string, briefing: string, inquiriesPerDay: number, roles: RoleId[]): Scenario {
  return { id, title, subtitle, briefing, inquiriesPerDay, mode: id === "tutorial" ? "tutorial" : "campaign",
    seed: 0, dealMode: "random", players: roles.map((role, i) => ({ role, id: `s${i + 1}`, seat: i + 1, name: NAMES[i]! })) };
}

export function dealScenario(source: Scenario, seed: number): Scenario {
  const rng = mulberry32(seed);
  const roles = shuffle(rng, source.players.map((p) => p.role).sort());
  const names = shuffle(rng, source.players.map((p) => p.name).sort());
  const players: ScenarioPlayer[] = roles.map((role, i) => ({ id: `s${i + 1}`, seat: i + 1, name: names[i]!, role }));
  const covers = players.filter((p) => factionOfRole(p.role) === "town" && p.role !== "bystander");
  for (const person of players) {
    if (factionOfRole(person.role) === "evil") {
      const cover = covers[Math.floor(rng() * covers.length)];
      person.claim = cover?.role ?? "watcher";
      if (person.role === "disguiser") person.mimic = cover?.id;
    }
    if (person.role === "bounty") {
      const others = players.filter((p) => p.id !== person.id);
      person.bounty = others[Math.floor(rng() * others.length)]?.id;
    }
  }
  return { ...source, seed, players, scripts: undefined, lies: undefined, initialKillerId: undefined };
}
