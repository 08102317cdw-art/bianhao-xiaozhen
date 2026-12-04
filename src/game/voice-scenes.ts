import type { RoleId } from "./types.ts";

// 两句分别用于开局名册和身份公示，只取已经向玩家公开的角色。
export const roleLines = {
  bellkeeper: ["等等。刚才，铃又响了一次。", "最后这一声，你也听见了吧。"],
  roundsman: ["昨天看门，今天跟人。该换班了。", "下一班，换谁来走？"],
  lookout: ["那盏灯一灭，我就在门口等。", "约好来接我的人，还没到。"],
  watcher: ["灯都关了。我还看着门口呢。", "你们再想想，那晚谁来过。"],
  tracker: ["先别出声。前面那个人要拐弯了。", "脚印到这儿，就断了。"],
  pathfinder: ["雪刚落下的时候，脚印最好认。", "回山庄的路，你们记好。"],
  inspector: ["这句话我先记着，得找个人核实。", "我的笔记还在。翻开看看吧。"],
  doctor: ["绷带，剪子。好，都带上了。", "药箱留给你们，用得上。"],
  journalist: ["哎，慢点说！最要紧的那句我还没记呢。", "最后一句，麻烦你替我记下来。"],
  bodyguard: ["你走里边。我靠门站就好。", "这回，没人替我挡了。"],
  sheriff: ["先听他说完。轮到我，自然会问。", "好。我的徽章，收好了。"],
  hunter: ["风声和脚步声，我分得清。", "山里的回声，要过一会儿才听得见。"],
  registrar: ["名字说慢点，登记簿上不能有错字。", "把今天的日期也写上。"],
  confirmer: ["先别告诉我答案，让我自己查一遍。", "可惜，这一页还没查完。"],
  medium: ["轻点。屋里还有话没说完。", "这回，你们说。我听着。"],
  swapper: ["钥匙串这么沉，每把我都认得。", "钥匙挂回去吧，别弄丢了。"],
  bystander: ["我就住这条街。进来，坐嘛。", "门给我带上，好吗？"],
  veteran: ["椅子靠着墙，我才坐得踏实。", "可以了。让我安静一会儿。"],
  bounty: ["先别数钱。让我看清楚人再说。", "这回是我输了。钱你拿走吧。"],
  scrambler: ["一句话，换个说法，听起来可就不一样了。", "你再念一遍。这回我不改了。"],
  scapegoat: ["这顶帽子，怎么又扣到我头上了？", "行，这一次我认。"],
  godfather: ["茶先放着。等人到齐，再开口。", "茶凉了。都散了吧。"],
  mafioso: ["别往这儿看。我只是个过路的。", "行吧。你认出我了。"],
  janitor: ["这块布，得再拧干一点。", "这下，可擦不掉了。"],
  consigliere: ["把名字念给我听。一个一个来。", "还有句话……算了。"],
  consort: ["门就这么宽。今晚，谁也别挤。", "这道门，最后拦的是我。"],
  disguiser: ["镜子借我一下。嗯，这样就好。", "好了。这张脸，用不上了。"],
} satisfies Record<RoleId, [string, string]>;

export const verdictLines = {
  clean: "卷宗合上吧。人抓对了，一个无辜的人也没判错。",
  won: "案子破了。那些被我们判错的人，也记进卷宗吧。",
  lost: "把卷宗留下。究竟是哪一句，我们听错了？",
};

export const deliveryVoices = ["watcher", "doctor", "inspector", "reporter", "guard", "neighbor"] as const;
export type DeliveryVoice = typeof deliveryVoices[number];
export const sameClue = "三号来过，我认得。";
export const questionLine = "等等，你认得来的人吗？";
