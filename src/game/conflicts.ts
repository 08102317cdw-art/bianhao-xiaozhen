import { factionOfRole, roleName, staysHome, ROLE_ORDER } from "./roles.ts";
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

export function ironFacts(state: GameState): Fact[] {
  const facts: Fact[] = [...(state.investigations ?? [])];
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
      if (!death.cleaned || death.cause === "hunter") facts.push({ k: "visited", night: death.night, who: death.playerId, to: death.hostId });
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

export function findConflicts(bundles: Bundle[], nameOf: (id: string) => string, archives: GameState["archives"] = []): ConflictItem[] {
  const tagged: Tagged[] = bundles.flatMap((bundle) => bundle.facts.map((fact) => ({ fact, bundle })));
  const items: ConflictItem[] = [];
  const seen = new Set<string>();

  const clash = (a: Pick<Tagged, "bundle">, b: Pick<Tagged, "bundle">, reason: string) => {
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

  const legacyNights = new Set(archives.filter((a) => !a.singleVisit).map((a) => a.night));
  type Route = { item: Tagged; night: number; who: string; tos: string[]; complete: boolean };
  const routes: Route[] = [];
  const doorLists: { item: Tagged; night: number; house: string; present: string[] }[] = [];
  for (const item of tagged) {
    const f = item.fact;
    if (f.k === "visits") {
      routes.push({ item, night: f.night, who: f.who, tos: f.tos, complete: true });
    } else if (f.k === "visited") {
      routes.push({ item, night: f.night, who: f.who, tos: [f.to], complete: !legacyNights.has(f.night) });
    } else if (f.k === "sighting" || f.k === "watch") {
      const named = f.k === "watch" ? f.visitors : f.visitor ? [f.visitor] : [];
      const present = [f.watcher, ...named];
      for (const who of present) {
        routes.push({ item, night: f.night, who, tos: [f.house], complete: !legacyNights.has(f.night) });
      }
      // 只有无人来访的口供及旧版完整名单，才排除未被点名的人。
      if (f.k === "watch" || !named.length) doorLists.push({ item, night: f.night, house: f.house, present });
    }
  }
  const counts = tagged.filter(item => item.fact.k === "doorCount");
  for (const item of counts) {
    const count = item.fact;
    if (count.k !== "doorCount") continue;
    for (const door of doorLists) {
      if (door.house === count.house && door.night === count.night && door.present.length !== count.total)
        clash(item, door.item, `第${count.night}夜，${nameOf(count.house)}家的访客人数对不上。`);
    }
    // 每一份证词可以同时证明证人和他认出的访客到场。仅在两份口供本身已互斥时提示冲突。
    const atDoor = routes.filter(route => route.night === count.night && route.tos.includes(count.house));
    const witnessVisits = atDoor.filter(route => route.item.bundle.id === item.bundle.id).map(route => route.who);
    const byWitness = new Map<Bundle, Set<string>>();
    for (const route of atDoor) {
      const bundle = route.item.bundle;
      if (bundle.id === item.bundle.id) continue;
      const present = byWitness.get(bundle) ?? new Set(witnessVisits);
      present.add(route.who);
      byWitness.set(bundle, present);
      if (present.size > count.total) clash(item, route.item, `第${count.night}夜，${nameOf(count.house)}家的访客人数对不上。`);
    }
    for (const other of counts) {
      const f = other.fact;
      if (f.k === "doorCount" && f.house === count.house && f.night === count.night && f.total !== count.total)
        clash(item, other, `第${count.night}夜，${nameOf(count.house)}家的访客人数对不上。`);
    }
  }
  const byPerson = new Map<string, Route[]>();
  for (const route of routes) {
    const { item, night, who, tos } = route;
    const key = `${night}:${who}`;
    const others = byPerson.get(key) ?? [];
    for (const other of others) {
      const disagrees = route.complete && other.tos.some((to) => !tos.includes(to))
        || other.complete && tos.some((to) => !other.tos.includes(to));
      if (disagrees) clash(item, other.item, `第${night}夜，${nameOf(who)}的去向对不上。`);
    }
    others.push(route);
    byPerson.set(key, others);
    for (const door of doorLists) {
      if (door.night === night && tos.includes(door.house) && !door.present.includes(who)) {
        clash(item, door.item, `第${night}夜，${nameOf(who)}是否到过${nameOf(door.house)}家，两份记录相反。`);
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

  // 点名人数只约束真实阵营。逐份口供与铁证合并，不能把不同证人的猜测拼成定论。
  for (const item of tagged) {
    const count = item.fact;
    if (count.k !== "evilCount") continue;
    for (const bundle of bundles) {
      if (bundle === item.bundle) continue;
      const evil = new Set<string>();
      const others = new Set<string>();
      for (const fact of [...item.bundle.facts, ...bundle.facts]) {
        if (fact.k !== "role" && fact.k !== "trueFaction") continue;
        if (!count.seats.includes(fact.who)) continue;
        const faction = fact.k === "role" ? factionOfRole(fact.role) : fact.faction;
        (faction === "evil" ? evil : others).add(fact.who);
      }
      if (evil.size > count.total || others.size > count.seats.length - count.total) {
        clash(item, { bundle }, `第${count.night}夜，真实阵营与钟楼点名人数不符。`);
      }
    }
  }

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
  return ROLE_ORDER.filter((role) => roles.has(role)).map((role) => {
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
