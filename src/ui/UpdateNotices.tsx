const updates = [
  {
    title: "奇案小镇 · 口供与夜袭职责",
    date: "2026-11-30",
    changes: ["统一游戏名。死亡公告只记录死因，问询揭示后才取得口供。角色图鉴新增口供示例与易混淆问答。", "教父改为黑手党内部的隐藏夜袭职责，现任出局后随机继承。"],
  },
  {
    title: "精绘章节与规则图鉴",
    date: "2026-11-30",
    changes: ["第一章封面采用完整街区精绘。图鉴加入角色、规则和成就分类。", "对局支持身份标记与查阅名册，更新问询额度、访问记录和夜间拦截结算。"],
  },
  {
    title: "角色卡快速查看",
    date: "2026-11-30",
    changes: ["案件简报支持长按查看一句核心技能，双击打开完整图鉴。点空白处可关闭图鉴，返回原简报。"],
  },
  {
    title: "声音设置与公告",
    date: "2026-11-30",
    changes: ["背景音乐和音效可单独调节，音量设为 0 时该项静音。", "主导航新增公告，可随时查看版本更新。"],
  },
  {
    title: "第一章 · 环线疑案",
    date: "2026-11-30",
    changes: ["1-1 至 1-8 归入第一章，沿手绘街区路线依次调查。", "章节封面和案件简报加入过渡动画。"],
  },
  {
    title: "开局流程与自制关卡",
    date: "2026-11-30",
    changes: ["开局加入洗牌、发牌和月夜过场。遇害身份逐张翻牌公布，死因归入对应的夜晚。", "简报中点击身份牌即可查看技能。通关教学后，可编辑自制关卡的名册和每日问询次数。"],
  },
  {
    title: "手绘案卷美术",
    date: "2026-11-30",
    changes: ["街区、案件插画、身份牌和夜间过场统一为手绘线稿。"],
  },
];

export function UpdateNotices() {
  return (
    <ol className="update-notices">
      {updates.map((update) => (
        <li key={update.title}>
          <header><h3>{update.title}</h3><time dateTime={update.date}>{update.date.replaceAll("-", ".")}</time></header>
          <ul>{update.changes.map((change) => <li key={change}>{change}</li>)}</ul>
        </li>
      ))}
    </ol>
  );
}
