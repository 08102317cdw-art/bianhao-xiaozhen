import { harborCases, expressCases, clocktowerCases } from "./final-cases.ts";
import { blizzardCases } from "./blizzard.ts";
import { caseTemplate } from "./deal.ts";
import type { Scenario } from "./types.ts";

export const tutorial = caseTemplate("tutorial", "教学", "初次问询", "你是镇长。四位镇民里有一名黑手党，他会冒充好人。天亮后，点选活人问询，对照口供。找出并处刑黑手党即可获胜。", 3,
    ["watcher", "doctor", "mafioso", "bystander"]);
tutorial.tutorial = [
  { kind: "tap", title: "查看通报", body: "先看本夜公开了哪些线索。点座位或街区里的住所，可以查看档案。" },
  { kind: "inquire", title: "听取口供", body: "任选一名活人问询。回放重演的是此人的说法，其他人的证词可能与它冲突。" },
  { kind: "execute", title: "作出判断", body: "你可以继续问询，也可以进入处刑。证据不足时允许跳过，留待下一夜调查。" },
];

const ringRoadCases = [
  caseTemplate("c1", "门前的证词", "来客与去向", "一户门前可以有多个访客，观察者只认得其中一人。问问被认出的人，看他怎么描述那一夜。", 2,
    ["inspector", "mafioso", "watcher", "bystander"]),
  caseTemplate("c2", "值夜的护士", "护理与夜袭", "护士可以挡下夜袭。将声称的护理结果与当夜的死亡通报对照。", 3,
    ["watcher", "doctor", "inspector", "mafioso", "bystander"]),
  caseTemplate("c3", "教父的脸", "两种阵营线索", "线人查到的是当夜的阵营表现，赏金猎人的契约记载真实阵营。", 7,
    ["inspector", "sheriff", "watcher", "mafioso", "bounty", "bystander", "consigliere", "consigliere", "lookout", "doctor", "tracker", "bellkeeper", "bellkeeper", "roundsman", "bounty", "journalist"]),
  caseTemplate("c4", "清洁工的班次", "缺失的身份", "若遇害者身份被抹去，死因仍会公开。观察和通灵可以提供不同线索。", 7,
    ["sheriff", "watcher", "tracker", "mafioso", "janitor", "bystander", "medium", "janitor", "lookout", "doctor", "bellkeeper", "bellkeeper", "roundsman", "roundsman", "inspector", "journalist"]),
  caseTemplate("c5", "守夜之约", "守护与挡刀", "保镖能替保护对象挡刀。核对当夜是否发生了袭击，以及通报公开了什么。", 7,
    ["watcher", "bystander", "bodyguard", "tracker", "mafioso", "bodyguard", "doctor", "doctor", "consort", "consort", "lookout", "bellkeeper", "inspector", "roundsman", "roundsman", "journalist"]),
  caseTemplate("c6", "被拦住", "拦截与去向", "被拦住且尚未行动的人会留在原地。对照其原计划和别人看到的行踪。", 7,
    ["tracker", "inspector", "watcher", "mafioso", "consort", "bystander", "consort", "lookout", "bellkeeper", "bellkeeper", "doctor", "roundsman", "roundsman", "medium", "journalist", "sheriff"]),
  caseTemplate("c7", "幸存者", "门槛上的反杀", "幸存者在奇数夜警戒。有人遇害时，先分辨死因，再判断可能的访客。", 7,
    ["watcher", "doctor", "veteran", "mafioso", "tracker", "bystander", "veteran", "consort", "consort", "lookout", "bellkeeper", "doctor", "sheriff", "journalist", "inspector", "medium"]),
  caseTemplate("c8", "半句真话", "真假掺杂的口供", "黑手党也可能说中一条线索。比较来客、去向与阵营，各自能支持哪一部分口供。", 7,
    ["watcher", "tracker", "inspector", "sheriff", "mafioso", "consigliere", "bystander", "consigliere", "lookout", "bellkeeper", "bellkeeper", "roundsman", "roundsman", "doctor", "bodyguard", "medium"]),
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
  { id: "harbor", number: 3, title: "雾港来信", district: "南湾 · 第七码头", scenarios: harborCases },
  { id: "express", number: 4, title: "午夜专列", district: "环城铁路 · 夜行线", scenarios: expressCases },
  { id: "clocktower", number: 5, title: "钟楼终局", district: "旧镇公所 · 报时塔", scenarios: clocktowerCases },
];

export const campaign = chapters.flatMap((chapter) => chapter.scenarios);

export function scenarioById(id: string): Scenario | undefined {
  if (id === tutorial.id) return tutorial;
  return campaign.find((s) => s.id === id);
}
