import { factionOfRole, roleName, staysHome } from "./roles.ts";
import type {
  Bundle,
  ConflictItem,
  Fact,
  GameState,
  RoleId,
  TensionItem,
} from "./types.ts";

interface Tagged {
  fact: Fact;
  bundle: Bundle;
}

function listKey(ids: string[]): string {
  return [...ids].sort().join(",");
}

export function ironFacts(state: GameState): Fact[] {
  const facts: Fact[] = [];
  for (const death of state.deaths) {
    if (death.night == null) {
      if (death.role) {
        facts.push({ k: "role", who: death.playerId, role: death.role });
        facts.push({ k: "trueFaction", who: death.playerId, faction: factionOfRole(death.role) });
      }
      continue;
    }
    facts.push({ k: "dead", night: death.night, who: death.playerId });
    if (!death.cleaned && death.role) {
      facts.push({ k: "role", who: death.playerId, role: death.role });
      facts.push({ k: "trueFaction", who: death.playerId, faction: factionOfRole(death.role) });
    }
    if (!death.cleaned && (death.cause === "night-kill" || death.cause === "bodyguard")) {
      facts.push({ k: "killOutcome", night: death.night, who: death.playerId, outcome: "died" });
    }
    if (death.cleaned && death.cause === "night-kill") {
      facts.push({ k: "killOutcome", night: death.night, who: death.playerId, outcome: "died" });
    }
    if ((death.cause === "hunter" || death.cause === "veteran") && death.hostId) {
      facts.push({ k: "role", who: death.hostId, role: death.cause });
      facts.push({ k: "trueFaction", who: death.hostId, faction: "neutral" });
    }
    if (death.cause === "bodyguard" && death.role) {
      facts.push({ k: "role", who: death.playerId, role: "bodyguard" });
    }
  }
  for (const archive of state.archives) {
    const deadIds = new Set(
      state.deaths.filter((d) => d.night === archive.night).map((d) => d.playerId),
    );
    for (const id of archive.aliveAtStart) {
      if (!deadIds.has(id)) facts.push({ k: "alive", night: archive.night, who: id });
    }
  }
  for (const player of state.players) {
    if (!player.revealed || !player.role) continue;
    facts.push({ k: "role", who: player.id, role: player.role });
    facts.push({ k: "trueFaction", who: player.id, faction: player.faction });
    if (player.faction !== "evil" && staysHome(player.role)) {
      for (const archive of state.archives) {
        if (archive.aliveAtStart.includes(player.id)) facts.push({ k: "visits", night: archive.night, who: player.id, tos: [] });
      }
    }
  }
  return facts;
}

export function publicBundles(state: GameState): Bundle[] {
  const bundles: Bundle[] = [];
  for (const player of state.players) {
    if (player.testimonyNight > 0) {
      const stmts = (state.spoken[player.id] ?? []).filter((s) => s.night <= player.testimonyNight);
      bundles.push({
        id: `spoken:${player.id}`,
        title: `${player.seat}号的口供`,
        trusted: false,
        facts: stmts.flatMap((s) => s.facts),
      });
    }
  }
  bundles.push({ id: "iron", title: "铁证", trusted: true, facts: ironFacts(state) });
  return bundles;
}

export function findConflicts(bundles: Bundle[], nameOf: (id: string) => string): ConflictItem[] {
  const tagged: Tagged[] = bundles.flatMap((bundle) => bundle.facts.map((fact) => ({ fact, bundle })));
  const items: ConflictItem[] = [];
  const seen = new Set<string>();

  const clash = (a: Tagged, b: Tagged, reason: string) => {
    const pair = [a.bundle.id, b.bundle.id].sort().join("~");
    const key = `${pair}|${reason}`;
    if (seen.has(key)) return;
    seen.add(key);
    const [left, right] = a.bundle.title < b.bundle.title ? [a, b] : [b, a];
    items.push({
      id: key,
      leftTitle: left.bundle.title,
      rightTitle: right.bundle.title,
      reason,
    });
  };

  const visits = tagged.filter((t) => t.fact.k === "visits");
  const byVisit = new Map<string, Tagged[]>();
  for (const item of visits) {
    if (item.fact.k !== "visits") continue;
    const key = `${item.fact.night}:${item.fact.who}`;
    const list = byVisit.get(key) ?? [];
    list.push(item);
    byVisit.set(key, list);
  }
  for (const [key, group] of byVisit) {
    const night = key.split(":")[0] ?? "";
    const who = key.slice(night.length + 1);
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const fi = group[i]!;
        const fj = group[j]!;
        if (fi.fact.k !== "visits" || fj.fact.k !== "visits") continue;
        if (listKey(fi.fact.tos) !== listKey(fj.fact.tos)) {
          clash(fi, fj, `第${night}夜，${nameOf(who)}的去向对不上。`);
        }
      }
    }
  }

  const watches = tagged.filter((t) => t.fact.k === "watch");
  const byHouse = new Map<string, Tagged[]>();
  for (const item of watches) {
    if (item.fact.k !== "watch") continue;
    const key = `${item.fact.night}:${item.fact.house}`;
    const list = byHouse.get(key) ?? [];
    list.push(item);
    byHouse.set(key, list);
  }
  for (const [key, group] of byHouse) {
    const night = key.split(":")[0] ?? "";
    const house = key.slice(night.length + 1);
    const fullOf = (item: Tagged) => {
      if (item.fact.k !== "watch") return "";
      return listKey([...item.fact.visitors, item.fact.watcher]);
    };
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        if (fullOf(group[i]!) !== fullOf(group[j]!)) {
          clash(group[i]!, group[j]!, `第${night}夜，${nameOf(house)}门外的访客名单对不上。`);
        }
      }
    }
  }

  for (const watch of watches) {
    if (watch.fact.k !== "watch") continue;
    const full = new Set([...watch.fact.visitors, watch.fact.watcher]);
    for (const visit of visits) {
      if (visit.fact.k !== "visits") continue;
      if (visit.fact.night !== watch.fact.night) continue;
      const went = visit.fact.tos.includes(watch.fact.house);
      const listed = full.has(visit.fact.who);
      if (went !== listed) {
        clash(
          watch,
          visit,
          `第${watch.fact.night}夜，${nameOf(visit.fact.who)}是否到过${nameOf(watch.fact.house)}家，两份记录相反。`,
        );
      }
    }
  }

  clashGroup(
    tagged.filter((t) => t.fact.k === "appFaction"),
    (f) => (f.k === "appFaction" ? `${f.night ?? 0}|${f.who}` : ""),
    (f) => (f.k === "appFaction" ? f.faction : ""),
    (key) => `对${nameOf(key.split("|")[1]!)}的阵营判读不一致。`,
    clash,
  );
  clashGroup(
    tagged.filter((t) => t.fact.k === "appSus"),
    (f) => (f.k === "appSus" ? `${f.night ?? 0}|${f.who}` : ""),
    (f) => (f.k === "appSus" ? String(f.suspicious) : ""),
    (key) => `对${nameOf(key.split("|")[1]!)}是否可疑，两份审视不一致。`,
    clash,
  );
  clashGroup(
    tagged.filter((t) => t.fact.k === "role"),
    (f) => (f.k === "role" ? f.who : ""),
    (f) => (f.k === "role" ? f.role : ""),
    (who) => `${nameOf(who)}的真实身份出现了两种说法。`,
    clash,
  );
  clashGroup(
    tagged.filter((t) => t.fact.k === "trueFaction"),
    (f) => (f.k === "trueFaction" ? f.who : ""),
    (f) => (f.k === "trueFaction" ? f.faction : ""),
    (who) => `${nameOf(who)}的真实阵营出现了两种说法。`,
    clash,
  );
  clashGroup(
    tagged.filter((t) => t.fact.k === "killOutcome"),
    (f) => (f.k === "killOutcome" ? `${f.night}:${f.who}` : ""),
    (f) => (f.k === "killOutcome" ? f.outcome : ""),
    (key) => {
      const [night, who] = key.split(":");
      return `第${night}夜，夜袭是否落在${nameOf(who ?? "")}身上，说法相反。`;
    },
    clash,
  );
  clashGroup(
    tagged.filter((t) => t.fact.k === "controlled"),
    (f) => (f.k === "controlled" ? `${f.night}:${f.who}` : ""),
    (f) => (f.k === "controlled" ? String(f.value) : ""),
    (key) => {
      const [night, who] = key.split(":");
      return `第${night}夜，${nameOf(who ?? "")}究竟有没有被缠住，两份记录相反。`;
    },
    clash,
  );

  const dead = tagged.filter((t) => t.fact.k === "dead");
  const alive = tagged.filter((t) => t.fact.k === "alive");
  for (const d of dead) {
    if (d.fact.k !== "dead") continue;
    for (const a of alive) {
      if (a.fact.k !== "alive") continue;
      if (d.fact.night === a.fact.night && d.fact.who === a.fact.who) {
        clash(d, a, `第${d.fact.night}夜，${nameOf(d.fact.who)}被说成已死，但黎明时他还活着。`);
      }
    }
  }

  return items;
}

function clashGroup(
  group: Tagged[],
  keyOf: (fact: Fact) => string,
  valueOf: (fact: Fact) => string,
  reasonOf: (key: string) => string,
  clash: (a: Tagged, b: Tagged, reason: string) => void,
) {
  const buckets = new Map<string, Tagged[]>();
  for (const item of group) {
    const key = keyOf(item.fact);
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }
  for (const [key, list] of buckets) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (valueOf(list[i]!.fact) !== valueOf(list[j]!.fact)) {
          clash(list[i]!, list[j]!, reasonOf(key));
        }
      }
    }
  }
}

export function findTensions(bundles: Bundle[], nameOf: (id: string) => string): TensionItem[] {
  const facts = bundles.flatMap((b) => b.facts);
  const apparent = new Map<string, Set<string>>();
  const truth = new Map<string, Set<string>>();
  for (const fact of facts) {
    if (fact.k === "appFaction") {
      const set = apparent.get(fact.who) ?? new Set();
      set.add(fact.faction);
      apparent.set(fact.who, set);
    }
    if (fact.k === "trueFaction") {
      const set = truth.get(fact.who) ?? new Set();
      set.add(fact.faction);
      truth.set(fact.who, set);
    }
  }
  const items: TensionItem[] = [];
  for (const [who, apps] of apparent) {
    const trues = truth.get(who);
    if (!trues || apps.size !== 1 || trues.size !== 1) continue;
    const a = [...apps][0];
    const t = [...trues][0];
    if (a && t && a !== t) {
      items.push({
        id: `tension:${who}`,
        title: nameOf(who),
        reason: `有记录把${nameOf(who)}判读为${label(a)}，也有记录认定其真实阵营是${label(t)}。若两边都诚实，这符合教父或伪装者的规则；也可能有一份口供在撒谎。`,
      });
    }
  }
  return items;
}

function label(faction: string): string {
  if (faction === "town") return "善良";
  if (faction === "neutral") return "中立";
  return "邪恶";
}

export interface TallyRow {
  role: RoleId;
  name: string;
  deck: number;
  confirmed: number;
  claims: number;
  overflow: boolean;
}

export function deckTallies(state: GameState): TallyRow[] {
  const deck = new Map<RoleId, number>();
  for (const player of state.scenario.players) {
    deck.set(player.role, (deck.get(player.role) ?? 0) + 1);
  }
  const confirmed = new Map<RoleId, number>();
  const claims = new Map<RoleId, number>();
  for (const player of state.players) {
    if (player.revealed) {
      confirmed.set(player.role, (confirmed.get(player.role) ?? 0) + 1);
    } else if (player.testimonyNight > 0) {
      claims.set(player.claim, (claims.get(player.claim) ?? 0) + 1);
    }
  }
  const roles = new Set([...deck.keys(), ...confirmed.keys(), ...claims.keys()]);
  return [...roles].map((role) => {
    const d = deck.get(role) ?? 0;
    const c = confirmed.get(role) ?? 0;
    const k = claims.get(role) ?? 0;
    return {
      role,
      name: roleName(role),
      deck: d,
      confirmed: c,
      claims: k,
      overflow: c + k > d,
    };
  });
}

export function countEvilsInDeck(state: GameState): number {
  return state.scenario.players.filter((p) => factionOfRole(p.role) === "evil").length;
}
