import type { GameState, PlayerState } from "../game/types.ts";
import { nightNotices } from "./rounds.ts";

// Only index words and findings already filed in the public case log. No inference
// from the private night archive or from testimony the mayor hasn't heard yet.
export function evidenceFor(game: GameState, target: PlayerState) {
  const number = new RegExp(`(?:^|[^0-9])${target.seat}\\s*号`);
  const seen = new Set<string>();
  const notices = nightNotices(game.deaths, game.players);
  return game.log.flatMap(entry => {
    if (entry.kind === "dawn") {
      return notices.filter(n => n.night === entry.day && (n.personId === target.id || n.siteId === target.id))
        .map(n => ({ day: entry.day + 1, seat: n.seat, text: n.cause, kind: entry.kind }));
    }
    if (entry.kind !== "inquiry" && entry.kind !== "note") return [];
    const seat = game.players.find(p => p.id === entry.playerId)?.seat;
    const group = entry.kind === "note" && game.investigations?.some(f =>
      f.night === entry.day && f.k === "evilCount" && f.seats.includes(target.id));
    const lines = entry.kind === "note" ? [entry.text] : entry.text.split("\n").slice(1);
    return lines.flatMap(text => {
      if (!text || !(target.id === entry.playerId || group || number.test(text))) return [];
      const key = seat + ":" + text;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ day: entry.day + 1, seat, text, kind: entry.kind }];
    });
  }).reverse();
}

export function debrief(game: GameState) {
  const guesses = game.players.filter(p => game.guesses?.[p.id]);
  return {
    inquiries: game.log.filter(l => l.kind === "inquiry").length,
    correct: guesses.filter(p => game.guesses[p.id] === p.role).length,
    guesses: guesses.length,
    mistakes: game.players.filter(p => p.died?.cause === "execution" && p.faction !== "evil"),
  };
}
