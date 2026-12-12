import { chapters, type CampaignChapter } from "../game/scenarios.ts";
import type { Scenario } from "../game/types.ts";
import town from "../assets/town.webp";
import road from "../assets/road.webp";
import lodge from "../assets/lodge.webp";
import harbor from "../assets/harbor.webp";
import express from "../assets/express.webp";
import clocktower from "../assets/clocktower.webp";

const covers: Record<string, string> = { "ring-road": road, blizzard: lodge, harbor, express, clocktower };

export function findChapter(scenario: Scenario) {
  return chapters.find(chapter => chapter.scenarios.some(entry => entry.id === scenario.id));
}

export function chapterArt(item: Scenario | CampaignChapter) {
  const id = "scenarios" in item ? item.id : item.investigation ?? findChapter(item)?.id;
  return (id && covers[id]) || town;
}
