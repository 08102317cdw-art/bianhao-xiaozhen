import { createGame } from "./game.ts";
import { factionOfRole } from "./roles.ts";
import type { RoleId, Scenario, ScenarioPlayer } from "./types.ts";

import { freshSeed, mulberry32, NAMES, shuffle } from "./deal.ts";

const TOWN: RoleId[] = ["watcher", "doctor", "inspector", "tracker", "sheriff", "medium", "bodyguard", "confirmer", "swapper", "journalist", "bystander", "registrar", "pathfinder"];
const NEUTRAL: RoleId[] = ["hunter", "veteran", "bounty", "scrambler", "scapegoat"];
const EXTRA_EVIL: RoleId[] = ["mafioso", "janitor", "consigliere", "consort", "disguiser"];

export interface CustomCaseDraft {
  title: string;
  seed: string;
  inquiries: number;
  roles: RoleId[];
}

export const customCaseLimits = { min: 4, max: 16 } as const;

export function defaultCustomCase(seed = freshSeed()): CustomCaseDraft {
  const scenario = createSkirmish(seed);
  return { title: "", seed: "", inquiries: scenario.inquiriesPerDay, roles: scenario.players.map((p) => p.role) };
}

export function customCaseError(draft: CustomCaseDraft): string {
  const { roles, inquiries, seed } = draft;
  if (roles.length < customCaseLimits.min || roles.length > customCaseLimits.max) return "名册需要 4 至 16 名角色。";
  const evil = roles.filter((role) => factionOfRole(role) === "evil").length;
  if (!evil) return "至少加入一名黑手党角色。";
  if (!roles.some((role) => factionOfRole(role) === "town")) return "至少加入一名善良角色。";
  if (evil * 2 >= roles.length) return "黑手党人数须少于其余角色总数。";
  if (seed && !/^\d{1,9}$/.test(seed)) return "请留空随机抽签，或输入 1 至 9 位数字复现对局。";
  if (!Number.isInteger(inquiries) || inquiries < 1 || inquiries > roles.length) return "请选择有效的每日问询次数。";
  return "";
}

export function createCustomCase(draft: CustomCaseDraft): Scenario {
  const error = customCaseError(draft);
  if (error) throw new RangeError(error);
  const seed = draft.seed ? Number(draft.seed) : freshSeed();
  const roles = shuffle(mulberry32(seed), draft.roles);
  const scenario = buildCase({
    id: `custom-${seed}-${draft.inquiries}-${draft.roles.join("-")}`,
    seed,
    title: draft.title.trim() || "自制案件",
    roles,
    inquiries: draft.inquiries,
  });
  return { ...scenario, dealMode: draft.seed ? "seeded" : "random", subtitle: draft.seed ? scenario.subtitle : `随机开局 · 每日问询 ${draft.inquiries} 次` };
}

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
  const roles: RoleId[] = ["mafioso"];
  while (roles.length < evilCount) roles.push(draw(rng, EXTRA_EVIL, roles));
  if (neutralCount) roles.push(pick(rng, NEUTRAL));
  roles.push("watcher");
  roles.push(rng() < 0.5 ? "inspector" : "tracker");
  while (roles.length < size) {
    const pool = rng() < 0.75 ? TOWN : NEUTRAL;
    roles.push(pick(rng, pool));
  }
  return buildCase({ id: `skirmish-${seed}`, seed, title: "自制案件", roles, inquiries: 2 + Math.floor(size / 3) }, rng);
}

function buildCase({ id, seed, title, roles, inquiries }: {
  id: string;
  seed: number;
  title: string;
  roles: RoleId[];
  inquiries: number;
}, rng = mulberry32(seed)): Scenario {
  const townRoles = roles.filter((r) => factionOfRole(r) === "town" && r !== "bystander");
  const players: ScenarioPlayer[] = roles.map((role, index) => {
    const player: ScenarioPlayer = {
      id: `s${index + 1}`,
      seat: index + 1,
      name: NAMES[index] ?? `镇民${index + 1}`,
      role,
    };
    if (factionOfRole(role) === "evil") player.claim = pick(rng, townRoles.length ? townRoles : ["watcher"]);
    return player;
  });
  return {
    id,
    mode: "skirmish",
    dealMode: "seeded",
    title,
    subtitle: `种子 ${seed} · 每日问询 ${inquiries} 次`,
    briefing: "角色按各自技能行动。你可以比对口供，处刑一人并核实其身份。黑手党人数追平其他阵营且你没有处刑机会时，本局失败。",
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
