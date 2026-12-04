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
  bellkeeper: { id: "bellkeeper", name: "铃匠", faction: "town", timing: "夜间",
    blurb: "守一户，记下除自己以外的访客人数。听得出几个人，认不出是谁。", testimony: "第1夜，我守在[4号]门外。另外来了2人。", fake: "和另一名铃匠同守一户，两人听到的人数应当相等。" },
  roundsman: { id: "roundsman", name: "巡更人", faction: "neutral", timing: "奇偶夜轮班",
    blurb: "奇数夜守一户，最多认出一位访客。偶数夜跟踪一人，记下对方的去向。", testimony: "第2夜，我跟踪[5号]。我看到的去向是：整夜未出门。", fake: "核对夜次：奇数夜报来客，偶数夜报去向。" },
  lookout: { id: "lookout", name: "接应人", faction: "evil", timing: "夜袭时",
    blurb: "前往黑手党约定的袭击地点接应，留下真实足迹。袭击者被拦截，接应人仍会赴约。接任夜袭职责时亲自行动。", testimony: "我自称观察者。第1夜，我守在[4号]门外，没见别人来。", fake: "案发地点可能同时出现袭击者和接应人。认出一个来客不能确定谁动的手。" },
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
    blurb: "偶数夜跟踪一人，查清对方是否出门、去了哪一户。奇数夜留在家里。", testimony: "第2夜，我跟随一人，记下了去向。", fake: "奇数夜声称跟踪到足迹的口供有误。",
  },
  watcher: {
    id: "watcher",
    name: "观察者",
    faction: "town",
    blurb: "每晚守一户。若有其他访客，从中随机认出一人。若没有，就报告无人来访。",
    timing: "夜间",
    testimony: "第1夜，我守在[4号]门外。我认出了2号。",
    fake: "假观察者也只报一人或无人。被点名者的去向可以核对，其他人仍可能来过。",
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
    blurb: "守护一人，将针对他的第一次夜袭转到自己身上。护士若恰好护理保镖，可以救下保镖。警戒反杀无法代挡。",
    timing: "夜间",
    testimony: "第N夜 保护X号",
    fake: "若有人声称挡刀后生还，可核对当晚有没有护士护理他。",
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
    blurb: "指定两户，先对调后续行动的目的地。房东本人只拜访第一户，若遭拦截则留家。",
    timing: "夜间·最先",
    testimony: "第1夜，我到[1号]办理换门，把这户和4号的门牌对调了。",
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
    fake: "翻转结果只能还原当夜的查验表现，夜袭负责人仍可能显示为善良。",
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
    blurb: "当夜负责袭击的黑手党在线人的查验中显示为善良。现任出局后从存活的普通党徒中抽取继任者，其次才由其他成员接任。",
    timing: "夜间",
    testimony: "我自称观察者。第1夜，我观察[4号]的住处，没见其他人来。",
    fake: "问询时说的是伪装身份。",
  },
  mafioso: {
    id: "mafioso",
    name: "党徒",
    faction: "evil",
    blurb: "基础黑手党成员，无额外夜技。可能随机接任夜袭职责。成为当夜袭击者时，查验表现随职责改变。",
    timing: "潜伏或夜袭",
    testimony: "我自称观察者。第1夜，我观察[4号]的住处，没见其他人来。",
    fake: "问询时说伪装身份。",
  },
  janitor: {
    id: "janitor",
    name: "清洁工",
    faction: "evil",
    blurb: "处理当晚的死者，抹去其身份。死因依然公开，保镖挡刀无法抹去。",
    timing: "夜间",
    testimony: "我自称护士。第1夜，我护理[4号]，没有遇上夜袭。",
    fake: "问询时说伪装身份。",
  },
  consigliere: {
    id: "consigliere",
    name: "军师",
    faction: "evil",
    blurb: "每晚摸清一人的真实身份。第一夜若伪装线人，目标和阵营可能是真的。",
    timing: "夜间",
    testimony: "我自称线人。第1夜，我查了[3号]，这个人显示为善良。",
    fake: "不要因为一句属实就全信。",
  },
  consort: {
    id: "consort",
    name: "拦截者",
    faction: "evil",
    blurb: "拦住一名尚未行动的人，使其当晚无法出门或发动技能。已经完成的对调和拦截仍然生效。",
    timing: "夜间·控制",
    testimony: "我自称追踪者。第1夜，我跟踪[2号]，没看见他出门。",
    fake: "2号可能确实没出门。可再问目击者，声称跟踪的那个人是否真的到过2号家。",
  },
  disguiser: {
    id: "disguiser",
    name: "伪装者",
    faction: "evil",
    blurb: "开局就伪装成城镇外表。线人和警长会被骗，侦探、通灵、处刑不会。",
    timing: "开局生效",
    testimony: "我自称警长。第1夜，我查访了[3号]，这个人看起来不可疑。",
    fake: "只骗查验，不改变足迹。",
  },
};

export const ROLE_ORDER: RoleId[] = [
  "bellkeeper", "roundsman", "lookout",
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
  if (factionOfRole(role) === "evil" && factionOfRole(claim) === "evil") return "watcher";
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
