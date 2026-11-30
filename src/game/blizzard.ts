import type { IntentType, LieBody, RoleId, Scenario, ScriptedAction } from "./types.ts";

type Seat = RoleId | [role: RoleId, claim: RoleId];
type Move = [seat: number, night: number, type: IntentType, ...targets: number[]];
interface CaseFile {
  title: string;
  detail: string;
  hint: string;
  seats: Seat[];
  killer: number;
  moves: Move[];
  lies?: Record<string, LieBody>;
}

const files: CaseFile[] = [
  {
    title: "封山登记簿", detail: "首夜登记", hint: "登记员只在第一夜逐户核对。把登记结果和被登记者的自称放在一起。",
    seats: ["watcher", "registrar", "journalist", "bystander", ["mafioso", "journalist"], "doctor", "tracker", "bystander"],
    killer: 5, moves: [[5,1,"kill",8], [1,1,"watch",8], [2,1,"confirm",5], [7,1,"track",5], [6,1,"protect",3]],
  },
  {
    title: "偶夜的枪声", detail: "偶数夜警戒", hint: "山庄有两人自称观察者。若第一天证据不足，可以留到下一夜。枪声会暴露猎人的住处。",
    seats: ["hunter", "watcher", "doctor", "pathfinder", "bystander", ["mafioso", "watcher"], "tracker", "bystander", "journalist"],
    killer: 6, moves: [[6,1,"kill",8], [2,1,"watch",8], [3,1,"protect",4], [7,1,"track",2], [6,2,"kill",1], [4,2,"track",6], [3,2,"protect",1]],
    lies: {"s6:1": {formatRole: "watcher", kind: {type: "watch", house:"s8", visitors:[]}}},
  },
  {
    title: "雪线折返", detail: "两种足迹", hint: "向导隔夜才出发，追踪者每晚都可以行动。同一人的首夜口供与偶夜足迹可以分开核验。",
    seats: ["pathfinder", "tracker", ["consigliere","pathfinder"], "bystander", "registrar", "doctor", "watcher", ["mafioso","doctor"], "inspector", "bystander"],
    killer: 8, moves: [[8,1,"kill",10], [7,1,"watch",10], [2,1,"track",8], [5,1,"confirm",3], [9,1,"inspect",3], [6,1,"protect",5], [1,2,"track",3]],
  },
  {
    title: "空白名牌", detail: "抹除与还原", hint: "死者的名牌被取走。观察门口来客可以锁定范围，通灵师到第二夜才能查这位死者。",
    seats: ["medium", ["mafioso","medium"], "watcher", "tracker", "doctor", "registrar", ["janitor","tracker"], "bystander", "hunter", "journalist", "bystander"],
    killer: 2, moves: [[2,1,"kill",11], [7,1,"clean",11], [3,1,"watch",11], [4,1,"track",7], [5,1,"protect",3], [6,1,"confirm",7], [1,2,"medium",11]],
  },
  {
    title: "两扇错门", detail: "门牌对调", hint: "先问房东哪两户交换了门牌，再对照观察者最后看到的人。警戒按来访者实际抵达的住处结算。",
    seats: ["swapper", "hunter", ["disguiser","inspector"], "watcher", "registrar", "pathfinder", "journalist", "inspector", ["mafioso","journalist"], "bystander", "doctor", "bystander"],
    killer: 9, moves: [[1,1,"swap",10,12], [9,1,"kill",10], [4,1,"watch",10], [5,1,"confirm",3], [8,1,"inspect",3], [11,1,"protect",8], [1,2,"swap",2,10], [6,2,"track",9], [9,2,"kill",10]],
  },
  {
    title: "断讯中继站", detail: "拦截与缺席", hint: "被拦下的队员不会抵达目标。区分缺席、被拦和没有发动夜技，再核对中继站的来客。",
    seats: ["registrar", "watcher", "hunter", ["consort","doctor"], "tracker", "pathfinder", "bounty", "doctor", "inspector", ["mafioso","watcher"], "scapegoat", "bystander", "bystander"],
    killer: 10, moves: [[10,1,"kill",13], [4,1,"block",8], [2,1,"watch",13], [5,1,"track",4], [1,1,"confirm",4], [9,1,"inspect",4], [6,2,"track",4]],
  },
  {
    title: "双岗值守", detail: "奇偶夜交班", hint: "幸存者在奇数夜警戒，孤胆猎人在偶数夜警戒。先从枪声辨认宅主，再查谁确实走进过那扇门。",
    seats: ["veteran", "hunter", "watcher", "registrar", ["consigliere","registrar"], "tracker", "doctor", "pathfinder", ["mafioso","doctor"], "bystander", "scapegoat", "inspector", "journalist", "bystander"],
    killer: 9, moves: [[9,1,"kill",14], [3,1,"watch",14], [4,1,"confirm",5], [5,1,"consig",1], [6,1,"track",9], [7,1,"protect",4], [12,1,"inspect",5], [8,2,"track",2]],
  },
  {
    title: "末班缆车", detail: "十六人联合排查", hint: "三名黑手党混在末班乘客中。分别核对登记簿、契约和遇害住处的来客；第二夜再用雪迹追查换岗的人。",
    seats: ["watcher", "hunter", ["consigliere","inspector"], "pathfinder", "registrar", "tracker", "bounty", "bodyguard", ["mafioso","tracker"], "doctor", "medium", "inspector", ["consort","doctor"], "scapegoat", "journalist", "bystander"],
    killer: 9, moves: [[9,1,"kill",16], [1,1,"watch",16], [5,1,"confirm",13], [6,1,"track",9], [3,1,"consig",5], [12,1,"inspect",3], [13,1,"block",8], [10,1,"protect",12], [4,2,"track",3]],
  },
];

const names = ["陆岚", "周澈", "陈泊", "季宁", "唐棠", "林杉", "韩冬", "方遥", "江晴", "黎晓", "钟野", "白汀", "高原", "程朔", "谢禾", "许航"];

export const blizzardCases: Scenario[] = files.map((file, index) => {
  const scripts: Record<string, ScriptedAction> = {};
  for (const [seat, night, type, ...targets] of file.moves) {
    scripts[`s${seat}:${night}`] = { type, targets: targets.map((n) => `s${n}`) };
  }
  return {
    id: `blizzard-${index + 1}`, mode: "campaign", seed: 2201 + index,
    title: file.title, subtitle: file.detail, briefing: file.hint,
    inquiriesPerDay: file.seats.length - 1,
    players: file.seats.map((entry, i) => {
      const [role, claim] = typeof entry === "string" ? [entry] : entry;
      return { id: `s${i + 1}`, seat: i + 1, name: names[(i + index * 3) % names.length]!, role, claim };
    }),
    initialKillerId: `s${file.killer}`, scripts, lies: file.lies,
  };
});
