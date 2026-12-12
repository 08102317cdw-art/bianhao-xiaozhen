import { useState } from "react";
import type { Faction, RoleId } from "../game/types.ts";
import { factionLabel, membershipLabel, roleDef, roleName, ROLE_ORDER } from "../game/roles.ts";
import { ROLE_GUIDE } from "../game/role-guide.ts";
import { RULES } from "../game/rules.ts";
import { chapters, campaign } from "../game/scenarios.ts";
import type { SaveData } from "../game/storage.ts";
import { RoleGlyph } from "./glyphs.tsx";
import { RolePortrait } from "./RolePortrait.tsx";
import { english } from "./locale.ts";
import "./codex.css";

const sections = [
  { id: "roles", label: "角色图鉴", icon: "journalist" },
  { id: "rules", label: "规则详解", icon: "inspector" },
  { id: "achievements", label: "成就收集", icon: "sheriff" },
] as const;
const factions: Faction[] = ["town", "neutral", "evil"];

// Short descriptions stay visible even when the full case file is closed.
const specialties: Record<Exclude<RoleId, "godfather">, string> = {
  bellkeeper: "清点来客", roundsman: "奇偶夜轮班", lookout: "赴约接应", watcher: "辨认访客",
  doctor: "护理防袭", inspector: "查验阵营", tracker: "追查去向", sheriff: "判断可疑",
  medium: "问询亡者", bodyguard: "替人挡刀", confirmer: "一次验明", swapper: "对调门牌",
  journalist: "采访行踪", bystander: "无法冒称", registrar: "首夜验明", pathfinder: "偶夜追踪",
  hunter: "偶夜警戒", veteran: "奇夜警戒", bounty: "契约知情", scrambler: "颠倒善恶",
  scapegoat: "换取停袭", mafioso: "继任夜袭", janitor: "抹去身份", consigliere: "暗查身份",
  consort: "拦截行动", disguiser: "伪装阵营",
};

function matches(terms: string[], fields: string[]) {
  if (!terms.length) return true;
  const haystack = fields.flatMap(field => [field, english(field)]).join(" ").toLowerCase();
  return terms.every(term => haystack.includes(term));
}

function Emblem({ id }: { id: RoleId }) {
  return <span className="guide-emblem" aria-hidden="true"><RoleGlyph role={id} /></span>;
}

function Achievements({ save }: { save: SaveData }) {
  const solved = campaign.filter(item => save.completed.includes(item.id)).length;
  const badges = [
    { title: "入门调查员", task: "完成教学", count: Number(save.tutorialDone), target: 1 },
    { title: "第一份结案报告", task: "通关任一主线案件", count: Math.min(1, solved), target: 1 },
    ...chapters.map(chapter => ({
      title: chapter.title + " · 结案", task: `通关第 ${chapter.number} 章全部案件`,
      count: chapter.scenarios.filter(item => save.completed.includes(item.id)).length,
      target: chapter.scenarios.length,
    })),
    { title: "小镇编年史", task: "独立侦破所有主线案件", count: solved, target: campaign.length },
  ];
  return <section className="guide-badges">
    <h2>已解锁 <span>{badges.filter(b => b.count === b.target).length} / {badges.length}</span></h2>
    <p>使用指引结案会保留通关记录，成就只统计独立破案。</p>
    <ul>{badges.map(({ title, task, count, target }) =>
      <li key={title} data-earned={count === target}>
        <Emblem id="sheriff" />
        <div><strong>{title}</strong><small>{task}</small>
          <progress value={count} max={target} aria-label={title} />
        </div>
        <span>{count === target ? "已解锁" : `${count} / ${target}`}</span>
      </li>)}</ul>
  </section>;
}

export function CodexScreen({ save, onOpenRole, onOpenRule, onResume }: {
  save: SaveData;
  onOpenRole: (id: RoleId) => void;
  onOpenRule: (title: string) => void;
  onResume?: () => void;
}) {
  const [category, setCategory] = useState<typeof sections[number]["id"]>("roles");
  const [filter, setFilter] = useState<Faction | "all">("all");
  const [inMatch, setInMatch] = useState(false);
  const [query, setQuery] = useState("");
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const rules = RULES.filter(rule => matches(terms, [rule.title, ...rule.paragraphs]));
  const roster = save.match?.scenario.players ?? [];
  const roles = ROLE_ORDER.filter(id => id !== "godfather").filter(id => {
    const role = roleDef(id);
    if (inMatch && !roster.some(player => player.role === id)) return false;
    if (filter !== "all" && role.faction !== filter) return false;
    return matches(terms, [role.name, role.timing, membershipLabel(id), role.blurb, role.fake,
      specialties[id], ...Object.values(ROLE_GUIDE[id])]);
  });
  const noResults = category === "roles" ? !roles.length : category === "rules" && !rules.length;
  const placeholder = category === "roles" ? "搜索角色、能力或口供" : "搜索规则与关键词";

  return <main className="shell-width shell-main codex-view field-guide">
    <header className="guide-heading">
      <h1>图鉴</h1>
      {onResume && <button className="btn go" type="button" onClick={onResume}>继续本局</button>}
      <nav aria-label="图鉴分类">
        {sections.map(item => <button key={item.id} type="button" aria-pressed={category === item.id}
          onClick={() => { setCategory(item.id); setQuery(""); }}>
          <RoleGlyph role={item.icon} />{item.label}
        </button>)}
      </nav>
    </header>
    {category !== "achievements" && <div className="guide-tools">
      <label className="guide-search">
        <RoleGlyph role="confirmer" />
        <input type="search" aria-label={placeholder} placeholder={placeholder}
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {category === "roles" && <>
        <div className="guide-filters" role="group" aria-label="阵营">
          {(["all", ...factions] as const).map(faction => <button type="button" key={faction}
            aria-pressed={filter === faction} onClick={() => setFilter(faction)}>
            {faction === "all" ? "全部" : factionLabel(faction)}
          </button>)}
        </div>
        {roster.length > 0 && <label className="guide-roster">
          <input type="checkbox" checked={inMatch} onChange={event => setInMatch(event.target.checked)} />仅本局名册
        </label>}
      </>}
    </div>}
    {noResults && <div className="guide-empty">
      <p role="status">没有符合条件的条目</p>
      <button type="button" className="btn ghost" onClick={() => { setQuery(""); setFilter("all"); setInMatch(false); }}>重置筛选</button>
    </div>}
    {category === "roles" && factions.map(faction => {
      const group = roles.filter(id => roleDef(id).faction === faction);
      if (!group.length) return null;
      return <section key={faction} className={`guide-group guide-${faction}`}>
        <h2>{factionLabel(faction)} <span>{group.length}</span></h2>
        <div className="guide-grid">
          {group.map(id => <button type="button" key={id} aria-haspopup="dialog" onClick={() => onOpenRole(id)}>
            <RolePortrait role={id} />
            <span><strong>{roleName(id)}</strong><small>{specialties[id]}</small></span>
            {inMatch && <b>×{roster.filter(player => player.role === id).length}</b>}
          </button>)}
        </div>
      </section>;
    })}
    {category === "rules" && <div className="guide-grid guide-rules">
      {rules.map(rule => <button type="button" key={rule.title} aria-haspopup="dialog" onClick={() => onOpenRule(rule.title)}>
        <Emblem id={rule.icon} /><strong>{rule.title}</strong>
      </button>)}
    </div>}
    {category === "achievements" && <Achievements save={save} />}
  </main>;
}

function Profile({ id, compare }: { id: RoleId; compare: boolean }) {
  const role = roleDef(id);
  const guide = id !== "godfather" ? ROLE_GUIDE[id] : null;
  return <section className={`guide-profile guide-${role.faction}`}>
    <header>
      <span className="guide-painting"><RolePortrait role={id}/><Emblem id={id} /></span>
      <div>{compare && <h3>{role.name}</h3>}<p>{membershipLabel(id)}</p><small><span>发动时机</span> · {role.timing}</small></div>
    </header>
    <dl>
      <div><dt>能力</dt><dd>{role.blurb}</dd></div>
      <div><dt>{role.faction === "evil" ? "伪装口供示例" : "口供示例"}</dt><dd>{guide?.example ?? role.testimony}</dd></div>
      <div><dt>伪装辨别</dt><dd>{role.fake}</dd></div>
    </dl>
    {guide && !compare && <div className="role-clarifier">
      <h3>容易混淆</h3><strong>{guide.question}</strong><p>{guide.answer}</p>
    </div>}
  </section>;
}

export function RoleReference({ id }: { id: RoleId }) {
  const [other, setOther] = useState<RoleId | "">("");
  return <>
    <label className="guide-compare">对照角色
      <select value={other} onChange={event => setOther(event.target.value as RoleId | "")}>
        <option value="">选择另一位角色</option>
        {factions.map(faction => <optgroup key={faction} label={factionLabel(faction)}>
          {ROLE_ORDER.filter(role => role !== id && roleDef(role).faction === faction)
            .map(role => <option key={role} value={role}>{roleName(role)}</option>)}
        </optgroup>)}
      </select>
    </label>
    <div className="guide-profiles" data-paired={!!other}>
      <Profile id={id} compare={!!other} />
      {other && <Profile id={other} compare />}
    </div>
  </>;
}
