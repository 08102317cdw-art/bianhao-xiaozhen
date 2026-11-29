import { factionLabel, roleName } from "./roles.ts";
import type { DeathRecord, Fact, PlayerState, SpeechInput, Statement } from "./types.ts";

export function speak(input: SpeechInput, nameOf: (id: string) => string): Statement {
  const { night, actorId, formatRole, kind } = input;
  const n = `第${night}夜`;
  const facts: Fact[] = [];
  const nm = nameOf;

  const visits = (tos: string[]) => {
    facts.push({ k: "visits", night, who: actorId, tos });
  };
  const controlled = (who: string, value: boolean) => {
    facts.push({ k: "controlled", night, who, value });
  };

  let text = "";

  switch (kind.type) {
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
      text = `${n} 没出门`;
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
      facts.push({
        k: "watch",
        night,
        watcher: actorId,
        house: kind.house,
        visitors: kind.visitors,
      });
      const seen = kind.visitors.length ? kind.visitors.map(nm).join("、") : "无人";
      text = `${n} 观察${nm(kind.house)}：${seen}`;
      break;
    }
    case "protect": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "killOutcome", night, who: kind.target, outcome: kind.outcome });
      if (kind.outcome === "stopped") {
        text = `${n} 护理${nm(kind.target)}，挡住夜袭`;
      } else if (kind.outcome === "died") {
        text = `${n} 护理${nm(kind.target)}，夜袭落下`;
      } else {
        text = `${n} 护理${nm(kind.target)}，没有夜袭`;
      }
      break;
    }
    case "inspect": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "appFaction", who: kind.target, faction: kind.faction });
      text = `${n} 查${nm(kind.target)}：${factionLabel(kind.faction)}`;
      break;
    }
    case "track": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "visits", night, who: kind.target, tos: kind.tos });
      text = `${n} 跟踪${nm(kind.target)}：${destPhrase(kind.tos, nm)}`;
      break;
    }
    case "sheriff": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "appSus", who: kind.target, suspicious: kind.suspicious });
      text = `${n} 看${nm(kind.target)}：${kind.suspicious ? "可疑" : "不可疑"}`;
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
      text = `${n} 死者${nm(kind.target)}是${roleName(kind.role)}`;
      break;
    }
    case "guard": {
      visits([kind.target]);
      controlled(actorId, false);
      text = kind.intercepted ? `${n} 替${nm(kind.target)}挡刀` : `${n} 保护${nm(kind.target)}`;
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
      text = `${n} 验明${nm(kind.target)}：${roleName(kind.role)}`;
      break;
    }
    case "swap": {
      visits([kind.a, kind.b]);
      controlled(actorId, false);
      text = `${n} 对调${nm(kind.a)}与${nm(kind.b)}`;
      break;
    }
    case "alert": {
      visits([]);
      controlled(actorId, false);
      if (kind.on) {
        for (const id of kind.kills) facts.push({ k: "dead", night, who: id });
        const tail = kind.kills.length ? kind.kills.map(nm).join("、") : "无人上门";
        text = `${n} 警戒：${tail}`;
      } else {
        text = `${n} 没有警戒`;
      }
      break;
    }
    case "bounty": {
      visits(kind.visited ? [kind.target] : []);
      controlled(actorId, false);
      facts.push({ k: "trueFaction", who: kind.target, faction: kind.faction });
      const door = kind.visited ? "上门" : "留家";
      text = `契约${nm(kind.target)}，真实阵营：${factionLabel(kind.faction)}。${n} ${door}`;
      break;
    }
    case "journal": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "visits", night, who: kind.target, tos: kind.tos });
      text = `${n} 采访${nm(kind.target)}：${destPhrase(kind.tos, nm)}`;
      break;
    }
    case "kill": {
      visits([kind.target]);
      controlled(actorId, false);
      text = `${n} 夜袭${nm(kind.target)}`;
      break;
    }
    case "clean": {
      visits([kind.target]);
      controlled(actorId, false);
      if (kind.result === "wiped") {
        text = `${n} 清理${nm(kind.target)}，被抹去`;
      } else if (kind.result === "exposed") {
        text = `${n} 清理${nm(kind.target)}，没抹掉`;
      } else {
        text = `${n} 清理${nm(kind.target)}，对方没死`;
      }
      break;
    }
    case "block": {
      visits([kind.target]);
      controlled(actorId, false);
      controlled(kind.target, true);
      text = `${n} 拦住${nm(kind.target)}`;
      break;
    }
    case "consig": {
      visits([kind.target]);
      controlled(actorId, false);
      facts.push({ k: "role", who: kind.target, role: kind.role });
      text = `${n} 摸清${nm(kind.target)}：${roleName(kind.role)}`;
      break;
    }
    case "disguise": {
      visits(kind.visited ? [kind.target] : []);
      controlled(actorId, false);
      text = kind.visited ? `${n} 对照${nm(kind.target)}` : `${n} 维持伪装`;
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

  return { night, formatRole, text, facts };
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
    const cause = death.cause === "veteran" ? "反杀" : "夜袭";
    return `${who} ${cause} · 身份被抹去`;
  }
  const line = death.lastWords?.split("\n")[0] ?? "";
  if (death.cause === "veteran") {
    return `${who} 反杀于${seatOf(players, death.hostId)} · ${role}${line ? `\n${line}` : ""}`;
  }
  if (death.cause === "bodyguard") {
    return `${who} 挡刀护${seatOf(players, death.guardedId)} · 保镖${line ? `\n${line}` : ""}`;
  }
  return `${who} 夜袭 · ${role}${line ? `\n${line}` : ""}`;
}

export function intentPhrase(
  type: string,
  targets: string[],
  nameOf: (id: string) => string,
): string {
  const t = targets[0];
  const nm = t ? nameOf(t) : "某人";
  switch (type) {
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
