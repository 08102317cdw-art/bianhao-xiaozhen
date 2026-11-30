import { blizzardCases } from "./blizzard.ts";
import type { Scenario } from "./types.ts";

export const tutorial: Scenario = {
  id: "tutorial",
  mode: "tutorial",
  title: "教学",
  subtitle: "拖编号到中间",
  inquiriesPerDay: 3,
  seed: 11,
  briefing: `把左边的编号拖到中间问询。城镇说实话，黑手党会伪装。`,
  players: [
    { id: "s1", seat: 1, name: "沈照", role: "watcher" },
    { id: "s2", seat: 2, name: "周晚棠", role: "doctor" },
    { id: "s3", seat: 3, name: "许三槐", role: "mafioso", claim: "watcher" },
    { id: "s4", seat: 4, name: "林溪", role: "bystander" },
  ],
  scripts: {
    "s1:1": { type: "watch", targets: ["s4"] },
    "s2:1": { type: "protect", targets: ["s1"] },
    "s3:1": { type: "kill", targets: ["s4"] },
  },
  lies: {
    "s3:1": { formatRole: "watcher", kind: { type: "watch", house: "s1", visitors: [] } },
  },
  tutorial: [
    {
      kind: "tap",
      title: "拖到中间",
      body: "你是镇长。把左边的编号拖到中间问询，也可以先点再问。",
    },
    {
      kind: "tap",
      title: "4号已死",
      body: "4号是荣誉镇民，死于夜袭。凶手那晚去过他那里。",
    },
    {
      kind: "inquire",
      playerId: "s1",
      title: "问1号",
      body: "拖1号到中间。他自称观察者。",
    },
    {
      kind: "inquire",
      playerId: "s3",
      title: "问3号",
      body: "3号也自称观察者。名册只有一张。",
    },
    {
      kind: "inquire",
      playerId: "s2",
      title: "问2号",
      body: "2号是护士，去了1号。3号却说那里无人。",
    },
    {
      kind: "execute",
      playerId: "s3",
      title: "处刑3号",
      body: "点底部处刑。错杀会让这一关直接失败。",
    },
  ],
};

const ringRoadCases: Scenario[] = [
  {
    id: "c1",
    mode: "campaign",
    title: "多出的镇民",
    subtitle: "名册被占满",
    inquiriesPerDay: 2,
    seed: 21,
    briefing: `名册只有一名观察者。死者家门外的两份口供对不上，想想当晚谁一定到过那里。`,
    players: [
      { id: "s1", seat: 1, name: "叶知秋", role: "inspector" },
      { id: "s2", seat: 2, name: "曹小满", role: "mafioso", claim: "watcher" },
      { id: "s3", seat: 3, name: "韩灯", role: "watcher" },
      { id: "s4", seat: 4, name: "方砚", role: "bystander" },
    ],
    scripts: { "s2:1": { type: "kill", targets: ["s4"] }, "s3:1": { type: "watch", targets: ["s4"] } },
    lies: { "s2:1": { formatRole: "watcher", kind: { type: "watch", house: "s4", visitors: [] } } },
  },
  {
    id: "c2",
    mode: "campaign",
    title: "两名护士",
    subtitle: "两张护士牌",
    inquiriesPerDay: 3,
    seed: 22,
    briefing: `名册只有一名护士。去过死者家的人，不该出现在另一户。`,
    players: [
      { id: "s1", seat: 1, name: "裴渡", role: "watcher" },
      { id: "s2", seat: 2, name: "宋迟", role: "doctor" },
      { id: "s3", seat: 3, name: "冯桥", role: "inspector" },
      { id: "s4", seat: 4, name: "吴麦", role: "mafioso", claim: "doctor" },
      { id: "s5", seat: 5, name: "白露衡", role: "bystander" },
    ],
    scripts: {
      "s4:1": { type: "kill", targets: ["s5"] },
      "s1:1": { type: "watch", targets: ["s5"] },
      "s2:1": { type: "protect", targets: ["s1"] },
    },
    lies: {
      "s4:1": { formatRole: "doctor", kind: { type: "protect", target: "s3", outcome: "none" } },
    },
  },
  {
    id: "c3",
    initialKillerId: "s4",
    mode: "campaign",
    title: "教父的脸",
    subtitle: "教父不像黑手党",
    inquiriesPerDay: 4,
    seed: 23,
    briefing: `教父在线人的查验中显示为善良，赏金猎人的契约仍能查出邪恶。`,
    players: [
      { id: "s1", seat: 1, name: "罗盏", role: "inspector" },
      { id: "s2", seat: 2, name: "郑闻", role: "sheriff" },
      { id: "s3", seat: 3, name: "何夕", role: "watcher" },
      { id: "s4", seat: 4, name: "陈朴", role: "mafioso", claim: "inspector" },
      { id: "s5", seat: 5, name: "尹霜", role: "bounty", bounty: "s4" },
      { id: "s6", seat: 6, name: "苏晚", role: "bystander" },
    ],
    scripts: {
      "s4:1": { type: "kill", targets: ["s6"] },
      "s1:1": { type: "inspect", targets: ["s4"] },
      "s2:1": { type: "sheriff", targets: ["s4"] },
      "s3:1": { type: "watch", targets: ["s6"] },
    },
    lies: {
      "s4:1": { formatRole: "inspector", kind: { type: "inspect", target: "s1", faction: "evil" } },
    },
  },
  {
    id: "c4",
    initialKillerId: "s4",
    mode: "campaign",
    title: "清掉的身份",
    subtitle: "现场被清过",
    inquiriesPerDay: 5,
    seed: 24,
    briefing: `清洁工抹掉身份，抹不掉夜袭。教父死后，下一个人接刀。`,
    players: [
      { id: "s1", seat: 1, name: "江澄", role: "sheriff" },
      { id: "s2", seat: 2, name: "沈照", role: "watcher" },
      { id: "s3", seat: 3, name: "周晚棠", role: "tracker" },
      { id: "s4", seat: 4, name: "许三槐", role: "mafioso", claim: "sheriff" },
      { id: "s5", seat: 5, name: "林溪", role: "janitor", claim: "watcher" },
      { id: "s6", seat: 6, name: "顾长石", role: "bystander" },
      { id: "s7", seat: 7, name: "秦纸", role: "medium" },
    ],
    scripts: {
      "s4:1": { type: "kill", targets: ["s6"] },
      "s1:1": { type: "sheriff", targets: ["s5"] },
      "s2:1": { type: "watch", targets: ["s6"] },
    },
    lies: {
      "s5:1": { formatRole: "watcher", kind: { type: "watch", house: "s1", visitors: [] } },
    },
  },
  {
    id: "c5",
    initialKillerId: "s5",
    mode: "campaign",
    title: "挡下的刀",
    subtitle: "死的是保镖",
    inquiriesPerDay: 3,
    seed: 25,
    briefing: `保镖替目标挡刀，自己死亡。死亡会写明他护的是谁。`,
    players: [
      { id: "s1", seat: 1, name: "韩灯", role: "watcher" },
      { id: "s2", seat: 2, name: "白露衡", role: "bystander" },
      { id: "s3", seat: 3, name: "裴渡", role: "bodyguard" },
      { id: "s4", seat: 4, name: "罗盏", role: "tracker" },
      { id: "s5", seat: 5, name: "陈朴", role: "mafioso", claim: "watcher" },
    ],
    scripts: {
      "s5:1": { type: "kill", targets: ["s2"] },
      "s3:1": { type: "guard", targets: ["s2"] },
      "s1:1": { type: "watch", targets: ["s2"] },
    },
    lies: { "s5:1": { formatRole: "watcher", kind: { type: "watch", house: "s2", visitors: [] } } },
  },
  {
    id: "c6",
    initialKillerId: "s4",
    mode: "campaign",
    title: "被拦住",
    subtitle: "有人没出门",
    inquiriesPerDay: 5,
    seed: 26,
    briefing: `被拦住的人当晚不出门。看清是谁去拦他。`,
    players: [
      { id: "s1", seat: 1, name: "秦纸", role: "tracker" },
      { id: "s2", seat: 2, name: "孟归", role: "inspector" },
      { id: "s3", seat: 3, name: "陆沉香", role: "watcher" },
      { id: "s4", seat: 4, name: "丁禾", role: "mafioso", claim: "tracker" },
      { id: "s5", seat: 5, name: "高桥", role: "consort", claim: "inspector" },
      { id: "s6", seat: 6, name: "方砚", role: "bystander" },
    ],
    scripts: {
      "s4:1": { type: "kill", targets: ["s6"] },
      "s5:1": { type: "block", targets: ["s2"] },
      "s2:1": { type: "inspect", targets: ["s4"] },
      "s3:1": { type: "watch", targets: ["s2"] },
      "s1:1": { type: "track", targets: ["s4"] },
    },
    lies: {
      "s4:1": { formatRole: "tracker", kind: { type: "track", target: "s3", tos: ["s1"] } },
      "s5:1": { formatRole: "inspector", kind: { type: "inspect", target: "s1", faction: "town" } },
    },
  },
  {
    id: "c7",
    initialKillerId: "s4",
    mode: "campaign",
    title: "幸存者",
    subtitle: "门槛上的反杀",
    inquiriesPerDay: 3,
    seed: 27,
    briefing: `奇数夜，幸存者会反杀上门的人。反杀不是夜袭。`,
    players: [
      { id: "s1", seat: 1, name: "韩灯", role: "watcher" },
      { id: "s2", seat: 2, name: "宋迟", role: "doctor" },
      { id: "s3", seat: 3, name: "裴渡", role: "veteran" },
      { id: "s4", seat: 4, name: "陈朴", role: "mafioso", claim: "watcher" },
      { id: "s5", seat: 5, name: "罗盏", role: "tracker" },
      { id: "s6", seat: 6, name: "方砚", role: "bystander" },
    ],
    scripts: {
      "s4:1": { type: "kill", targets: ["s6"] },
      "s1:1": { type: "watch", targets: ["s6"] },
      "s5:1": { type: "track", targets: ["s4"] },
    },
    lies: {
      "s4:1": { formatRole: "watcher", kind: { type: "watch", house: "s1", visitors: [] } },
    },
  },
  {
    id: "c8",
    initialKillerId: "s5",
    mode: "campaign",
    title: "半句真话",
    subtitle: "半句是真的",
    inquiriesPerDay: 5,
    seed: 28,
    briefing: `军师的口供里可能有半句真话。去向对不上，就别全信。`,
    players: [
      { id: "s1", seat: 1, name: "沈照", role: "watcher" },
      { id: "s2", seat: 2, name: "周晚棠", role: "tracker" },
      { id: "s3", seat: 3, name: "林溪", role: "inspector" },
      { id: "s4", seat: 4, name: "顾长石", role: "sheriff" },
      { id: "s5", seat: 5, name: "许三槐", role: "mafioso", claim: "doctor" },
      { id: "s6", seat: 6, name: "韩灯", role: "consigliere", claim: "inspector" },
      { id: "s7", seat: 7, name: "方砚", role: "bystander" },
    ],
    scripts: {
      "s5:1": { type: "kill", targets: ["s7"] },
      "s1:1": { type: "watch", targets: ["s7"] },
      "s2:1": { type: "track", targets: ["s6"] },
      "s3:1": { type: "inspect", targets: ["s6"] },
      "s4:1": { type: "sheriff", targets: ["s5"] },
    },
    lies: {
      "s5:1": { formatRole: "doctor", kind: { type: "protect", target: "s2", outcome: "none" } },
      "s6:1": { formatRole: "inspector", kind: { type: "inspect", target: "s4", faction: "town" } },
    },
  },
];

export interface CampaignChapter {
  id: string;
  number: number;
  title: string;
  district: string;
  scenarios: Scenario[];
}

export const chapters: CampaignChapter[] = [
  { id: "ring-road", number: 1, title: "环线疑案", district: "环线老城区", scenarios: ringRoadCases },
  { id: "blizzard", number: 2, title: "暴雪山庄", district: "北岭 · 封山搜救站", scenarios: blizzardCases },
];

export const campaign = chapters.flatMap((chapter) => chapter.scenarios);

export function scenarioById(id: string): Scenario | undefined {
  if (id === tutorial.id) return tutorial;
  return campaign.find((s) => s.id === id);
}
