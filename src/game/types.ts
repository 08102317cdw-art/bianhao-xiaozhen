export type Faction = "town" | "neutral" | "evil";

export type RoleId =
  | "bellkeeper"
  | "roundsman"
  | "lookout"
  | "hunter"
  | "registrar"
  | "pathfinder"
  | "watcher"
  | "doctor"
  | "inspector"
  | "tracker"
  | "sheriff"
  | "medium"
  | "bodyguard"
  | "confirmer"
  | "swapper"
  | "journalist"
  | "bystander"
  | "veteran"
  | "bounty"
  | "scrambler"
  | "scapegoat"
  | "godfather"
  | "mafioso"
  | "janitor"
  | "consigliere"
  | "consort"
  | "disguiser";

export type IntentType =
  | "count"
  | "rendezvous"
  | "idle"
  | "lurk"
  | "watch"
  | "protect"
  | "inspect"
  | "track"
  | "sheriff"
  | "medium"
  | "guard"
  | "confirm"
  | "swap"
  | "journal"
  | "alert"
  | "bounty"
  | "kill"
  | "clean"
  | "block"
  | "consig"
  | "disguise";

export type DeathCause = "night-kill" | "hunter" | "veteran" | "bodyguard" | "execution";

export type KillOutcome = "stopped" | "none" | "died";

export type InvestigationFact =
  | { k: "doorCount"; night: number; house: string; total: number }
  | { k: "visits"; night: number; who: string; tos: string[] }
  | { k: "evilCount"; night: number; seats: string[]; total: number };

export type Fact =
  | InvestigationFact
  | { k: "visited"; night: number; who: string; to: string }
  | { k: "watch"; night: number; watcher: string; house: string; visitors: string[] }
  | { k: "sighting"; night: number; watcher: string; house: string; visitor?: string }
  | { k: "swap"; night: number; a: string; b: string }
  | { k: "appFaction"; who: string; faction: Faction; night?: number }
  | { k: "appSus"; who: string; suspicious: boolean; night?: number }
  | { k: "role"; who: string; role: RoleId }
  | { k: "trueFaction"; who: string; faction: Faction }
  | { k: "killOutcome"; night: number; who: string; outcome: KillOutcome }
  | { k: "controlled"; night: number; who: string; value: boolean }
  | { k: "dead"; night: number; who: string }
  | { k: "alive"; night: number; who: string };

export interface Statement {
  night: number;
  formatRole: RoleId;
  action?: SpeechKind["type"] | "intercept";
  text: string;
  facts: Fact[];
}

export type SpeechKind =
  | { type: "count"; house: string; others: number }
  | { type: "rendezvous"; target: string }
  | { type: "blocked"; intent: string }
  | { type: "idle" }
  | { type: "lurk" }
  | { type: "suppress" }
  | { type: "watch"; house: string; visitor?: string }
  | { type: "protect"; target: string; outcome: KillOutcome }
  | { type: "inspect"; target: string; faction: Faction }
  | { type: "track"; target: string; tos: string[] }
  | { type: "sheriff"; target: string; suspicious: boolean }
  | { type: "medium-none" }
  | { type: "medium-fail"; target: string }
  | { type: "medium"; target: string; role: RoleId }
  | { type: "guard"; target: string; intercepted: boolean }
  | { type: "confirm-idle" }
  | { type: "confirm"; target: string; role: RoleId }
  | { type: "swap"; a: string; b: string }
  | { type: "alert"; on: boolean; kills: string[] }
  | { type: "bounty"; target: string; faction: Faction; visited: boolean; visitedId?: string }
  | { type: "journal"; target: string; tos: string[] }
  | { type: "kill"; target: string }
  | { type: "clean"; target: string; result: "wiped" | "miss" | "exposed" }
  | { type: "block"; target: string; applied?: boolean }
  | { type: "consig"; target: string; role: RoleId }
  | { type: "disguise"; target: string; visited: boolean }
  | { type: "scrambler-true"; target: string };

export interface SpeechInput {
  night: number;
  actorId: string;
  formatRole: RoleId;
  kind: SpeechKind;
}

export type LieBody = Pick<SpeechInput, "formatRole" | "kind">;

export interface ScriptedAction {
  type: IntentType;
  targets?: string[];
}

export interface ScenarioPlayer {
  id: string;
  seat: number;
  name: string;
  role: RoleId;
  claim?: RoleId;
  mimic?: string;
  bounty?: string;
}

export interface TutorialStep {
  title: string;
  body: string;
  kind: "tap" | "inquire" | "execute";
  playerId?: string;
}

export interface Scenario {
  investigation?: "harbor" | "express" | "clocktower";
  dealMode?: "random" | "seeded";
  id: string;
  mode: "tutorial" | "campaign" | "skirmish";
  title: string;
  subtitle: string;
  briefing: string;
  inquiriesPerDay: number;
  seed: number;
  players: ScenarioPlayer[];
  scripts?: Record<string, ScriptedAction>;
  initialKillerId?: string;
  lies?: Record<string, LieBody>;
  tutorial?: TutorialStep[];
}

export interface DeathRecord {
  playerId: string;
  night: number | null;
  day: number;
  cause: DeathCause;
  cleaned: boolean;
  role?: RoleId;
  hostId?: string;
  guardedId?: string;
  lastWords?: string;
}

export type Mark = "none" | "suspect" | "trusted";

export interface PlayerState {
  id: string;
  seat: number;
  name: string;
  role: RoleId;
  faction: Faction;
  claim: RoleId;
  alive: boolean;
  revealed: boolean;
  testimonyNight: number;
  veteranCharges: number;
  confirmerUsed: boolean;
  lastProtect?: string;
  lastGuard?: string;
  mimicId?: string;
  bountyTarget?: string;
  died?: DeathRecord;
}

export interface NightArchive {
  night: number;
  singleVisit?: true;
  aliveAtStart: string[];
  killerId?: string | null;
  visits: { who: string; to: string }[];
  blocked: string[];
  deaths: { id: string; cause: DeathCause; cleaned: boolean; hostId?: string; guardedId?: string }[];
}

export type Phase = "dawn" | "inquiry" | "execution" | "reveal" | "ended";

export type Modal = "dawn" | "reveal" | "end" | null;

export interface LogEntry {
  kind: "dawn" | "inquiry" | "execution" | "spare" | "note";
  day: number;
  text: string;
  playerId?: string;
  testimony?: Statement[];
}

export interface GameState {
  scenario: Scenario;
  matchId: string;
  guidance?: "active" | "used";
  day: number;
  phase: Phase;
  modal: Modal;
  status: "playing" | "won" | "lost";
  endReason: string;
  inquiriesLeft: number;
  inquiredToday: string[];
  nightsResolved: number;
  killerId?: string | null;
  players: PlayerState[];
  archives: NightArchive[];
  investigations?: InvestigationFact[];
  truth: Record<string, Statement[]>;
  spoken: Record<string, Statement[]>;
  deaths: DeathRecord[];
  log: LogEntry[];
  dawnText: string;
  revealText: string;
  pendingNight: boolean;
  marks: Record<string, Mark>;
  guesses: Record<string, RoleId | null>;
  notes: Record<string, string>;
  tutorialStep: number;
  suppressKill: boolean;
}

export interface Bundle {
  id: string;
  title: string;
  trusted: boolean;
  facts: Fact[];
}

export interface ConflictItem {
  id: string;
  leftTitle: string;
  rightTitle: string;
  reason: string;
}

export interface TensionItem {
  id: string;
  title: string;
  reason: string;
}
