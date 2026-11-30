import { memberRole, normalizeKillerScenario } from "./killer.ts";
import { reissueDisguise } from "./night.ts";
import { factionLabel, roleClaim, roleName, ROLE_ORDER } from "./roles.ts";
import { campaign } from "./scenarios.ts";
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
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== 1) return emptySave();
    const match = parsed.match && isGame(parsed.match) ? upgradeHonorableClaims(upgradeMatch(parsed.match)) : null;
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
  localStorage.setItem(KEY, JSON.stringify(data));
}

function isGame(value: GameState): boolean {
  return Boolean(value && value.scenario && Array.isArray(value.players) && value.players.length > 0 && value.phase);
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
  const fakes = new Set(game.players.filter((player) => player.claim === "bystander" && player.role !== "bystander").map((player) => player.id));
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
    return { ...entry, text: [`${person.name}自称${roleName(person.claim)}。`, ...lines].join("\n") };
  });
  return { ...game, scenario, players, spoken, log };
}

function isCustomCase(value: CustomCaseDraft | undefined): value is CustomCaseDraft {
  return !!value && typeof value.title === "string" && typeof value.seed === "string"
    && Number.isInteger(value.inquiries) && Array.isArray(value.roles)
    && value.roles.length >= customCaseLimits.min && value.roles.length <= customCaseLimits.max
    && value.roles.every((role) => ROLE_ORDER.includes(role));
}
