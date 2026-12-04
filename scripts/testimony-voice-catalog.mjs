import { ROLES } from "../src/game/roles.ts";
import { intentPhrase, speak } from "../src/game/speech.ts";
import { directedTestimony, speechText, legacyVoiceForRole, voicePhrases } from "../src/game/testimony-voice.ts";
import { pathToFileURL } from "node:url";

const catalog = { watcher: new Set(), inspector: new Set(), doctor: new Set() };
const nameOf = (id) => `${id}号`;
const spell = (formatRole, kind) => speak({ night: 1, actorId: "4", formatRole, kind }, nameOf).text;
const factionKinds = ["town", "neutral", "evil"];
const target = "5";
export const visiting = [
  ["bellkeeper", Array.from({ length: 16 }, (_, others) => ({ type: "count", house: target, others }))],
  ["roundsman", [{ type: "watch", house: target, visitor: "3" }, { type: "track", target, tos: ["3"] }]],
  ["watcher", [{ type: "watch", house: target }, { type: "watch", house: target, visitor: "3" }]],
  ["tracker", [[], ["3"]].map((tos) => ({ type: "track", target, tos }))],
  ["journalist", [[], ["3"]].map((tos) => ({ type: "journal", target, tos }))],
  ["doctor", ["none", "stopped", "died"].map((outcome) => ({ type: "protect", target, outcome }))],
  ["inspector", factionKinds.map((faction) => ({ type: "inspect", target, faction }))],
  ["sheriff", [false, true].map((suspicious) => ({ type: "sheriff", target, suspicious }))],
  ["bodyguard", [false, true].map((intercepted) => ({ type: "guard", target, intercepted }))],
  ["medium", [{ type: "medium-none" }, { type: "medium-fail", target },
    ...Object.keys(ROLES).map((role) => ({ type: "medium", target, role }))]],
  ["confirmer", [{ type: "confirm-idle" }, ...Object.keys(ROLES).map((role) => ({ type: "confirm", target, role }))]],
  ["swapper", [{ type: "swap", a: target, b: "3" }]],
  ["hunter", [{ type: "alert", on: false, kills: [] }, { type: "alert", on: true, kills: [] },
    { type: "alert", on: true, kills: ["3", "5"] }]],
  ["bounty", factionKinds.flatMap((faction) => [
    { type: "bounty", target, faction, visited: false },
    { type: "bounty", target, faction, visited: true },
    { type: "bounty", target, faction, visited: true, visitedId: "3" },
  ])],
  ["mafioso", [{ type: "kill", target }, { type: "suppress" }]],
  ["janitor", ["wiped", "exposed", "miss"].map((result) => ({ type: "clean", target, result }))],
  ["consort", [true, false].map((applied) => ({ type: "block", target, applied }))],
  ["consigliere", Object.keys(ROLES).map((role) => ({ type: "consig", target, role }))],
  ["disguiser", [false, true].map((visited) => ({ type: "disguise", target, visited }))],
  ["scrambler", [{ type: "scrambler-true", target }]],
];

for (const pool of Object.values(catalog)) {
  for (let seat = 1; seat <= 16; seat++) voicePhrases(`${seat}号`).forEach(({ text }) => pool.add(text));
  for (let night = 1; night <= 24; night++) voicePhrases(`第${night}夜`).forEach(({ text }) => pool.add(text));
  for (const type of ["idle", "lurk", "blocked"]) {
    voicePhrases(spell("watcher", { type, intent: "" })).forEach(({ text }) => pool.add(text));
  }
}

for (const [role, kinds] of visiting) {
  const pool = catalog[legacyVoiceForRole(role)];
  for (const kind of kinds) {
    const quote = spell(role, kind);
    for (const line of [quote, directedTestimony(quote)]) voicePhrases(line).forEach(({ text }) => pool.add(text));
  }
}

voicePhrases(directedTestimony("我认出了3号。", true)).forEach(({ text }) => catalog.watcher.add(text));

for (const [role, actions] of [
  ["watcher", ["watch", "track", "journal"]],
  ["doctor", ["protect", "medium", "swap"]],
  ["inspector", ["inspect", "sheriff", "guard", "confirm", "alert", "bounty", "kill", "clean", "block", "consig", "disguise"]],
]) {
  const pool = catalog[role];
  for (const action of actions) {
    for (const targets of [[target, "3"], []]) {
      voicePhrases(intentPhrase(action, targets, nameOf)).forEach(({ text }) => pool.add(text));
    }
  }
}

// 常见动作把门牌和前后词一口气念完，减少数字前后的拼接。
for (let seat = 1; seat <= 16; seat++) {
  for (const lead of ["我守在#号门外", "我认出了#号", "我跟踪#号", "我采访了#号", "去了#号家", "来的是#号"]) {
    catalog.watcher.add(speechText(lead.replace("#", seat)));
  }
  catalog.doctor.add(speechText(`我去给${seat}号做护理`));
  for (const lead of ["我查了#号", "我查访了#号"]) catalog.inspector.add(speechText(lead.replace("#", seat)));
}

export const legacyCatalog = Object.fromEntries(Object.entries(catalog).map(([voice, pool]) => [voice, [...pool]]));
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(legacyCatalog));
