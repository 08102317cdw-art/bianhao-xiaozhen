import { caseTemplate } from "./deal.ts";
import type { RoleId, Scenario } from "./types.ts";

function chapterCases(chapter: NonNullable<Scenario["investigation"]>, cases: [
  title: string, subtitle: string, briefing: string, inquiries: number, roles: RoleId[],
][]): Scenario[] {
  return cases.map(([title, subtitle, briefing, inquiries, roles], i) => ({
    ...caseTemplate(`${chapter}-${i + 1}`, title, subtitle, briefing, inquiries, roles),
    investigation: chapter,
  }));
}

export const harborCases = chapterCases("harbor", [
  ["封蜡里的盐", "一封失约的信", "守塔人用信纸包住一粒盐，放在窗台上。「每看见一个访客，我就放一粒。」问问铃匠，再用灯塔核对。别漏算铃匠自己。", 5,
    ["bellkeeper", "watcher", "tracker", "doctor", "journalist", "bystander", "mafioso", "lookout"]],
  ["两声雾笛", "接应人的约定", "引水员约定吹一声长笛，昨夜却响了两声。两名接应人都可能赴约，案发门前会留下多少足迹？别只凭一张脸定案。", 6,
    ["lookout", "lookout", "mafioso", "watcher", "watcher", "bellkeeper", "bellkeeper", "tracker", "inspector", "doctor", "bystander", "roundsman"]],
  ["空船靠岸", "没有脚印的证人", "一条空船顺潮漂进船坞，舱底压着湿透的账页。有人说他昨夜守在门外。若巡照显示无人到过，他的说法就站不住脚。", 5,
    ["watcher", "tracker", "doctor", "inspector", "bellkeeper", "roundsman", "bystander", "mafioso", "consort", "consigliere"]],
  ["鱼市的白布", "被洗掉的落款", "账页上印着鱼市的暗记，落款被漂得雪白。若遇害者的身份也被抹去，先查门前是否还有别人来过。再过一夜，通灵师才有机会辨认死者。", 7,
    ["janitor", "mafioso", "janitor", "medium", "medium", "bellkeeper", "watcher", "journalist", "sheriff", "doctor", "bodyguard", "bounty", "bystander", "tracker", "registrar", "roundsman"]],
  ["逆潮巷", "潮水换了门牌", "巷口的铜牌钉反了，邮差照旧址送完信，收信人却说没见过他。对照房东的换门记录与每户实际来客，分清原计划和落脚处。", 7,
    ["swapper", "bellkeeper", "watcher", "watcher", "journalist", "roundsman", "bystander", "doctor", "tracker", "sheriff", "registrar", "bounty", "mafioso", "disguiser", "consort", "lookout"]],
  ["灯灭七分钟", "袭击落空之后", "潮汐表缺了一角，恰好盖住灯灭的七分钟。平安夜也可能有人赴约。若护士声称挡下夜袭，门前至少该有她和袭击者两个人。", 7,
    ["doctor", "doctor", "sheriff", "watcher", "tracker", "inspector", "bellkeeper", "confirmer", "journalist", "bystander", "scapegoat", "roundsman", "mafioso", "consort", "consort", "lookout"]],
  ["暗仓双锁", "奇偶夜的看守", "仓库有两把锁，一把逢单日开，另一把逢双日开。遇上反杀，先对齐夜次，再把来客总数和死者的去向逐一勾掉。", 8,
    ["veteran", "hunter", "pathfinder", "watcher", "bellkeeper", "bellkeeper", "tracker", "bystander", "doctor", "journalist", "sheriff", "medium", "mafioso", "disguiser", "lookout", "consigliere"]],
  ["第七码头", "夹在账里的车票", "走私账本的货名栏全是人名。书脊里还藏着一张午夜专列的车票，目的地被剪掉了。去码头查最后一趟接应，人数和足迹缺一不可。", 8,
    ["swapper", "medium", "bellkeeper", "tracker", "watcher", "doctor", "confirmer", "bodyguard", "journalist", "inspector", "lookout", "bounty", "mafioso", "janitor", "lookout", "consort"]],
]);

export const expressCases = chapterCases("express", [
  ["无站名的票", "第一道剪口", "检票员看见车票就放你上了车。名册上竟已有你的签名。每扇包厢门都会在存根上留一道剪口，选一位证人核验昨夜的去向。", 5,
    ["tracker", "journalist", "watcher", "doctor", "registrar", "bystander", "roundsman", "inspector", "mafioso", "disguiser"]],
  ["替身乘客", "真假登记簿", "两名乘客递上了一模一样的证件。驻站登记员只在首夜验明身份，此后留在原地。若有人自称登记员，第二夜可以核验他的存根。", 6,
    ["registrar", "registrar", "journalist", "tracker", "inspector", "watcher", "bystander", "doctor", "bounty", "disguiser", "consigliere", "mafioso"]],
  ["穿堂风", "被拦下的信使", "餐车门缝塞着一张求救条，纸还温热。有人说他本想送信，半路却被拦了。查明他没出门以后，还得找人作证是谁拦的。", 6,
    ["consort", "consort", "mafioso", "watcher", "tracker", "journalist", "doctor", "bystander", "bellkeeper", "inspector", "roundsman", "confirmer"]],
  ["错挂的厢牌", "换门后的落脚处", "列车钻进隧道。再亮灯时，包厢的铜号牌换了位置。两名房东可能先后换门，存根留下的是乘客最终抵达的地方。", 8,
    ["swapper", "swapper", "tracker", "watcher", "journalist", "inspector", "doctor", "bodyguard", "confirmer", "bellkeeper", "bounty", "scapegoat", "consort", "lookout", "disguiser", "mafioso"]],
  ["行李车里的钟", "隔夜的足迹", "行李车里一箱怀表同时停在子夜。巡更人说，他隔一夜才跟人。对照奇数夜的来客和偶数夜的去向，别把两晚的存根混在一起。", 7,
    ["roundsman", "roundsman", "pathfinder", "watcher", "tracker", "journalist", "doctor", "confirmer", "registrar", "bystander", "sheriff", "inspector", "lookout", "mafioso", "consigliere", "consort"]],
  ["失踪的车长", "从死者处取证", "车长的制服平铺在铺位上，内袋只剩一把钟楼钥匙。若身份被抹去，可以查今晨死者昨夜的行踪，再等通灵师辨认。", 7,
    ["medium", "tracker", "bellkeeper", "watcher", "registrar", "confirmer", "doctor", "journalist", "bodyguard", "bystander", "scapegoat", "bounty", "janitor", "janitor", "lookout", "mafioso"]],
  ["镜面车窗", "反向判读", "车窗上映着一份反写的乘客名单。欺诈者自称线人，颠倒善恶，却从不离家。想辨认他，可以先从存根查起。", 8,
    ["scrambler", "inspector", "inspector", "tracker", "watcher", "doctor", "confirmer", "sheriff", "journalist", "bystander", "medium", "bounty", "mafioso", "disguiser", "consigliere", "consort"]],
  ["折返线", "终点就是起点", "天快亮时，窗外又出现了环线街灯。真名册的扉页缝在窗帘里，印着钟楼的旧章。核清谁和谁去过同一间包厢，把证物带下车。", 7,
    ["swapper", "tracker", "journalist", "watcher", "registrar", "confirmer", "bellkeeper", "doctor", "bodyguard", "janitor", "roundsman", "hunter", "mafioso", "disguiser", "consort", "lookout"]],
]);

export const clocktowerCases = chapterCases("clocktower", [
  ["旧钟试鸣", "第一圈点名", "钟楼底层刻着全镇的门牌。转动指针，左右两格也会亮起，暗格里的黑蜡印暴露了黑手党的人数。先从首尾相接的两户试起。", 5,
    ["mafioso", "consort", "disguiser", "watcher", "tracker", "doctor", "registrar", "bystander", "sheriff", "journalist"]],
  ["三扇窄窗", "重叠的号码", "从两扇窄窗望出去，恰好能看见同一段街。今天点完名，明天把指针挪一格。若重叠的两户都平安，人数的差就落在两端。", 6,
    ["mafioso", "lookout", "consort", "tracker", "watcher", "journalist", "bellkeeper", "registrar", "doctor", "bystander", "bounty", "inspector"]],
  ["钟下的空椅", "缺席也有分量", "登记处的椅子空了，桌上还摊着一叠注销单。点名时，今晨才遇害的人仍算在内。到了下一夜，这把空椅就不会再有人应声。", 6,
    ["mafioso", "janitor", "consigliere", "medium", "doctor", "registrar", "bodyguard", "confirmer", "watcher", "journalist", "scapegoat", "bystander"]],
  ["黄铜面具", "真阵营与假面", "抄写员留下两枚黄铜面具，背面刻着「善良」。教父和伪装者都能骗过线人。钟楼点名按真实阵营计数，拿契约来比一比。", 7,
    ["disguiser", "disguiser", "mafioso", "consigliere", "inspector", "inspector", "sheriff", "bounty", "bounty", "tracker", "confirmer", "journalist", "watcher", "bystander", "doctor", "registrar"]],
  ["停摆一夜", "替罪者的代价", "有人自愿在注销单上签名，只求给镇民多留一夜。处刑替罪者能换来一次停袭，但他也算非邪恶。动手前先算清人数。", 7,
    ["scapegoat", "scapegoat", "mafioso", "janitor", "consort", "lookout", "watcher", "journalist", "inspector", "bellkeeper", "medium", "confirmer", "doctor", "tracker", "bodyguard", "bystander"]],
  ["倒走的分针", "逆读密令", "钟声响过，地板下传来刮纸声。黑手党借着报时，一行行刮掉居民的名字。欺诈者把善恶倒着说，点名与身份查验可以校准他的证词。", 8,
    ["scrambler", "roundsman", "mafioso", "disguiser", "consort", "janitor", "inspector", "confirmer", "registrar", "sheriff", "watcher", "journalist", "medium", "doctor", "tracker", "bellkeeper"]],
  ["无名镇长", "隐藏的继任者", "注销单上最后一栏是你的笔迹。那张伪造的签名，正授权他们接管全镇的空屋。夜袭者出局后，留意原先一直待在家里的党徒。", 8,
    ["mafioso", "mafioso", "mafioso", "consort", "lookout", "inspector", "sheriff", "tracker", "watcher", "confirmer", "journalist", "bellkeeper", "bounty", "doctor", "bodyguard", "bystander"]],
  ["把名字还给他们", "终章 · 第十二响", "守塔人拧开铜筒的夹层。每个失踪者都在里面留下了亲笔签名。六名黑手党混在抄写员中。镇长，这一次，请照着真名册点名。", 7,
    ["mafioso", "disguiser", "consort", "lookout", "janitor", "registrar", "confirmer", "inspector", "bounty", "roundsman", "watcher", "tracker", "doctor", "bodyguard", "medium", "consigliere"]],
]);
