import type { SoundCue } from "../audio.ts";
import type { Faction, GameState, Modal } from "./types.ts";

export type BoardCutscene = "deal" | "night" | "attack" | null;

export function latestExecutionFaction(game: Pick<GameState, "deaths" | "players">): Faction | null {
  const death = [...game.deaths].reverse().find((entry) => entry.cause === "execution");
  if (!death) return null;
  return game.players.find((player) => player.id === death.playerId)?.faction ?? null;
}

export function effectCue(input: {
  cutscene: BoardCutscene;
  dawn: boolean;
  announcement?: number;
  modal: Modal;
  status: GameState["status"];
  executedFaction: Faction | null;
}): SoundCue | null {
  if (input.cutscene === "deal") return "shuffle";
  if (input.cutscene === "night" || input.cutscene === "attack") return input.cutscene;
  if (input.dawn) return input.announcement ? null : "dawn";
  if (input.modal === "reveal") {
    if (input.executedFaction === "evil") return "correct";
    if (input.executedFaction) return "miss";
    return "seal";
  }
  if (input.modal === "end") return input.status === "won" ? "celebrate" : "seal";
  return null;
}
