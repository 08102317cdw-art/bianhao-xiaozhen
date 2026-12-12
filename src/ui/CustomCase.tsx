import { useEffect, useRef } from "react";
import { AFFILIATIONS, affiliationOfRole, factionLabel, factionOfRole, roleName, ROLE_ORDER } from "../game/roles.ts";
import { investigations, investigationFor } from "../game/investigation.ts";
import { RolePortrait } from "./RolePortrait.tsx";
import type { TownAudio } from "../audio.ts";
import { roleLines } from "../game/voice-scenes.ts";
import { voiceForRole } from "../game/testimony-voice.ts";
import { playSceneLine } from "./testimony-audio.ts";
import { createCustomCase, customCaseError, customCaseLimits, defaultCustomCase, type CustomCaseDraft } from "../game/skirmish.ts";
import type { Faction, RoleId, Scenario } from "../game/types.ts";

const factions: Faction[] = ["town", "neutral", "evil"];
const availableRoles = factions.map((faction) => ({
  faction,
  roles: ROLE_ORDER.filter((role) => factionOfRole(role) === faction),
}));

export function CustomCase({ audio, draft, onChange, onReview }: {
  audio: TownAudio;
  draft: CustomCaseDraft;
  onChange: (draft: CustomCaseDraft) => void;
  onReview: (scenario: Scenario) => void;
}) {
  const tool = investigationFor(draft);
  const error = customCaseError(draft);
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stop.current?.(), []);
  function castRole(index: number, role: RoleId) {
    setRoles(draft.roles.map((entry, at) => at === index ? role : entry));
    stop.current = playSceneLine(audio,voiceForRole(role),roleLines[role][0]);
  }
  function setRoles(roles: RoleId[]) {
    onChange({ ...draft, roles, inquiries: Math.min(draft.inquiries, roles.length) });
  }

  return (
    <form id="custom-case-form" className="case-editor" onSubmit={(event) => {
      event.preventDefault();
      if (!error) onReview(createCustomCase(draft));
    }}>
      <label>案件名称<input maxLength={24} placeholder="自制案件" value={draft.title} onChange={(event) => onChange({ ...draft, title: event.target.value })} /></label>
      <div className="case-editor-settings">
        <label>复现种子<input placeholder="留空则每局随机" inputMode="numeric" maxLength={9} value={draft.seed} onChange={(event) => onChange({ ...draft, seed: event.target.value.replace(/\D/g, "") })} /></label>
        <label>每日问询次数
          <select value={draft.inquiries} onChange={(event) => onChange({ ...draft, inquiries: Number(event.target.value) })}>
            {Array.from({ length: draft.roles.length }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
          </select>
        </label>
      </div>
      <fieldset className="editor-investigation">
        <legend>专属调查</legend>
        <div>
          <button type="button" aria-pressed={!tool} onClick={() => onChange({...draft, investigation: undefined})}>经典</button>
          {(["harbor", "express", "clocktower"] as const).map(key =>
            <button key={key} type="button" aria-pressed={draft.investigation === key}
              onClick={() => onChange({...draft, investigation: key})}>{investigations[key].title}</button>
          )}
        </div>
        {tool && <p aria-live="polite">{tool.description}</p>}
      </fieldset>
      <fieldset>
        <legend>角色名册（{draft.roles.length} 人）</legend>
        <div className="case-editor-roster">
          {draft.roles.map((role, index) => (
            <div className="case-editor-row" key={index}>
              <RolePortrait role={role} />
              <select aria-label={`名册第 ${index + 1} 项角色`} value={role} onChange={(event) => castRole(index,event.target.value as RoleId)}>
                {availableRoles.map((group) => <optgroup label={factionLabel(group.faction)} key={group.faction}>
                  {group.roles.map((entry) => <option key={entry} value={entry}>{roleName(entry)} · {AFFILIATIONS[affiliationOfRole(entry)].name}</option>)}
                </optgroup>)}
              </select>
              <button type="button" data-sound="erase" className="case-editor-remove" aria-label={`移除第 ${index + 1} 项角色`} disabled={draft.roles.length <= customCaseLimits.min} onClick={() => setRoles(draft.roles.filter((_, at) => at !== index))}>×</button>
            </div>
          ))}
        </div>
        <div className="case-editor-tools">
          <button className="btn ghost" type="button" data-sound="drop" disabled={draft.roles.length >= customCaseLimits.max} onClick={() => setRoles([...draft.roles, "bystander"])}>添加角色</button>
          <button className="btn ghost" type="button" data-sound="peek" onClick={() => onChange({ ...draft, roles: defaultCustomCase().roles })}>随机名册</button>
        </div>
      </fieldset>
      {error ? <p className="case-editor-error" role="status">{error}</p> : null}
    </form>
  );
}
