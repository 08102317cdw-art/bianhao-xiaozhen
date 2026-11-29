export interface RuleSection {
  title: string;
  paragraphs: string[];
}

export const RULES: RuleSection[] = [
  {
    title: "胜负",
    paragraphs: [
      "胜：黑手党全部死亡。",
      "败：邪恶人数 ≥ 非邪恶人数 + 今天还能处刑的次数。没有非邪恶也算败。先判胜，再判败。",
      "每天能处刑 1 次。还没处刑时，这个次数算 1；处刑或跳过后算 0。",
    ],
  },
  {
    title: "问询",
    paragraphs: [
      "把编号拖到中间，或点编号再问询。",
      "第一次问询翻开他自称的身份。口供可能掺假，处刑和死亡给出的身份是真的。",
    ],
  },
  {
    title: "黑夜",
    paragraphs: [
      "顺序：房东对调 → 拦截 → 其他技能和伤害。死亡最后结算。",
      "同一顺序里，座次靠前的先动。",
      "教父夜袭座次最前的镇民。教父死后，座次最前的黑手党继任，当晚只夜袭。",
      "清洁工抹身份和遗言，不抹死因。保镖挡刀抹不掉。",
    ],
  },
  {
    title: "查验",
    paragraphs: [
      "线人：教父和伪装者显示为城镇。",
      "警长：这两人也不可疑。",
      "赏金猎人看真实阵营。欺诈者会把城镇和黑手党对调。",
    ],
  },
];

export function rulesCorpus(): string {
  return RULES.map((section) => `${section.title}\n${section.paragraphs.join("\n")}`).join("\n");
}
