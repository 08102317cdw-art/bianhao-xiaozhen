import { useId, useLayoutEffect, useRef } from "react";
import { NightStreet } from "./NightStreet.tsx";
import { nightDistrict, NightPanorama } from "./NightPanorama.tsx";
import "./night-transition.css";

const captions = {
  town: [
    "街灯下，一扇门轻轻开了。",
    "路面映着灯火，门牌蒙了一层水汽。",
    "雨水沿着屋檐滴落，像有人在敲门。",
  ],
  blizzard: [
    "风雪盖过了山庄里的脚步声。",
    "窗上又结了霜，缆索在风里轻响。",
    "雪线又高了一寸，快要漫过门槛。",
  ],
  harbor: [
    "雾笛响过，灯塔的光又扫回了码头。",
    "光扫到船头，潮水正一点点退去。",
    "铜筒里那封信，闻起来像生锈的船锚。",
  ],
  express: [
    "车轮驶过铁桥，车厢里有人拉上了窗帘。",
    "空茶杯在小桌上，随着车轮轻轻跳动。",
    "玻璃窗上映着一张脸。是你自己。",
  ],
  clocktower: [
    "分针逼近午夜，钟楼的鸦群突然惊起。",
    "齿轮转过一格，纸灰从楼梯缝里飘下。",
    "在这里，连心跳都跟着钟摆走。",
  ],
};

export function NightTransition({ stage, night, scenarioId, onSkip }: {
  stage: "night" | "attack";
  night: number;
  scenarioId: string;
  onSkip: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const district = nightDistrict(scenarioId);
  const attack = stage === "attack";
  const lines = captions[district];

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
      data-district={district}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onSkip();
      }}
    >
      <div className="night-scene__inner">
        <div className="night-scene__art">{district === "town" || district === "blizzard"
          ? <NightStreet snow={district === "blizzard"} attack={attack}/>
          : <NightPanorama district={district}/>}
          <span className="night-film-time" aria-hidden="true"/></div>
        <p className="night-scene__round">第 {night} 夜</p>
        <h2 id={titleId}>{attack ? "夜半惊声" : "入夜"}</h2>
        <p id={descriptionId} className="night-scene__description">
          {attack ? "天亮后公布现场通报。" : lines[(night - 1) % lines.length]}
        </p>
        <button className="night-scene__skip" type="button" data-sound="skip" onClick={onSkip} autoFocus>跳过</button>
      </div>
    </dialog>
  );
}
