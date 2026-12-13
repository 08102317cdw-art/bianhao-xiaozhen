// Collect dialogue from the same public log and camera cuts used in the game.
import { intentPhrase, speak } from "../src/game/speech.ts";
import { roleName } from "../src/game/roles.ts";
import { voiceForRole, spokenDelivery, deliveryBeats, speechText } from "../src/game/testimony-voice.ts";
import { deliveryVoices, roleLines, verdictLines, questions, sameClue, alternateLines } from "../src/game/voice-scenes.ts";
import { inquiryFrames } from "../src/ui/street-replay.ts";

const catalog = new Map();
function record(voice, line, style = "line") {
  const key = [voice, line].join("\n");
  if (line && !catalog.has(key)) catalog.set(key, [voice, line, style]);
}
const roles = Object.keys(roleLines);
for (const [role, [open, farewell]] of Object.entries(roleLines)) {
  record(voiceForRole(role), open, "intro");
  record(voiceForRole(role), farewell, "farewell");
}
for (const line of Object.values(verdictLines)) record("town", line, "verdict");
for (const ask of questions) record("town", ask, "question");
for (const voice of deliveryVoices) {
  record(voice, sameClue, "sample");
  for (const line of Object.values(alternateLines[voice] ?? {}).flat()) record(voice, line);
  for (let night = 1; night <= 24; night++) record(voice, speechText(`第${night}夜，`), "night");
}

const seatName = id => id + "号";
function collect(role, kind, combine = false) {
  const voice = voiceForRole(role);
  const statement = speak({ night: 1, actorId: "0", formatRole: role, kind }, seatName);
  const frames = inquiryFrames({
    kind: "inquiry", day: 1, playerId: "0",
    text: `此人自称${roleName(role)}。\n${statement.text}`, testimony: [statement],
  });
  for (const { speech } of frames) {
    if (!speech) continue;
    const parts = deliveryBeats(spokenDelivery(speech.text, voice));
    for (const beat of parts) record(voice, beat, speech.question ? "answer" : "line");
    if (combine && parts[0] === "第一晚，" && parts[1]) record(voice, parts[0] + parts[1]);
  }
}

for (const role of roles) {
  collect(role, { type: "idle" }, true);
  collect(role, { type: "blocked", intent: "" });
}
collect("medium", { type: "medium-none" });
collect("confirmer", { type: "confirm-idle" });
collect("mafioso", { type: "suppress" });
collect("mafioso", { type: "lurk" });
collect("hunter", { type: "alert", on: false, kills: [] });
collect("hunter", { type: "alert", on: true, kills: [] });
collect("disguiser", { type: "disguise", target: "1", visited: false });
for (const role of roles) {
  collect("medium", { type: "medium", target: "1", role });
  collect("confirmer", { type: "confirm", target: "1", role });
}
const plans = {
  bellkeeper: "count", watcher: "watch", tracker: "track", journalist: "journal", doctor: "protect",
  inspector: "inspect", sheriff: "sheriff", medium: "medium", bodyguard: "guard", confirmer: "confirm",
  swapper: "swap", hunter: "alert", bounty: "bounty",
};
for (let i = 1; i <= 16; i++) {
  const target = String(i), other = String(i % 16 + 1);
  collect("bellkeeper", { type: "count", house: target, others: i - 1 });
  collect("watcher", { type: "watch", house: target }, true);
  collect("watcher", { type: "watch", house: target, visitor: other });
  for (const tos of [[], [other]]) {
    collect("tracker", { type: "track", target, tos });
    collect("journalist", { type: "journal", target, tos }, true);
  }
  for (const outcome of ["none","stopped","died"]) collect("doctor", { type: "protect", target, outcome }, true);
  for (const faction of ["town","neutral","evil"]) {
    collect("inspector", { type: "inspect", target, faction }, true);
    collect("bounty", { type: "bounty", target, faction, visited: false });
    collect("bounty", { type: "bounty", target, faction, visited: true });
    collect("bounty", { type: "bounty", target, faction, visited: true, visitedId: other });
  }
  for (const flag of [true, false]) {
    collect("sheriff", { type: "sheriff", target, suspicious: flag });
    collect("bodyguard", { type: "guard", target, intercepted: flag }, !flag);
  }
  collect("medium", { type: "medium-fail", target });
  collect("medium", { type: "medium", target, role: "watcher" });
  collect("confirmer", { type: "confirm", target, role: "watcher" });
  collect("swapper", { type: "swap", a: target, b: other });
  collect("hunter", { type: "alert", on: true, kills: [target, other] });
  for (const [role, action] of Object.entries(plans)) {
    for (const targets of [[target,other], []]) {
      collect(role, { type: "blocked", intent: intentPhrase(action, targets, seatName) });
    }
  }
}
console.log(JSON.stringify([...catalog.values()]));
