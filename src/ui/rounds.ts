import type { DeathRecord, GameState, LogEntry, PlayerState } from "../game/types.ts";

type FlowEntry = { source: LogEntry; claim?: string; claimText?: string; lines: string[]; repeated: string[] };

export function nightNotices(deaths: DeathRecord[], players: PlayerState[]) {
  const byId = new Map(players.map((player) => [player.id, player]));
  return deaths.flatMap((death) => {
    const person = byId.get(death.playerId);
    if (death.night === null || !person) return [];
    const targetSeat = byId.get(death.guardedId ?? death.hostId ?? "")?.seat;
    const cause = death.cause === "bodyguard"
      ? (targetSeat ? `为 ${targetSeat} 号挡刀时身亡。` : "保护他人时挡刀身亡。")
      : death.cause === "hunter" ? `拜访${targetSeat ? " " + targetSeat + " 号" : "猎人"}时被孤胆猎人射中，身亡。`
      : death.cause === "veteran"
        ? (!death.cleaned && targetSeat ? `访问 ${targetSeat} 号时遭到反杀。` : "夜间访问时遭到反杀。")
        : "遭到黑手党夜袭，身亡。";
    return [{
      personId: person.id,
      seat: person.seat,
      night: death.night,
      cause,
      siteId: targetSeat && (death.cause === "bodyguard" || death.cause === "hunter" || (death.cause === "veteran" && !death.cleaned))
        ? byId.get(death.guardedId ?? death.hostId ?? "")?.id : undefined,
    }];
  });
}

export type NightNotice = ReturnType<typeof nightNotices>[number];

export function seatTestimony(log: LogEntry[], playerId: string) {
  const heard = new Set<string>();
  return log.flatMap((entry) => {
    if (entry.kind !== "inquiry" || entry.playerId !== playerId) return [];
    const [heading = "", ...speech] = entry.text.split(/\r?\n/).filter((line) => line.trim());
    const lines = speech.filter((line) => {
      if (heard.has(line)) return false;
      heard.add(line);
      return true;
    });
    return [{ day: entry.day + 1, claim: heading.match(/自称([^。]+)。$/)?.[1], lines: lines.length || !speech.length ? lines : null }];
  });
}

type Round =
  | { period: "night"; number: number; notices: NightNotice[]; peaceful: boolean }
  | { period: "day"; number: number; entries: FlowEntry[] };

export function roundTimeline(
  game: Pick<GameState, "day" | "log" | "modal" | "nightsResolved">,
  notices: NightNotice[],
  announced: number,
  showNightResult: boolean,
): Round[] {
  const groups = new Map<string, Round>();
  const previous = new Map<string, Set<string>>();
  function addDay(number: number) {
    const key = `day-${number}`;
    const existing = groups.get(key);
    if (existing?.period === "day") return existing.entries;
    const entries: FlowEntry[] = [];
    groups.set(key, { period: "day", number, entries });
    return entries;
  }

  for (const source of game.log) {
    if (source.kind === "dawn") {
      // Saved games number the first playable day as 1. Its dawn record belongs to night 1.
      const all = notices.filter((notice) => notice.night === source.day);
      const pending = game.modal === "dawn" && source.day === game.nightsResolved;
      groups.set(`night-${source.day}`, {
        period: "night",
        number: source.day,
        notices: pending ? all.slice(0, announced) : all,
        peaceful: all.length === 0 && (!pending || showNightResult),
      });
      continue;
    }
    const lines = source.text.split(/\r?\n/).filter((line) => line.trim());
    const entry: FlowEntry = { source, lines, repeated: [] };
    const [first, ...testimony] = lines;
    const claim = source.kind === "inquiry" ? first?.match(/^.+?自称([^。]+)。$/)?.[1] : undefined;
    if (claim && source.playerId) {
      const known = previous.get(source.playerId) ?? new Set<string>();
      entry.claim = claim;
      entry.claimText = first;
      entry.lines = testimony.filter((line) => !known.has(line));
      entry.repeated = testimony.filter((line) => known.has(line));
      testimony.forEach((line) => known.add(line));
      previous.set(source.playerId, known);
    }
    addDay(source.day + 1).push(entry);
  }
  if (game.modal !== "dawn") addDay(game.day + 1);
  return [...groups.values()];
}
