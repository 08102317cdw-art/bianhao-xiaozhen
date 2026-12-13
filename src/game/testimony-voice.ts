import { roleName } from "./roles.ts";
import type { RoleId } from "./types.ts";
import type { DeliveryVoice } from "./voice-scenes.ts";

export type { DeliveryVoice as TestimonyVoice } from "./voice-scenes.ts";

const casting = {
  bellkeeper: "watcher", roundsman: "watcher", lookout: "inspector",
  watcher: "watcher", tracker: "watcher", pathfinder: "watcher", journalist: "reporter",
  doctor: "doctor", medium: "doctor", swapper: "neighbor", bystander: "neighbor",
  inspector: "inspector", sheriff: "inspector", registrar: "inspector", confirmer: "inspector",
  bodyguard: "guard", veteran: "guard", hunter: "guard", bounty: "inspector",
  scrambler: "inspector", scapegoat: "neighbor", godfather: "guard", mafioso: "inspector",
  janitor: "neighbor", consigliere: "inspector", consort: "guard", disguiser: "reporter",
} satisfies Record<RoleId, DeliveryVoice>;

export function voiceForRole(role: RoleId): DeliveryVoice {
  return casting[role];
}

const publicVoices = new Map(Object.keys(casting).map(role => [roleName(role as RoleId), voiceForRole(role as RoleId)]));

export function testimonyVoice(heading: string): DeliveryVoice {
  return publicVoices.get(heading.match(/自称([^。\r\n]+)。/)?.[1] ?? "") ?? "watcher";
}

const stayHome: Record<DeliveryVoice, string> = {
  reporter: "我呀，就在家里，哪儿也没去。",
  watcher: "我一直在家，没出去过。",
  doctor: "我留在家里，谁也没去看。",
  inspector: "我没出门，整晚都在家。",
  guard: "我在家，一步也没出去。",
  neighbor: "我没出门呀，就在自己家。",
};

// Only rephrase the public statement. The evidence log and the liar's claim stay intact.
export function spokenDelivery(text: string, voice: DeliveryVoice) {
  return speechText(text)
    .replace(/(第[零一二三四五六七八九十]+晚)\s+/, "$1，")
    .replace("我整晚没出门，没有访问任何人。", stayHome[voice])
    .replace(/认得。来的是(.+?号)，我看得很清楚。/, "$1来过，我认得。")
    .replace("除我之外，无人上门。", "我守着呢，没见别人过来。")
    .replace("除我以外，有零人来过。", "除了我，没别人来过。")
    .replace("除我以外，有二人来过。", "不算我，还有两个人来过。")
    .replace(/除我以外，有(.+?)人来过。/, "不算我，还有$1个人来过。")
    .replace("我照看的这个人没有遭到夜袭。", "那晚没人袭击他，我松了口气。")
    .replace("有人要伤他……我帮他挡住了。", "有人想伤他……还好，我挡住了。")
    .replace("，但夜袭还是落在这个人身上。", "。可他还是被袭击了。")
    .replace("我打听到的当晚去向是：整夜未出门。", "我打听过了，他一整晚都没出门。")
    .replace("我打听到的当晚去向是：去了", "我打听过了，他去了")
    .replace(/我跟踪(.+?号)。/, "我跟踪的是$1。")
    .replace("我看到的去向是：整夜未出门。", "我一直盯着，他没出过门。")
    .replace("我看到的去向是：去了", "我亲眼看见他去了")
    .replace("我查了", "我查过")
    .replace("我查访了", "我去查访了")
    .replace(/结果显示，这个人是(善良|邪恶|中立)阵营。/, "我查到的是$1阵营。")
    .replace("这个人在我当晚的判读中不可疑。", "就我看到的，他没什么可疑的。")
    .replace("这个人在我当晚的判读中可疑。", "依我看，这个人很可疑。")
    .replace("我调查了死者", "我查了死者")
    .replace("我验明了", "我核对了")
    .replace(/(查明的真实身份是|此人的真实身份是)/, "他的真实身份是")
    .replace(/我到(.+?号)办理换门，把这户和(.+?号)的门牌对调了。/, "我去了$1家，把那家的门牌跟$2的换了。")
    .replace(/，保护(.+?号)$/, "，我负责保护$1。")
    .replace(/，替(.+?号)挡刀$/, "，我替$1挡了一刀。")
    .replace(/，(.+?号)还活着$/, "，$1还活着。")
    .replace("，没有死者", "，那时候还没人去世。")
    .replace("，按兵未动", "，我没有行动。")
    .replace("，没有警戒", "，我没有警戒。")
    .replace("没有人来访。", "没人来我家。")
    .replace(/((?:[一二三四五六七八九十]+号、)*[一二三四五六七八九十]+号)来访，被我击中。/,
      (_, seats: string) => seats.split("、").map((seat, i) => i ? `还有${seat}。` : `${seat}来过。`).join("") + "我击中了来访的人。")
    .replace(/契约(?:对象是)?(.+?号)，真实阵营：(.+?)。/, "契约上写的是$1。他的真实阵营是$2。")
    .replace(/，上门$/, "，我上门了。")
    .replace(/，留家$/, "，我留在家里。")
    .replace(/，被拦住。/, "，我被人拦下了。")
    .replace(/原计划对调(.+?号)与(.+?号)。/, "我本来要给$1换门牌，跟$2那家换。")
    .replace(/原计划数(.+?号)家的来客。/, "我本来要去$1家，看看有几个人来。")
    .replace("原计划数某人家的来客。", "我本来要去看看有几个人来。")
    .replace("原计划按兵。", "我本来就没打算行动。")
    .replace("原计划留家。", "我本来就想留在家里。")
    .replace("原计划对调。", "我本来想去换门牌的。")
    .replace("原计划看", "我本来想去查访")
    .replace(/原计划验明(.+?)。/, "我本来要查的是$1的身份。")
    .replace(/原计划确认(.+?)。/, "我原本要去确认$1的阵营。")
    .replace("原计划", "我本来打算")
    .replace("，维持伪装", "，我没有改变伪装。")
    .replace("，按兵不动", "，我没行动。")
    .replace("，潜伏", "，我在潜伏。")
    .replace("，没有出门。", "，我没出门。")
    .replace(/，摸清(.+?号)：(.+)$/, "，我核对了$1的身份。他的真实身份是$2。");
}

// Each unit is recorded as a whole. Split only at intentional changes of focus.
export function deliveryBeats(text: string) {
  return text
    .replace(/(第[零一二三四五六七八九十百\d]+晚，|我去了[一二三四五六七八九十]+号家，|换门牌，)/g, "$1|")
    .replace(/([。！？、])/g, "$1|")
    .split("|").map(part => part.trim()).filter(Boolean);
}

const digits = "零一二三四五六七八九";

function hanNumber(value: string) {
  const number = Number(value);
  if (number < 10) return digits[number];
  if (number >= 100) return value;
  const ten = Math.floor(number / 10);
  return (ten === 1 ? "" : digits[ten]) + "十" + (number % 10 ? digits[number % 10] : "");
}

export function speechText(text: string) {
  return text.replace(/[\[\]【】]/g, "")
    .replace(/第\s*(\d+)\s*夜/g, (_, n: string) => `第${hanNumber(n)}晚`)
    .replace(/(\d+)\s*号/g, (_, n: string) => `${hanNumber(n)}号`)
    .replace(/有(\d+)人来过/g, (_, n: string) => `有${hanNumber(n)}人来过`);
}

export function directedTestimony(text: string, asks = false) {
  if (asks) return text.replace(/^我认出了(\d+号)。$/, "认得。来的是$1，我看得很清楚。");
  return text.replace(/，为这个人挡住夜袭。$/, "。有人要伤他……我帮他挡住了。")
    .replace(/我(?:去)?护理(\[\d+号\])/, "我去给$1做护理")
    .replace(/在我的查验中，这个人显示为(善良|中立|邪恶)。$/, "结果显示，这个人是$1阵营。");
}
