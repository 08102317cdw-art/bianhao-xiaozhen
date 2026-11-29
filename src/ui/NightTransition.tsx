import { useId, useLayoutEffect, useRef } from "react";
import "./night-transition.css";

export function NightTransition({ stage, night, victims, onSkip }: {
  stage: "night" | "attack";
  night: number;
  victims: number[];
  onSkip: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const attack = stage === "attack";

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="night-scene"
      data-stage={stage}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onSkip();
      }}
    >
      <div className="night-scene__inner">
        <div className="night-scene__art" aria-hidden="true">
          {attack ? (
            <span className="night-scene__impact"><i /><i /><i /></span>
          ) : (
            <span className="night-scene__lantern"><i /></span>
          )}
        </div>
        <p className="night-scene__round">第 {night} 夜</p>
        <h2 id={titleId}>{attack ? "夜袭" : "入夜"}</h2>
        <p id={descriptionId} className="night-scene__description">
          {attack
            ? (victims.length ? `${victims.map((seat) => `${seat}号`).join("、")}遭到夜袭。` : "夜袭结果将在黎明公布。")
            : "夜间行动开始，各角色按技能结算。"}
        </p>
        <button className="night-scene__skip" type="button" onClick={onSkip} autoFocus>跳过</button>
      </div>
    </dialog>
  );
}
