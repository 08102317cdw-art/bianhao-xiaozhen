import { legacyCatalog, visiting } from "./testimony-voice-catalog.mjs";
import { speak } from "../src/game/speech.ts";
import { roleName } from "../src/game/roles.ts";
import { voiceForRole, spokenDelivery, deliveryBeats, speechText } from "../src/game/testimony-voice.ts";
import { deliveryVoices, roleLines, verdictLines, questionLine, sameClue } from "../src/game/voice-scenes.ts";
import { inquiryFrames } from "../src/ui/street-replay.ts";

const catalog = Object.fromEntries([...deliveryVoices, "town"].map(voice => [voice, {}]));
function record(voice, line, mode = "line") {
  if (line && !catalog[voice][line]) catalog[voice][line] = mode;
}
for (const [role, lines] of Object.entries(roleLines)) {
  for (const line of lines) record(voiceForRole(role), line, "scene");
}
for (const line of Object.values(verdictLines)) record("town", line, "acting");
record("town", questionLine, "acting");
record("town", "啊！", "cry");
for (const voice of deliveryVoices) {
  record(voice, sameClue, "acting");
  const stayHome = spokenDelivery("我整晚没出门，没有访问任何人。", voice);
  for (const beat of deliveryBeats(stayHome)) record(voice, beat, "scene");
  for (let night = 1; night <= 24; night++) record(voice, speechText(`第${night}夜，`));
}
for (const [voice, base] of [["reporter","watcher"],["guard","inspector"],["neighbor","doctor"]]) {
  for (const line of legacyCatalog[base]) record(voice,line);
}
const seatName = id => id + "号";
function collect(role, night, kind) {
  const voice = voiceForRole(role);
  const statement = speak({ night, actorId: "0", formatRole: role, kind }, seatName);
  const frames = inquiryFrames({
    kind: "inquiry", day: night, playerId: "0",
    text: `此人自称${roleName(role)}。\n${statement.text}`, testimony: [statement],
  });
  for (const { speech } of frames) {
    if (!speech) continue;
    const parts = deliveryBeats(spokenDelivery(speech.text, voice));
    for (const beat of parts) record(voice, beat);
    // 首夜的常见开场一口气念完，多句仍随证据分镜播放。
    if (night === 1 && parts[0] === "第一晚，" && parts[1] && ["watch", "track", "journal", "inspect", "protect", "idle"].includes(kind.type)) {
      record(voice, parts[0] + parts[1]);
    }
  }
}
for (const role of Object.keys(roleLines)) collect(role, 1, { type: "idle" });
for (let seat = 1; seat <= 16; seat++) {
  collect("bellkeeper", 1, { type: "blocked", intent: `原计划数${seat}号家的来客` });
  for (const role of ["roundsman", "bellkeeper"]) {
    for (const intent of ["观察", "跟踪"]) collect(role, 1, { type: "blocked", intent: `原计划${intent}${seat}号` });
  }
}
for (const [role, kinds] of visiting) {
  for (const original of kinds) {
    for (let seat = 1; seat <= 16; seat++) {
      const replaceSeat = value => value === "5" ? String(seat) : value === "3" ? String(1 + seat % 16) : value;
      const kind = Object.fromEntries(Object.entries(original).map(([key, value]) => [
        key, Array.isArray(value) ? value.map(replaceSeat) : replaceSeat(value),
      ]));
      collect(role, 1, kind);
    }
  }
}
for (const voice of deliveryVoices) {
  const stayHome = spokenDelivery("我整晚没出门，没有访问任何人。", voice);
  record(voice, stayHome, "scene");
  record(voice, "第一晚，" + stayHome, "scene");
}
console.log(JSON.stringify(catalog));
