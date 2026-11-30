import type { Faction, RoleId } from "./types.ts";

export interface RoleDef {
  id: RoleId;
  name: string;
  faction: Faction;
  blurb: string;
  timing: string;
  testimony: string;
  fake: string;
}

export const ROLES: Record<RoleId, RoleDef> = {
  hunter: {
    id: "hunter", name: "孤胆猎人", faction: "neutral", timing: "每个偶数夜",
    blurb: "每个偶数夜在家警戒，射击当晚所有来访者。", testimony: "第2夜，我在家警戒。", fake: "枪声和来访者的死因可以核对。",
  },
  registrar: {
    id: "registrar", name: "驻站登记员", faction: "town", timing: "仅第1夜",
    blurb: "首夜上门登记一人，查明其真实角色。此后留在站内。", testimony: "第1夜，我核对了一人的真实身份。", fake: "第二夜起没有新的登记结果。",
  },
  pathfinder: {
    id: "pathfinder", name: "雪迹向导", faction: "town", timing: "每个偶数夜",
    blurb: "偶数夜跟踪一人，查清对方去了哪些住处。奇数夜留在家里。", testimony: "第2夜，我跟随一人，记下了去向。", fake: "奇数夜声称跟踪到足迹的口供有误。",
  },
  watcher: {
    id: "watcher",
    name: "观察者",
    faction: "town",
    blurb: "每晚盯一户，报上来客。不含自己。",
    timing: "夜间",
    testimony: "第N夜 观察X号：来客 / 无人",
    fake: "伪装会编一份来客名单。",
  },
  doctor: {
    id: "doctor",
    name: "护士",
    faction: "town",
    blurb: "每晚护一人，挡下夜袭。挡不住反杀。不连续护同一人。",
    timing: "夜间",
    testimony: "第N夜 护理X号：挡住夜袭 / 没有夜袭",
    fake: "假护士会编守护对象。",
  },
  inspector: {
    id: "inspector",
    name: "线人",
    faction: "town",
    blurb: "每晚查一人的大阵营：善良、中立或邪恶。教父和伪装者显示为善良。",
    timing: "夜间",
    testimony: "第N夜 查X号：阵营",
    fake: "假线人会编阵营。",
  },
  tracker: {
    id: "tracker",
    name: "追踪者",
    faction: "town",
    blurb: "每晚跟踪一人，看他去了谁家。被拦则整夜未出门。",
    timing: "夜间",
    testimony: "第N夜 跟踪X号：去向",
    fake: "假追踪者会编去向。",
  },
  sheriff: {
    id: "sheriff",
    name: "警长",
    faction: "town",
    blurb: "每晚看一人：可疑或不可疑。教父和伪装者不可疑。",
    timing: "夜间",
    testimony: "第N夜 看X号：可疑 / 不可疑",
    fake: "假警长会把结论说反。",
  },
  medium: {
    id: "medium",
    name: "通灵师",
    faction: "town",
    blurb: "问一名已死者的真实身份，含被清洁的人。当夜新死要等下一夜。",
    timing: "夜间",
    testimony: "第N夜 问死者X号：身份",
    fake: "假通灵师会报错身份。",
  },
  bodyguard: {
    id: "bodyguard",
    name: "保镖",
    faction: "town",
    blurb: "护在一人身边。替他挡第一次夜袭，自己死亡。挡不住反杀。",
    timing: "夜间",
    testimony: "第N夜 保护X号",
    fake: "真保镖若挡刀，死亡会写明。",
  },
  confirmer: {
    id: "confirmer",
    name: "侦探",
    faction: "town",
    blurb: "全局一次，第1夜不出手。第2夜起可验明一人的真实身份。",
    timing: "夜间一次",
    testimony: "第N夜 验明X号：身份",
    fake: "第1夜就声称验明，即是假话。",
  },
  swapper: {
    id: "swapper",
    name: "房东",
    faction: "town",
    blurb: "指定两户，对调所有指向他们的行动。先于拦截。",
    timing: "夜间·最先",
    testimony: "第N夜 对调A号与B号",
    fake: "假房东会编一对门牌。",
  },
  journalist: {
    id: "journalist",
    name: "记者",
    faction: "town",
    blurb: "拜访一人，打听他当晚的去向。",
    timing: "夜间",
    testimony: "第N夜 采访X号：去向",
    fake: "假记者会编去向。",
  },
  bystander: {
    id: "bystander",
    name: "荣誉镇民",
    faction: "town",
    blurb: "始终属于城镇，其他角色不能冒称这个身份。没有夜间能力，也不会外出访问。",
    timing: "无",
    testimony: "第N夜 没出门",
    fake: "揭示后可确认是城镇。其他人的口供仍可能谎称他是黑手党或中立。",
  },
  veteran: {
    id: "veteran",
    name: "幸存者",
    faction: "neutral",
    blurb: "奇数夜警戒，最多两次。杀死所有上门者。反杀公布宅主就是幸存者。",
    timing: "夜间",
    testimony: "第N夜 警戒：谁上门",
    fake: "自称杀了活人，即是假话。",
  },
  bounty: {
    id: "bounty",
    name: "赏金猎人",
    faction: "neutral",
    blurb: "开局知道契约目标的真实阵营，教父也瞒不住。第1夜上门。",
    timing: "第1夜",
    testimony: "契约X号：真实阵营",
    fake: "假猎人会编契约。",
  },
  scrambler: {
    id: "scrambler",
    name: "欺诈者",
    faction: "neutral",
    blurb: "不出门。问询时自称线人，并把善良和邪恶对调。",
    timing: "无出门",
    testimony: "口头是线人口供",
    fake: "把他的判读再翻一次即还原。",
  },
  scapegoat: {
    id: "scapegoat",
    name: "替罪者",
    faction: "neutral",
    blurb: "没有夜技。若处刑他，下一夜黑手党按兵。",
    timing: "处刑后",
    testimony: "第N夜 没出门",
    fake: "处刑后下一夜没有夜袭。",
  },
  godfather: {
    id: "godfather",
    name: "教父",
    faction: "evil",
    blurb: "每晚夜袭一人。线人看成城镇，警长觉得不可疑。死后由座次最前的黑手党继任并只负责夜袭。",
    timing: "夜间",
    testimony: "实录：第N夜 夜袭X号",
    fake: "问询时说的是伪装身份。",
  },
  mafioso: {
    id: "mafioso",
    name: "党徒",
    faction: "evil",
    blurb: "基础黑手党成员，无额外夜技。可能随机接任夜袭职责。成为当夜袭击者时，查验表现随职责改变。",
    timing: "潜伏或夜袭",
    testimony: "潜伏 / 夜袭X号",
    fake: "问询时说伪装身份。",
  },
  janitor: {
    id: "janitor",
    name: "清洁工",
    faction: "evil",
    blurb: "处理当晚的死者，抹去其身份。死因依然公开，保镖挡刀无法抹去。",
    timing: "夜间",
    testimony: "第N夜 清理X号",
    fake: "问询时说伪装身份。",
  },
  consigliere: {
    id: "consigliere",
    name: "军师",
    faction: "evil",
    blurb: "每晚摸清一人的真实身份。第一夜若伪装线人，目标和阵营可能是真的。",
    timing: "夜间",
    testimony: "实录：摸清X号",
    fake: "不要因为一句属实就全信。",
  },
  consort: {
    id: "consort",
    name: "拦截者",
    faction: "evil",
    blurb: "拦住一人，使他当晚不能出门、不能发动技能。",
    timing: "夜间·控制",
    testimony: "第N夜 拦住X号",
    fake: "被拦的人会说自己没出门。",
  },
  disguiser: {
    id: "disguiser",
    name: "伪装者",
    faction: "evil",
    blurb: "开局就伪装成城镇外表。线人和警长会被骗，侦探、通灵、处刑不会。",
    timing: "开局生效",
    testimony: "第1夜 对照X号",
    fake: "只骗查验，不改变足迹。",
  },
};

export const ROLE_ORDER: RoleId[] = [
  "watcher",
  "doctor",
  "inspector",
  "tracker",
  "sheriff",
  "medium",
  "bodyguard",
  "confirmer",
  "swapper",
  "journalist",
  "bystander",
  "registrar",
  "pathfinder",
  "hunter",
  "veteran",
  "bounty",
  "scrambler",
  "scapegoat",
  "mafioso",
  "janitor",
  "consigliere",
  "consort",
  "disguiser",
];

export function roleDef(id: RoleId): RoleDef {
  return ROLES[id];
}

export function roleName(id: RoleId): string {
  return ROLES[id].name;
}

export function factionOfRole(id: RoleId): Faction {
  return ROLES[id].faction;
}

export function roleClaim(role: RoleId, claimed?: RoleId): RoleId {
  if (role === "bystander") return role;
  const claim = claimed ?? (role === "scrambler" ? "inspector" : role);
  return claim === "bystander" ? "watcher" : claim;
}

export function staysHome(role: RoleId, leadsAttack = false): boolean {
  if (leadsAttack) return false;
  return role === "bystander" || role === "scapegoat" || role === "scrambler"
    || role === "mafioso" || role === "godfather" || role === "veteran" || role === "hunter";
}

export function apparentFactionOfRole(role: RoleId, leadsAttack = false): Faction {
  if (leadsAttack || role === "disguiser") return "town";
  return ROLES[role].faction;
}

export function apparentSuspiciousOfRole(role: RoleId, leadsAttack = false): boolean {
  if (leadsAttack || role === "disguiser") return false;
  if (ROLES[role].faction === "evil") return true;
  return role === "hunter" || role === "veteran" || role === "bounty" || role === "scrambler" || role === "scapegoat";
}

export function flipFaction(faction: Faction): Faction {
  if (faction === "town") return "evil";
  if (faction === "evil") return "town";
  return "neutral";
}

export function factionLabel(faction: Faction): string {
  if (faction === "town") return "善良";
  if (faction === "neutral") return "中立";
  return "邪恶";
}

// "town" remains the saved-game identifier for the good alignment.
export const AFFILIATIONS = {
  residents: { parent: "town", name: "城镇" },
  rescue: { parent: "town", name: "山地搜救队" },
  independent: { parent: "neutral", name: "独立人士" },
  mafia: { parent: "evil", name: "黑手党" },
} as const satisfies Record<string, { parent: Faction; name: string }>;

export type Affiliation = keyof typeof AFFILIATIONS;

export function affiliationOfRole(role: RoleId): Affiliation {
  if (role === "registrar" || role === "pathfinder") return "rescue";
  switch (factionOfRole(role)) {
    case "town": return "residents";
    case "neutral": return "independent";
    case "evil": return "mafia";
  }
}

export function membershipLabel(role: RoleId): string {
  const group = AFFILIATIONS[affiliationOfRole(role)];
  return factionLabel(group.parent) + " · " + group.name;
}

export const INFO_ROLES: ReadonlySet<RoleId> = new Set([
  "watcher",
  "doctor",
  "inspector",
  "tracker",
  "sheriff",
  "medium",
  "bodyguard",
  "confirmer",
  "swapper",
  "journalist",
]);
