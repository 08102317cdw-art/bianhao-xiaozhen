import type { RoleId } from "./types.ts";

export const ROLE_GUIDE: Record<Exclude<RoleId, "godfather">, { example: string; question: string; answer: string }> = {
  watcher: { example: "我观察[4号]的住处。除我之外，2号来过。", question: "4 号是来客吗？", answer: "方括号内的 4 号是观察目标。括号外的 2 号才是看到的来客，观察者自己不计入来客名单。" },
  doctor: { example: "我护理[3号]。我照看的这个人没有遭到夜袭。", question: "去护理过，就一定挡过夜袭吗？", answer: "只有明确报告挡住夜袭时，守护才实际生效。护士也无法挡下幸存者的反杀。" },
  inspector: { example: "我查了[5号]。在我的查验中，这个人显示为城镇。", question: "查到城镇，就能确认真实阵营吗？", answer: "这是该夜的查验表现。当夜负责袭击的黑手党和伪装者都可能显示为城镇。" },
  tracker: { example: "我跟踪[2号]。我看到的去向是：去了5号家。", question: "谁去了 5 号家？", answer: "去 5 号家的是被跟踪的 2 号。追踪者访问的是方括号里的 2 号。" },
  sheriff: { example: "我查访了[4号]。这个人在我当晚的判读中不可疑。", question: "不可疑等于验明身份吗？", answer: "警长只给可疑与否。夜袭负责人和伪装者会显示为不可疑，侦探的验明才会指出具体身份。" },
  medium: { example: "我调查了死者[3号]。查明的真实身份是护士。", question: "为什么当晚刚死的人还查不到？", answer: "通灵师在入夜时选目标。当夜结算时才死亡的人，下一夜才能成为目标。" },
  bodyguard: { example: "第1夜 替[5号]挡刀", question: "保镖能替人挡反杀吗？", answer: "只能挡一次夜袭。挡刀时袭击转到保镖身上，反杀按独立伤害结算。" },
  confirmer: { example: "我验明了[1号]的身份。此人的真实身份是党徒。", question: "第 1 夜能验明吗？", answer: "从第 2 夜起才有机会，整局只能成功验明一次。" },
  swapper: { example: "第1夜 对调[1号]与[4号]", question: "对调的是两人的身份吗？", answer: "对调的是其他行动的访问目的地。座位、角色、阵营和已经写下的口供都不交换。" },
  journalist: { example: "我采访了[4号]。我打听到的当晚去向是：去了2号家。", question: "记者访问的是谁？", answer: "记者采访的是 4 号。2 号是被采访者的去向，属于调查结果。" },
  bystander: { example: "第 1 夜，我整晚没出门，没有访问任何人。", question: "揭示了荣誉镇民，为什么还有人说他是黑手党？", answer: "荣誉镇民的身份不能冒称。问询结果只对调查者可见，其他人仍可能给出假的阵营口供。荣誉镇民没有夜间能力，在访客名单里出现他的座位也是可核查的疑点。" },
  veteran: { example: "第1夜 警戒：2号", question: "警戒时会去别人家吗？", answer: "警戒在家里发生。反杀的目标必须先访问该住处，奇数夜才会警戒且最多两次。" },
  bounty: { example: "契约[3号]，真实阵营：黑手党。第1夜 上门", question: "这也是线人的阵营判读吗？", answer: "契约看真实阵营，夜袭职责不会影响它。赏金猎人只在首夜上门。" },
  scrambler: { example: "我查了[2号]。在我的查验中，这个人显示为黑手党。", question: "他一定说反了吗？", answer: "他对调的是城镇和黑手党的查验表现，中立不变。方括号是他声称的访问，他本人实际没有出门。" },
  scapegoat: { example: "我整晚没出门，没有访问任何人。", question: "夜里被杀也会让黑手党停手吗？", answer: "白天被处刑才会触发，停手发生在紧接的下一夜。" },
  mafioso: { example: "问询时按伪装身份的格式给出口供。", question: "名册没有教父牌，怎么判断谁在袭击？", answer: "教父是隐藏职责。袭击者仍保有原角色卡，现任出局后从活着的党徒中抽继任者。" },
  janitor: { example: "第1夜 清理[4号]，被抹去", question: "清理后还能查到什么？", answer: "死因始终公开，通灵师仍可查身份。保镖挡刀的死亡无法被抹去身份。" },
  consigliere: { example: "第1夜 摸清[3号]：护士", question: "假扮线人的军师会全说假话吗？", answer: "第一夜可能借用真正查到的结果。请对照其他夜晚的口供与独立证据。" },
  consort: { example: "第1夜 拦住[2号]", question: "两名拦截者都想拦对方，谁先行动？", answer: "同类拦截按座位从小到大结算，已被拦住且尚未行动的一方不能发动技能。" },
  disguiser: { example: "第1夜 对照[3号]", question: "伪装也能隐藏访问足迹吗？", answer: "伪装影响部分查验结果，观察者和追踪者仍可报告真实访问。" },
};
