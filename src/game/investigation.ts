import type { GameState, InvestigationFact, Scenario } from "./types.ts";

export const investigations = {
  harbor: {
    title: "灯塔巡照",
    description: "每日免费一次。选一户，查昨夜到访总人数，包含守在门外的证人。",
  },
  express: {
    title: "存根验票",
    description: "每日免费一次。选一人，查昨夜实际到访的门牌，或证实没有出门。",
  },
  clocktower: {
    title: "钟楼点名",
    description: "每日免费一次。查选中号码与前后相邻两号中，昨夜入夜时存活的黑手党人数。首尾相邻，空位不递补。",
  },
};

export function investigationFor(scenario: Pick<Scenario, "investigation">) {
  return scenario.investigation ? investigations[scenario.investigation] : undefined;
}

export function investigateBlock(game: GameState, id: string): string | null {
  if (!investigationFor(game.scenario)) return "本案没有专属调查。";
  if (game.status !== "playing" || game.modal || game.phase !== "inquiry") return "只可在问询阶段调查。";
  if (game.investigations?.some(f => f.night === game.nightsResolved)) return "今日已调查。";
  if (!game.archives.at(-1)?.aliveAtStart.includes(id)) return "请选择昨夜入夜时仍在场的号码。";
  return null;
}

export function investigate(game: GameState, id: string): GameState {
  if (investigateBlock(game, id)) return game;
  const { night, visits, aliveAtStart } = game.archives.at(-1)!;
  const seat = game.players.find(p => p.id === id)!.seat;
  let fact: InvestigationFact;
  let text: string;
  switch (game.scenario.investigation) {
    case "harbor": {
      const total = visits.filter(v => v.to === id).length;
      fact = { k: "doorCount", night, house: id, total };
      text = `灯塔巡照 · 第${night}夜，${seat}号门前共有${total}名访客。`;
      break;
    }
    case "express": {
      const tos = visits.filter(v => v.who === id).map(v => v.to);
      const destination = game.players.find(p => p.id === tos[0]);
      fact = { k: "visits", night, who: id, tos };
      text = destination
        ? `存根验票 · 第${night}夜，${seat}号到过${destination.seat}号。`
        : `存根验票 · 第${night}夜，${seat}号没有出门。`;
      break;
    }
    case "clocktower": {
      // 固定门牌环，入夜后死亡的人仍算在当晚点名中。次日再查相邻组时，可据此做差。
      const size = game.players.length;
      const group = [seat === 1 ? size : seat - 1, seat, seat === size ? 1 : seat + 1]
        .map(n => game.players.find(p => p.seat === n)!)
        .filter(p => aliveAtStart.includes(p.id));
      const total = group.filter(p => p.faction === "evil").length;
      const names = group.map(p => p.seat).join(" / ");
      fact = { k: "evilCount", night, seats: group.map(p => p.id), total };
      text = `钟楼点名 · 第${night}夜，所查座位（${names}）中有${total}名黑手党。`;
      break;
    }
    default: return game;
  }

  return {
    ...game,
    investigations: [...(game.investigations ?? []), fact],
    log: [...game.log, { kind: "note", playerId: id, day: game.day, text }],
  };
}
