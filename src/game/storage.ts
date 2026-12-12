import { investigations } from "./investigation.ts";
import { memberRole, normalizeKillerScenario } from "./killer.ts";
import { gameStorage } from "../platform.ts";
import { reissueDisguise } from "./night.ts";
import { nightRandom } from "./deal.ts";
import { speak } from "./speech.ts";
import { factionLabel, roleClaim, roleName, ROLE_ORDER } from "./roles.ts";
import { campaign, scenarioById } from "./scenarios.ts";
import { customCaseLimits, type CustomCaseDraft } from "./skirmish.ts";
import type { GameState, Statement } from "./types.ts";

const KEY = "qingshi-gongduan-v1";

export interface SaveData {
  version: 1;
  completed: string[];
  tutorialDone: boolean;
  assistedClears?: string[];
  match: GameState | null;
  customCase?: CustomCaseDraft;
}

export function emptySave(): SaveData {
  return { version: 1, completed: [], tutorialDone: false, match: null };
}

export function clearedForProgress(save: SaveData, id: string): boolean {
  return (id === "tutorial" ? save.tutorialDone : save.completed.includes(id))
    || (save.assistedClears?.includes(id) ?? false);
}

export function saveWithMatch(save: SaveData, game: GameState): SaveData {
  const next = { ...save, match: game.status === "playing" ? game : null };
  const { id, mode } = game.scenario;
  if (game.status !== "won" || mode === "skirmish") return next;
  if (game.guidance) {
    if (clearedForProgress(save, id)) return next;
    return { ...next, assistedClears: [...(save.assistedClears ?? []), id] };
  }
  if (id === "tutorial") next.tutorialDone = true;
  if (!save.completed.includes(id)) next.completed = [...save.completed, id];
  return next;
}

export function loadSave(): SaveData {
  try {
    const raw = gameStorage()?.getItem(KEY);
    if (!raw) return emptySave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== 1) return emptySave();
    const match = parsed.match && isGame(parsed.match) ? upgradeHonorableClaims(upgradeMatch(parsed.match)) : null;
    if (match) limitUnheardSightings(match);
    if (match && !match.scenario.dealMode) {
      const template = scenarioById(match.scenario.id);
      match.scenario = { ...match.scenario, dealMode: "random", scripts: undefined, lies: undefined, tutorial: template?.tutorial };
      if (template?.tutorial) match.tutorialStep = match.log.some((entry) => entry.kind === "inquiry") ? 2 : 0;
    }
    const savedDraft = parsed.customCase;
    const draft = savedDraft && Array.isArray(savedDraft.roles) ? { ...savedDraft, roles: savedDraft.roles.map(memberRole) } : undefined;
    return {
      version: 1,
      completed: Array.isArray(parsed.completed) ? parsed.completed.filter((id) => typeof id === "string") : [],
      tutorialDone: parsed.tutorialDone === true,
      assistedClears: Array.isArray(parsed.assistedClears) ? parsed.assistedClears.filter((id) => typeof id === "string") : [],
      match,
      customCase: isCustomCase(draft) ? draft : undefined,
    };
  } catch {
    return emptySave();
  }
}

export function writeSave(data: SaveData): void {
  gameStorage()?.setItem(KEY, JSON.stringify(data));
}

function isGame(value: GameState): boolean {
  return Boolean(value && value.scenario && Array.isArray(value.players) && value.players.length > 0 && value.phase);
}

function limitUnheardSightings(match: GameState) {
  const nameOf = (id: string) => {
    const player = match.players.find((p) => p.id === id);
    return player ? `${player.seat}号` : id;
  };
  for (const player of match.players) {
    for (const book of [match.truth, match.spoken]) {
      const statements = book[player.id] ?? [];
      for (const [index, statement] of statements.entries()) {
        if (statement.night <= player.testimonyNight) continue;
        const old = statement.facts.find((f) => f.k === "watch");
        if (!old) continue;
        // 只从这份旧口供原来点名的人里抽取。假证词也只使用自己的内容。
        const draw = nightRandom(match.scenario.seed, old.night, player.seat, 4)();
        const visitor = old.visitors[Math.floor(draw * old.visitors.length)];
        statements[index] = speak({ actorId: player.id, night: old.night, formatRole: statement.formatRole,
          kind: { type: "watch", house: old.house, visitor } }, nameOf);
      }
    }
  }
}

function upgradeMatch(match: GameState): GameState {
  const ready = ensureMatchId(match);
  if (ready.killerId !== undefined) return ready;
  const scenario = normalizeKillerScenario(match.scenario);
  const lastNight = match.archives.at(-1);
  const duringNight = match.players.filter((person) => lastNight?.aliveAtStart.includes(person.id) && person.faction === "evil");
  const killerId = duringNight.find((person) => person.role === "godfather")?.id
    ?? duringNight.sort((a, b) => a.seat - b.seat)[0]?.id ?? null;
  const players = match.players.map((person) => ({ ...person, role: memberRole(person.role), claim: memberRole(person.claim) }));
  const deaths = match.deaths.map((death) => ({ ...death, role: death.role && memberRole(death.role), lastWords: undefined }));
  const upgradeStatements = (book: Record<string, Statement[]>) => Object.fromEntries(
    Object.entries(book).map(([id, statements]) => [id, statements.map((stmt) => ({
      ...stmt,
      formatRole: memberRole(stmt.formatRole),
      text: stmt.text.replace(/(是|：|为)教父/g, "$1党徒"),
      facts: stmt.facts.map((fact) => {
        if (fact.k === "role") return { ...fact, role: memberRole(fact.role) };
        if (fact.k === "appFaction" || fact.k === "appSus") return { ...fact, night: fact.night ?? stmt.night };
        return fact;
      }),
    }))]),
  );
  const log = match.log.map((entry) => {
    if (entry.kind !== "execution") return entry;
    const person = players.find((player) => player.id === entry.playerId);
    if (!person) return entry;
    return { ...entry, text: `${person.seat}号 · ${roleName(person.role)} · ${factionLabel(person.faction)}` };
  });
  return {
    ...ready, scenario, killerId, players, deaths, log,
    truth: upgradeStatements(match.truth), spoken: upgradeStatements(match.spoken),
    revealText: match.modal === "reveal" ? log.filter((entry) => entry.kind === "execution").at(-1)?.text ?? "" : match.revealText,
  };
}

function ensureMatchId(match: GameState): GameState {
  if (typeof match.matchId === "string" && match.matchId) return match;
  return {
    ...match,
    matchId: `legacy-${match.scenario.id}-${match.day}-${match.nightsResolved}-${match.log.length}`,
  };
}

function upgradeHonorableClaims(game: GameState): GameState {
  const fakes = new Set(game.players.filter((player) => player.claim !== roleClaim(player.role, player.claim)).map((player) => player.id));
  const confirmed = game.players.filter((player) => player.role === "bystander" && player.testimonyNight > 0 && !player.revealed);
  if (!fakes.size && !confirmed.length) return game;
  const authored = game.scenario.mode === "campaign" ? campaign.find((level) => level.id === game.scenario.id) : undefined;
  const players = game.players.map((player) => {
    if (confirmed.includes(player)) return { ...player, revealed: true };
    if (!fakes.has(player.id)) return player;
    const currentClaim = authored?.players.find((spec) => spec.id === player.id)?.claim;
    return { ...player, claim: roleClaim(player.role, currentClaim ?? player.claim) };
  });
  if (!fakes.size) return { ...game, players };
  const scenario = {
    ...game.scenario,
    briefing: authored?.briefing ?? game.scenario.briefing,
    lies: { ...game.scenario.lies, ...authored?.lies },
    players: game.scenario.players.map((spec) => {
      if (!fakes.has(spec.id)) return spec;
      return { ...spec, claim: players.find((player) => player.id === spec.id)?.claim };
    }),
  };
  const spoken = { ...game.spoken };
  for (const player of players) {
    if (fakes.has(player.id)) spoken[player.id] = reissueDisguise(player, scenario, players, game.archives);
  }
  const log = game.log.map((entry) => {
    if (entry.kind !== "inquiry" || !entry.playerId || !fakes.has(entry.playerId)) return entry;
    const person = players.find((player) => player.id === entry.playerId)!;
    const lines = spoken[person.id]?.filter((statement) => statement.night <= entry.day).map((statement) => statement.text) ?? [];
    return { ...entry, testimony: undefined, text: [`${person.name}自称${roleName(person.claim)}。`, ...lines].join("\n") };
  });
  return { ...game, scenario, players, spoken, log };
}

function isCustomCase(value: CustomCaseDraft | undefined): value is CustomCaseDraft {
  return !!value && typeof value.title === "string" && typeof value.seed === "string"
    && (value.investigation === undefined || Object.hasOwn(investigations, value.investigation))
    && Number.isInteger(value.inquiries) && Array.isArray(value.roles)
    && value.roles.length >= customCaseLimits.min && value.roles.length <= customCaseLimits.max
    && value.roles.every((role) => ROLE_ORDER.includes(role));
}
