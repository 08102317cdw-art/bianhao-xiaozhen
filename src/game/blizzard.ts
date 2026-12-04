import { caseTemplate } from "./deal.ts";

export const blizzardCases = [
  caseTemplate("blizzard-1", "封山登记簿", "首夜登记", "登记员只在首夜验明一人，可将登记结果和另一份独立证词对照。", 7,
    ["watcher", "registrar", "journalist", "bystander", "mafioso", "doctor", "tracker", "bystander", "lookout", "lookout", "roundsman", "roundsman", "bellkeeper", "bellkeeper", "consort", "inspector"]),
  caseTemplate("blizzard-2", "偶夜的枪声", "偶数夜警戒", "猎人在偶数夜警戒。若有人遭到反杀，死亡通报和访客记录可能指向同一户。", 7,
    ["hunter", "watcher", "doctor", "pathfinder", "bystander", "mafioso", "tracker", "bystander", "journalist", "lookout", "lookout", "janitor", "bellkeeper", "bellkeeper", "roundsman", "sheriff"]),
  caseTemplate("blizzard-3", "雪线折返", "两种足迹", "向导只在偶数夜跟踪，追踪者每晚都可以行动。核对每句话对应的夜晚。", 7,
    ["pathfinder", "tracker", "consigliere", "bystander", "registrar", "doctor", "watcher", "mafioso", "inspector", "bystander", "consigliere", "lookout", "roundsman", "roundsman", "bellkeeper", "bellkeeper"]),
  caseTemplate("blizzard-4", "空白名牌", "抹除与还原", "若死者的名牌被取走，仍可从死亡通报、访客记录和之后的通灵结果继续调查。", 7,
    ["medium", "mafioso", "watcher", "tracker", "doctor", "registrar", "janitor", "bystander", "hunter", "journalist", "bystander", "janitor", "lookout", "bellkeeper", "bellkeeper", "roundsman"]),
  caseTemplate("blizzard-5", "两扇错门", "门牌对调", "房东会对调两个访问目的地。当事人的计划和最终抵达的住处可能不同。", 7,
    ["swapper", "hunter", "disguiser", "watcher", "registrar", "pathfinder", "journalist", "inspector", "mafioso", "bystander", "doctor", "bystander", "disguiser", "lookout", "bellkeeper", "roundsman"]),
  caseTemplate("blizzard-6", "断讯中继站", "拦截与缺席", "有人自称未出门时，可以检查他的夜技时机，以及是否有被拦截的线索。", 7,
    ["registrar", "watcher", "hunter", "consort", "tracker", "pathfinder", "bounty", "doctor", "inspector", "mafioso", "scapegoat", "bystander", "bystander", "consort", "lookout", "bellkeeper"]),
  caseTemplate("blizzard-7", "双岗值守", "奇偶夜交班", "幸存者在奇数夜警戒，孤胆猎人在偶数夜警戒。通报中的夜次和地点都值得核对。", 7,
    ["veteran", "hunter", "watcher", "registrar", "consigliere", "tracker", "doctor", "pathfinder", "mafioso", "bystander", "scapegoat", "inspector", "journalist", "bystander", "consigliere", "bellkeeper"]),
  caseTemplate("blizzard-8", "末班缆车", "十六人联合排查", "三名黑手党混在乘客中。登记、契约、访客和雪迹记录提供不同角度的线索。", 15,
    ["watcher", "hunter", "consigliere", "pathfinder", "registrar", "tracker", "bounty", "bodyguard", "mafioso", "doctor", "medium", "inspector", "consort", "scapegoat", "journalist", "bystander"]),
];
