import { createGame } from "./game.ts";
import { factionOfRole } from "./roles.ts";
import type { RoleId, Scenario, ScenarioPlayer } from "./types.ts";

const NAMES = ["沈照", "周晚棠", "许三槐", "林溪", "顾长石", "叶知秋", "曹小满", "方砚", "韩灯", "裴渡", "宋迟", "吴麦", "冯桥", "白露衡", "罗盏", "郑闻", "何夕", "陈朴", "苏晚", "江澄", "秦纸", "孟归", "陆沉香", "丁禾", "高桥", "尹霜"];

const TOWN: RoleId[] = ["watcher", "doctor", "inspector", "tracker", "sheriff", "medium", "bodyguard", "confirmer", "swapper", "journalist", "bystander"];
const NEUTRAL: RoleId[] = ["veteran", "bounty", "scrambler", "scapegoat"];
const EXTRA_EVIL: RoleId[] = ["mafioso", "janitor", "consigliere", "consort", "disguiser"];

export function createSkirmish(seed: number): Scenario {
  for (let i = 0; i < 40; i++) {
    const scenario = buildSkirmish((seed + i * 97) >>> 0);
    const game = createGame(scenario);
    const livingTown = game.players.filter((p) => p.alive && p.faction === "town").length;
    if (game.status === "playing" && livingTown >= 2) return scenario;
  }
  return buildSkirmish(seed >>> 0);
}

function buildSkirmish(seed: number): Scenario {
  const rng = mulberry32(seed);
  const size = 5 + Math.floor(rng() * 3);
  const evilCount = size >= 7 ? 2 : 1;
  const neutralCount = size >= 6 ? 1 : 0;
  const roles: RoleId[] = ["godfather"];
  while (roles.length < evilCount) roles.push(draw(rng, EXTRA_EVIL, roles));
  if (neutralCount) roles.push(pick(rng, NEUTRAL));
  roles.push("watcher");
  roles.push(rng() < 0.5 ? "inspector" : "tracker");
  while (roles.length < size) {
    const pool = rng() < 0.75 ? TOWN : NEUTRAL;
    roles.push(pick(rng, pool));
  }
  const names = shuffle(rng, NAMES).slice(0, size);
  const townRoles = roles.filter((r) => factionOfRole(r) === "town");
  const players: ScenarioPlayer[] = roles.map((role, index) => {
    const player: ScenarioPlayer = {
      id: `s${index + 1}`,
      seat: index + 1,
      name: names[index] ?? `镇民${index + 1}`,
      role,
    };
    if (factionOfRole(role) === "evil") player.claim = pick(rng, townRoles.length ? townRoles : ["bystander"]);
    return player;
  });
  const inquiries = size <= 5 ? 3 : size === 6 ? 3 : 4;
  return {
    id: `skirmish-${seed}`,
    mode: "skirmish",
    title: "自由夜巡",
    subtitle: `种子 ${seed}`,
    briefing: `这一局按镇规自行行动，没有案情特批。夜帮咬座次最前的存活良民；净尸人处理同一个目标；绊脚人缠座次最前的、夜里会出门的良民；良民按座次轮询选择目标。\n\n种子 ${seed}。同一枚种子的名册与行动完全相同。自由夜巡不保证唯一解，处决会公开真实身份。问询每晚有限。夜帮人数不少于其余活人时，你输掉。`,
    inquiriesPerDay: inquiries,
    seed,
    players,
  };
}

function draw(rng: () => number, pool: RoleId[], used: RoleId[]): RoleId {
  const open = pool.filter((r) => !used.includes(r));
  return pick(rng, open.length ? open : pool);
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)] ?? list[0]!;
}

function shuffle<T>(rng: () => number, list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = a;
  }
  return copy;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
