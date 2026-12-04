import { factionLabel, roleName } from "./roles.ts";
import type { DeathRecord, Fact, PlayerState, SpeechInput, Statement } from "./types.ts";

export function speak(input: SpeechInput, nameOf: (id: string) => string): Statement {
  const { night, actorId, formatRole, kind } = input;
  const n = `第${night}夜`;
  const facts: Fact[] = [];
  const nm = nameOf;
  const visit = (id: string) => `[${nm(id)}]`;

  const visits = (tos: string[]) => {
    facts.push({ k: "visits", night, who: actorId, tos });
  };
  const controlled = (who: string, value: boolean) => {
    facts.push({ k: "controlled", night, who, value });
  };

  let text = "";

  switch (kind.type) {
    case "count": {
      visits([kind.house]);
      controlled(actorId, false);
      facts.push({ k: "doorCount", night, house: kind.house, total: kind.others + 1 });
      text = `${n}，我守在${visit(kind.house)}门外。除我以外，有${kind.others}人来过。`;
      break;
    }
    case "rendezvous": {
      visits([kind.target]);
      controlled(actorId, false);
      text = `${n}，我去${visit(kind.target)}接应。`;
      break;
    }
    case "blocked": {
      visits([]);
      controlled(actorId, true);
      const extra = kind.intent ? `${kind.intent}。` : "";
      text = `${n} 被拦住。${extra}`;
      break;
    }
    case "idle": {
      visits([]);
      controlled(actorId, false);
      text = `${n}，我整晚没出门，没有访问任何人。`;
      break;
    }
    case "lurk": {
      visits([]);
      controlled(actorId, false);
      text = `${n} 潜伏`;
      break;
    }
    case "suppress": {
      visits([]);
      controlled(actorId, false);
      text = `${n} 按兵不动`;
      break;
    }
    case "watch": {
      visits([kind.house]);
      controlled(actorId, false);
      const visitor = kind.visitor === actorId ? undefined : kind.visitor;
      facts.push({ k: "sighting", night, watcher: actorId, house: kind.house, visitor });
      const seen = visitor ? `我认出了${nm(visitor)}。` : "除我之外，无人上门。";
      text = `${n}，我守在${visit(kind.house)}门外。${seen}`;
      break;
    }
    case "protect": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "killOutcome", night, who: kind.target, outcome: kind.outcome });
      if (kind.outcome === "stopped") {
        text = `${n}，我护理${visit(kind.target)}，为这个人挡住夜袭。`;
      } else if (kind.outcome === "died") {
        text = `${n}，我去护理${visit(kind.target)}，但夜袭还是落在这个人身上。`;
      } else {
        text = `${n}，我护理${visit(kind.target)}。我照看的这个人没有遭到夜袭。`;
      }
      break;
    }
    case "inspect": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "appFaction", night, who: kind.target, faction: kind.faction });
      text = `${n}，我查了${visit(kind.target)}。在我的查验中，这个人显示为${factionLabel(kind.faction)}。`;
      break;
    }
    case "track":
    case "journal": {
      visits([kind.target]);
      controlled(actorId, false);
      const tos = kind.tos.slice(0, 1);
      facts.push({ k: "visits", night, who: kind.target, tos });
      text = kind.type === "track"
        ? `${n}，我跟踪${visit(kind.target)}。我看到的去向是：${destPhrase(tos, nm)}。`
        : `${n}，我采访了${visit(kind.target)}。我打听到的当晚去向是：${destPhrase(tos, nm)}。`;
      break;
    }
    case "sheriff": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "appSus", night, who: kind.target, suspicious: kind.suspicious });
      text = `${n}，我查访了${visit(kind.target)}。这个人在我当晚的判读中${kind.suspicious ? "可疑" : "不可疑"}。`;
      break;
    }
    case "medium-none": {
      visits([]);
      controlled(actorId, false);
      text = `${n} 没有死者`;
      break;
    }
    case "medium-fail": {
      visits([kind.target]);
      controlled(actorId, false);
      text = `${n} ${nm(kind.target)}还活着`;
      break;
    }
    case "medium": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "role", who: kind.target, role: kind.role });
      text = `${n}，我调查了死者${visit(kind.target)}。查明的真实身份是${roleName(kind.role)}。`;
      break;
    }
    case "guard": {
      visits([kind.target]);
      controlled(actorId, false);
      text = kind.intercepted ? `${n} 替${visit(kind.target)}挡刀` : `${n} 保护${visit(kind.target)}`;
      break;
    }
    case "confirm-idle": {
      visits([]);
      controlled(actorId, false);
      text = `${n} 按兵未动`;
      break;
    }
    case "confirm": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "role", who: kind.target, role: kind.role });
      text = `${n}，我验明了${visit(kind.target)}的身份。此人的真实身份是${roleName(kind.role)}。`;
      break;
    }
    case "swap": {
      visits([kind.a]);
      controlled(actorId, false);
      facts.push({ k: "swap", night, a: kind.a, b: kind.b });
      text = `${n}，我到${visit(kind.a)}办理换门，把这户和${nm(kind.b)}的门牌对调了。`;
      break;
    }
    case "alert": {
      visits([]);
      controlled(actorId, false);
      if (kind.on) {
        for (const id of kind.kills) facts.push({ k: "dead", night, who: id });
        const tail = kind.kills.length ? kind.kills.map(nm).join("、") + "来访，被我击中。" : "没有人来访。";
        text = `${n}，我在家警戒。${tail}`;
      } else {
        text = `${n} 没有警戒`;
      }
      break;
    }
    case "bounty": {
      const destination = kind.visitedId ?? kind.target;
      visits(kind.visited ? [destination] : []);
      controlled(actorId, false);
      facts.push({ k: "trueFaction", who: kind.target, faction: kind.faction });
      const door = kind.visited ? "上门" : "留家";
      text = kind.visited && destination !== kind.target
        ? `契约对象是${nm(kind.target)}，真实阵营：${factionLabel(kind.faction)}。${n}，我抵达了${visit(destination)}。`
        : `契约${kind.visited ? visit(kind.target) : nm(kind.target)}，真实阵营：${factionLabel(kind.faction)}。${n} ${door}`;
      break;
    }
    case "kill": {
      visits([kind.target]);
      controlled(actorId, false);
      text = `${n} 夜袭${visit(kind.target)}`;
      break;
    }
    case "clean": {
      visits([kind.target]);
      controlled(actorId, false);
      if (kind.result === "wiped") {
        text = `${n} 清理${visit(kind.target)}，被抹去`;
      } else if (kind.result === "exposed") {
        text = `${n} 清理${visit(kind.target)}，没抹掉`;
      } else {
        text = `${n} 清理${visit(kind.target)}，对方没死`;
      }
      break;
    }
    case "block": {
      visits([kind.target]);
      controlled(actorId, false);
      if (kind.applied !== false) controlled(kind.target, true);
      text = kind.applied === false ? `${n} 试图拦截${visit(kind.target)}，对方已行动` : `${n} 拦住${visit(kind.target)}`;
      break;
    }
    case "consig": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "role", who: kind.target, role: kind.role });
      text = `${n} 摸清${visit(kind.target)}：${roleName(kind.role)}`;
      break;
    }
    case "disguise": {
      visits(kind.visited ? [kind.target] : []);
      controlled(actorId, false);
      text = kind.visited ? `${n} 对照${visit(kind.target)}` : `${n} 维持伪装`;
      break;
    }
    case "scrambler-true": {
      visits([]);
      controlled(actorId, false);
      text = `${n} 没有出门。对调${nm(kind.target)}的查验。`;
      break;
    }
    default: {
      const _never: never = kind;
      text = String(_never);
    }
  }

  const action = kind.type === "alert" && !kind.on ? "idle"
    : kind.type === "guard" && kind.intercepted ? "intercept" : kind.type;
  return { night, formatRole, action, text, facts };
}

function destPhrase(tos: string[], nameOf: (id: string) => string): string {
  if (tos.length === 0) return "整夜未出门";
  return `去了${tos.map((id) => `${nameOf(id)}家`).join("、")}`;
}

function seatOf(players: PlayerState[], id?: string): string {
  if (!id) return "?";
  const player = players.find((p) => p.id === id);
  return player ? `${player.seat}号` : id;
}

export function describeDeath(death: DeathRecord, players: PlayerState[]): string {
  const who = seatOf(players, death.playerId);
  const role = death.role ? roleName(death.role) : "未知";
  if (death.cause === "execution") {
    const extra = death.role === "scapegoat" ? " 下一夜黑手党按兵。" : "";
    return `${who} 处刑 · ${role}${extra}`;
  }
  if (death.cleaned) {
    const cause = death.cause === "hunter" ? "被孤胆猎人警戒射中" : death.cause === "veteran" ? "反杀" : "夜袭";
    return `${who} ${cause} · 身份被抹去`;
  }
  if (death.cause === "hunter") return who + "拜访" + seatOf(players, death.hostId) + "时被孤胆猎人射中身亡。";
  if (death.cause === "veteran") {
    return `${who} 反杀于${seatOf(players, death.hostId)} · ${role}`;
  }
  if (death.cause === "bodyguard") {
    return `${who} 挡刀护${seatOf(players, death.guardedId)} · 保镖`;
  }
  return `${who} 夜袭 · ${role}`;
}

export function intentPhrase(
  type: string,
  targets: string[],
  nameOf: (id: string) => string,
): string {
  const t = targets[0];
  const nm = t ? nameOf(t) : "某人";
  switch (type) {
    case "count": return `原计划数${nm}家的来客`;
    case "rendezvous": return `原计划去${nm}接应`;
    case "watch":
      return `原计划观察${nm}`;
    case "protect":
      return `原计划护理${nm}`;
    case "inspect":
      return `原计划查${nm}`;
    case "track":
      return `原计划跟踪${nm}`;
    case "sheriff":
      return `原计划看${nm}`;
    case "medium":
      return t ? `原计划问${nm}` : "原计划问死者";
    case "guard":
      return `原计划保护${nm}`;
    case "confirm":
      return t ? `原计划验明${nm}` : "原计划按兵";
    case "swap":
      return targets.length >= 2 ? `原计划对调${nameOf(targets[0]!)}与${nameOf(targets[1]!)}` : "原计划对调";
    case "journal":
      return `原计划采访${nm}`;
    case "alert":
      return "原计划警戒";
    case "bounty":
      return t ? `原计划确认${nm}` : "原计划留家";
    case "kill":
      return `原计划夜袭${nm}`;
    case "clean":
      return `原计划清理${nm}`;
    case "block":
      return `原计划拦住${nm}`;
    case "consig":
      return `原计划摸清${nm}`;
    case "disguise":
      return t ? `原计划对照${nm}` : "原计划维持伪装";
    default:
      return "";
  }
}
