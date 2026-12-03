import { useId, useLayoutEffect, useRef } from "react";
import { NightStreet } from "./NightStreet.tsx";
import "./night-transition.css";

export function NightTransition({ stage, night, snow, onSkip }: {
  stage: "night" | "attack";
  night: number;
  snow: boolean;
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
        <div className="night-scene__art"><NightStreet snow={snow} attack={attack}/></div>
        <p className="night-scene__round">第 {night} 夜</p>
        <h2 id={titleId}>{attack ? "夜半惊声" : "入夜"}</h2>
        <p id={descriptionId} className="night-scene__description">
          {attack
            ? "远处传来一声惊叫。天亮后公布现场通报。"
            : snow ? "风雪盖过了山庄里的脚步声。" : "街灯下，一扇门轻轻开了。"}
        </p>
        <button className="night-scene__skip" type="button" data-sound="skip" onClick={onSkip} autoFocus>跳过</button>
      </div>
    </dialog>
  );
}
