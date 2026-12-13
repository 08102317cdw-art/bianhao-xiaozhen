import type { RoleId } from "./types.ts";

// 两句分别用于开局名册和身份公示，只取已经向玩家公开的角色。
export const roleLines = {
  bellkeeper: ["等等……你听，铃又响了一声。", "最后那一声……你也听见了吧？"],
  roundsman: ["昨晚守门，今晚跟人。该我了。", "下一班……谁替我走啊？"],
  lookout: ["等那盏灯灭了，你来门口找我。", "说好来接我的，怎么还没到啊？"],
  watcher: ["你去睡吧。门口有我盯着呢。", "再想想……那晚还有谁来过？"],
  tracker: ["轻点，别让前面那人听见。", "奇怪，脚印怎么到这儿就断了？"],
  pathfinder: ["雪刚落下的时候，脚印最好认。", "回山庄那条路，还记得吗？"],
  inspector: ["这话我记下了。回头找人核实。", "我的本子……翻到最后一页。"],
  doctor: ["绷带，剪子……好，咱们走吧。", "药箱别扔啊。还有人用得上。"],
  journalist: ["哎，慢点！刚才那句我还没记呢。", "最后这句……你替我记，好吗？"],
  bodyguard: ["你先进去。门口交给我。", "这回啊，没人替我挡了。"],
  sheriff: ["别急着下结论，先听他说完。", "我的警徽，替我保管吧。"],
  hunter: ["听见了吗？风里有脚步声。", "你等一等……山里还有回声呢。"],
  registrar: ["名字再说一遍。哪个字？", "别忘了写上今天的日期。"],
  confirmer: ["先别告诉我答案，让我自己查一遍。", "可惜，这一页还没查完。"],
  medium: ["小声点，屋里那位还没说完呢。", "这次换你说吧，我听着。"],
  swapper: ["这一串钥匙啊，我闭着眼都能挑出来。", "钥匙挂回去吧，别弄丢了。"],
  bystander: ["哎，站门口干嘛？进来坐呀。", "门给我带上，好吗？"],
  veteran: ["椅子往墙边挪挪。这样我才踏实。", "可以了。让我安静一会儿。"],
  bounty: ["钱先收着。让我看清楚人。", "这回是我输了。钱你拿走吧。"],
  scrambler: ["我就换了一个字。你再听听？", "你再念一遍。这回我不改了。"],
  scapegoat: ["这顶帽子，怎么又扣到我头上了？", "行，这一次我认。"],
  godfather: ["茶先放着。等人到齐，再开口。", "茶凉了。都散了吧。"],
  mafioso: ["别往这儿看。我只是个过路的。", "行吧。你认出我了。"],
  janitor: ["这块布都洗三遍了，怎么还有印子？", "这回……怎么擦也擦不掉了。"],
  consigliere: ["把名字念给我听。一个一个来。", "还有句话……算了。"],
  consort: ["门就这么宽。今晚，谁也别挤。", "到头来，被拦在门外的是我。"],
  disguiser: ["镜子借我一下。嗯，这样就好。", "好了。这张脸，用不上了。"],
} satisfies Record<RoleId, [string, string]>;

export const verdictLines = {
  clean: "天亮了。人都抓到了，咱们没冤枉一个好人。",
  won: "案子破了。可咱们冤枉过的人……别忘了写上。",
  lost: "再翻一遍吧。到底是哪句话，咱们听错了？",
};

export const deliveryVoices = ["watcher", "doctor", "inspector", "reporter", "guard", "neighbor"] as const;
export type DeliveryVoice = typeof deliveryVoices[number];
export const sameClue = "三号来过，我认得。";
export const questionLine = "等等，来的人你认得吗？";

// Alternate takes are selected entirely from the published line and night.
// Replaying the same case must never give away a hidden identity.
export const questions = [questionLine, "你看清是谁了吗？", "来的是谁，你还记得吗？"];
export const alternateLines: Partial<Record<DeliveryVoice, Record<string, string[]>>> = {
  watcher: {
    "我一直在家，没出去过。": ["我整晚都在家，没出过门。"],
    "我守着呢，没见别人过来。": ["我没看见别的访客。", "没见别人来，就我一个。"],
    "我一直盯着，他没出过门。": ["我没见他出过门。"],
  },
  doctor: {
    "我留在家里，谁也没去看。": ["我留在家，没出门。"],
    "那晚没人袭击他，我松了口气。": ["他没遭到夜袭。", "还好，那晚没人袭击他。"],
  },
  inspector: {
    "我没出门，整晚都在家。": ["我在家，整晚都没出去。"],
    "就我看到的，他没什么可疑的。": ["我看不出他有什么可疑的。"],
    "依我看，这个人很可疑。": ["这个人，我觉得可疑。"],
    "我查到的是善良阵营。": ["我查了一遍，显示是善良阵营。"],
    "我查到的是中立阵营。": ["我查了一遍，显示是中立阵营。"],
    "我查到的是邪恶阵营。": ["我查了一遍，显示是邪恶阵营。"],
  },
  guard: {
    "我在家，一步也没出去。": ["我一直留在家里，没出去。"],
    "我在家警戒。": ["我整晚都在家警戒。"],
    "没人来我家。": ["没一个人上门。"],
  },
  neighbor: { "我没出门呀，就在自己家。": ["我就在家呀，哪儿也没去。"] },
  reporter: {
    "我呀，就在家里，哪儿也没去。": ["我没出门，一直在家呢。"],
    "我打听过了，他一整晚都没出门。": ["我问过了，他没出去过。"],
  },
};
