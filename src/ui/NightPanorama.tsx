import { useId } from "react";

// All three locations share the moon and the same ridge, seen from different sides of town.
export function nightDistrict(scenarioId: string) {
  const prefix = scenarioId.split("-")[0];
  return prefix === "harbor" || prefix === "express" || prefix === "clocktower" || prefix === "blizzard" ? prefix : "town";
}

const range = (length: number) => Array.from({length}, (_, i) => i);
const noise = (i: number) => 0.5 + 0.5 * Math.sin(i * 173.193 + 37.9);
type District = ReturnType<typeof nightDistrict>;
type Paint = (name: string) => string;

function Rooftops({ fill, y, size, paint }: {fill: string; y: number; size: number; paint: Paint}) {
  return <g transform={`translate(0 ${y}) scale(${size})`}>
    {range(Math.ceil(950 / (49 * size))).map(i => {
      const h = Math.round(noise(i*3+2)*57 + 42);
      return <g key={i} transform={`translate(${i*49-19} ${-h})`}>
        <path fill={fill} d="M-4 1 9-16h5v-11h7v11h17L54 1h-4v120H0V1Z"/>
        <path fill={paint("hatch")} d="M-4 1 9-16h29L54 1Z"/>
        <path fill="none" stroke="#a6bfb6" opacity=".45" d="M-4 1 9-16h5M14-26h7M-3 2h47"/>
        {range(6).map(j => <path key={j} d="M0 0v9h5V0ZM0 3.5h5"
          transform={`translate(${9+(j%3)*13} ${12+Math.floor(j/3)*18})`}
          stroke="#112326" strokeWidth="1" fill={noise(i*5+j) > .76 ? "#edbe74" : "#15252b"} />)}
      </g>;
    })}
  </g>;
}

function Harbor({paint}: {paint: Paint}) {
  return <>
    <path d="M0 244H900V406H0Z" fill={paint("sea")}/>
    <g className="water-lines">
      {range(146).map(i => <path key={i} d={`M${(i*137.7)%891} ${245+noise(i)*146}h${8+noise(i*7+9)*42}`} stroke="#adc2ac" opacity={.1+.3*noise(17+i)} />)}
      {range(52).map(i => <path key={i} d={`M${249+Math.sin(i*7)*(16+i*1.45)} ${249+2.6*i}h${9+noise(i*7+5)*34}`} stroke="#ffe9ad" strokeWidth="2" opacity={.6-.01*i}/>)}
    </g>
    <path d="m486 258 36-12 21-1 37-25 46-6 43-28 45 7 60 28 25-8 51 17 50-1v35H512Z" fill="#172f34"/>
    <path d="m531 245 45-7-5 9 37-19 18-14-47 6Zm141-57-37 30 51-15 26-9Z" fill="#54767a"/>
    <g transform="translate(661 99)">
      <path d="M-34 122-18 1H18L34 122Z" fill="#a5aaa0"/>
      <path d="M-21 24H21L24 45H-24ZM-27 70H27L30 91H-30Z" fill="#883b31"/>
      <path d="M-34 122-18 1H18L34 122Z" fill={paint("hatch")}/>
      <path d="M-6 3H18L34 122H-9Z" fill="#14252c" opacity=".6"/>
      <path d="M-18 10h36M-25 3h50M-25-9v12m50-12V3m-50-11h50M-13 2v-25h26V2M-18-24 0-38l18 14ZM0-38v-11" fill="#1a3033" stroke="#10232a" strokeWidth="3"/>
      <path d="M-11-21H11V-3H-11Z" fill="#ffdf93"/>
      <path d="M-4-22v20M4-22v20" stroke="#653f28" strokeWidth="2"/>
      <path d="M-11 32h5v12h-5ZM-13 77h6v11h-6Z" fill="#f5c381" stroke="#152d32" strokeWidth="2"/>
      <g className="lighthouse-beam">
        <path d="M0-18-700-124V128L0-6Z" fill={paint("beam")}/>
        <path d="M0-18-700-124M0-6-700 128" stroke="#fff4c9" opacity=".4"/>
      </g>
      <circle cy="-12" r="72" fill={paint("glow")}/>
      <path d="M-97 126V97l34-25 27 23v31Z" fill="#1c383d"/>
      <path d="M-103 98-64 69l37 27-12 3-25-18-32 21Z" fill="#102127"/>
      <path d="M-82 103h8v10h-8Zm19 0h8v10h-8Z" fill="#f3c987" className="light-shutter"/>
    </g>
    <g className="fishing-boat">
      <path d="M127 278h258l-22 23H157Z M189 279v-21h64v21M184 257h75l-11-6h-55Z" fill="#112933"/>
      <path d="M272 278V145M277 182l-123 94m118-114 90 115m-90-53 57-7m-126 61V160M144 255l58-93 63 103" stroke="#12282e" strokeWidth="2" fill="none"/>
      <path d="M276 163v97l67 7Z" fill="#294951"/>
      <path d="M280 177v79l51 6Z" fill={paint("hatch")}/>
      <path d="M191 263h9v8h-9Zm17 0h9v8h-9Z" fill="#ffda82"/>
      <path stroke="#dfa971" d="m132 281 246 1M217 313h52m-84-5h135"/>
    </g>
    <path d="M900 286 470 324 110 400H900Z" fill="#13262a"/>
    {range(9).map(i=><path key={i} d={`M${200+i*48} ${400-i*10.5}l${i*15+126} ${105-i*6}`} stroke="#304549" strokeWidth="3"/>)}
    <g fill="#0c1d22">
      <path d="M0 311 170 362l89 38H0Z"/>
      <path d="M45 360V244h27v119Zm304 40v-91h23v91Zm228-60v-69h19v69Zm188-30v-78h18v78Z"/>
      <path d="M62 263q120 196 299 62 91 63 222-38 93 37 190-37 68 18 151-42" stroke="#0c1d22" strokeWidth="6" fill="none"/>
    </g>
  </>;
}

function Express({paint}: {paint: Paint}) {
  return <>
    <path d="M-42 247q214-68 457 53T940 247V410H-42Z" fill="#30515a"/>
    <path d="M-32 310q254 99 543 19t450-21v102H-32Z" fill="#18353c"/>
    <g className="express-train" transform="translate(0 244)">
      <g fill={paint("steam")} className="steam-trail">
        {range(21).map(i => <ellipse key={i} cx={188+i*31} cy={-100-i*2.2-noise(i)*9} rx={23+i*4} ry={17+i*2.4} opacity={.87-i*.035}/>)}
      </g>
      <path d="M173-97h24l-5 16v20h-14v-20ZM238-56v-24h25v24ZM286-77h78v61h-78Z" fill="#0d232a"/>
      <path d="M153-15v-41q0-9 10-9h127v50Z" fill="#152932" stroke="#0b212a" strokeWidth="5"/>
      <path d="M157-58h126M155-26h206M175-62v34m22-34v34m71-34v34" stroke="#ac8454" strokeWidth="2"/>
      <path d="M280-79h90v7h-90Zm-133 55h217v9H147Zm8 2-24 19h43v-19Z" fill="#0a1b20"/>
      <path d="M301-65h17v22h-17Zm25 0h17v22h-17Z" fill="#efb765"/>
      <path d="M149-47-248-127V41l397-74Z" fill={paint("beam")}/>
      <circle cx="149" cy="-40" r="45" fill={paint("glow")}/>
      <circle cx="149" cy="-40" r="6" fill="#fff7d5"/>
      {range(4).map(i => <g key={i} transform={`translate(${375+i*227} 0)`}>
        <path d="M0-19v-40q0-13 14-13h190q14 0 14 13v40ZM-18-18h258v5H-18Z" fill="#192b31" stroke="#0d232b" strokeWidth="4"/>
        <path d="M3-24h213M3-60h213" stroke="#a16e4d" strokeWidth="2"/>
        {range(8).map(j=><path key={j} d={`M${13+j*25}-54h17v20h-17Z`} fill={(i+j)%5 ? "#f8c783" : "#4f4534"} className={i===0&&j===0 ? "light-shutter" : ""}/>)}
        <circle cx="28" cy="-9" r="10" fill="#0d1d25"/><circle cx="194" cy="-9" r="10" fill="#0d1d25"/>
      </g>)}
      {range(4).map(i => <g key={i} transform={`translate(${194+45*i} -22)`}>
        <circle r="21" stroke="#425155" strokeWidth="2" fill="#0b2029"/>
        <g className="express-wheel"><path d="M0-17V17M-17 0H17M-12-12l24 24M-12 12l24-24" stroke="#4a5652" strokeWidth="3"/><circle r="5" fill="#ad8656"/></g>
      </g>)}
      <path className="coupling-rod" d="M195-22h135" stroke="#ceae72" strokeWidth="4" strokeLinecap="round"/>
    </g>
    <path d="M0 243H900v27H0Z" fill="#081d25"/>
    <path d="M0 250H900M0 267H900" stroke="#8b998f"/>
    {range(6).map(i => <g key={i} transform={`translate(${i*175-58} 269)`}>
      <path d="M0 143V0H175v143h-21V81C154-10 20-10 20 81v62Z" fill="#112831"/>
      <path d="M14 140V81C14-19 160-19 160 81v59" fill="none" stroke="#495552" strokeWidth="4"/>
      <path d="M0 4h175v7H0Z" fill={paint("hatch")}/>
    </g>)}
    <path d="M63 411V82M816 410V144M23 95h80M788 151h56" stroke="#0b2025" strokeWidth="12"/>
    <path d="M-70 115Q5 126 26 90 350 234 790 151L928 124M97 93Q363 257 840 148L922 111" fill="none" stroke="#0e1e23" strokeWidth="2"/>
  </>;
}

function Clocktower({paint}: {paint: Paint}) {
  return <>
    <Rooftops fill="#243d45" y={337} size={1.28} paint={paint}/>
    <g transform="translate(554 210)">
      <path d="M-81 196V-72l34-31h103l47 31v268Z" fill="#182d34"/>
      <path d="M-81 196V-72l154 2v266Z" fill="#3e565a"/>
      <path d="M-87-75-63-92l20-54 30-10L-3-200l11 44 32 10 18 54 20 17 32 1L72-127 27-164l-28-7-66 35Z" fill="#12272d"/>
      <path d="M-90-72H79l28 6M-43-146h83m-84 0-23 54H58M-26-146l-13 51m62-51 13 51m-40-51v51" fill="none" stroke="#8b967f" strokeWidth="2"/>
      <path d="M-68-70v270M61-70v270M-88 86H80l30-7M-83 100H75" fill="none" stroke="#192c31" strokeWidth="7"/>
      <path d="M-64 200V96H60v104Z" fill={paint("hatch")}/>
      {range(3).map(i=><path key={i} transform={`translate(${-35+i*33} 118)`} d="M-9 65V12L0 0l9 12v53Z" fill="#ffc973" stroke="#142b31" strokeWidth="4" className="light-shutter"/>)}
      <circle r="111" fill={paint("glow")} opacity=".5"/>
      <circle r="62" stroke="#162832" strokeWidth="7" fill="#ffdc8f"/>
      <circle r="56" stroke="#6e4223" strokeWidth="1" fill="none"/>
      {range(60).map(i=><path key={i} transform={`rotate(${6*i})`} d={i%5 ? "M0-54v4" : "M0-54v13"} stroke="#563d2a" strokeWidth={i%5?1:4}/>)}
      <path d="M0 11-4-31 0-39 4-31Z" fill="#2c2520"/>
      <path className="minute-hand" d="M0 14-3-43 0-50 3-43Z" fill="#992c1d"/>
      <circle r="5" fill="#2c2520"/>
    </g>
    <Rooftops fill="#10232a" y={471} size={1.36} paint={paint}/>
    <g className="departing-flock" fill="#11242a">
      {range(9).map(i=><g key={i} transform={`translate(${342+noise(4+i)*101} ${104+noise(i*5)*89}) rotate(${-25+noise(i)*34})`}>
        <path className="raven" style={{animationDelay: `${-i*.087}s`}} d="M0 0Q-5-8-15-4-3-2 0 5 5-4 15-6 6-7 0 0Z"/>
      </g>)}
    </g>
  </>;
}

export function NightPanorama({district}: {district: District}) {
  const id = useId();
  const paint: Paint = key => `url(#${id}-${key})`;
  const moonX = district === "express" ? 432 : 264;
  return <svg className="night-film" viewBox="0 0 900 400" aria-hidden="true">
    <defs>
      <linearGradient id={id+"-sky"} x2="0" y2="1">
        <stop stopColor="#091f2c"/><stop offset=".31" stopColor="#426b76"/><stop offset=".63" stopColor={district==="clocktower" ? "#c88c6d" : "#b6c2aa"}/><stop offset="1" stopColor="#253d46"/>
      </linearGradient>
      <linearGradient id={id+"-sea"} x2="0" y2="1"><stop stopColor="#58848a"/><stop offset="1" stopColor="#14353e"/></linearGradient>
      <linearGradient id={id+"-beam"}><stop stopColor="#ffe1a3" stopOpacity="0"/><stop offset="1" stopColor="#ffefb3" stopOpacity=".75"/></linearGradient>
      <radialGradient id={id+"-steam"}><stop stopColor="#d3dfce" stopOpacity=".72"/><stop offset="1" stopColor="#d3dfce" stopOpacity="0"/></radialGradient>
      <radialGradient id={id+"-glow"}><stop stopColor="#fff9d8"/><stop offset=".38" stopColor="#ffc86c" stopOpacity=".35"/><stop offset="1" stopColor="#ffe58b" stopOpacity="0"/></radialGradient>
      <pattern id={id+"-hatch"} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5 5 0" stroke="#0c2029" opacity=".45"/></pattern>
    </defs>
    <rect width="900" height="400" fill={paint("sky")}/>
    {range(61).map(i=><circle key={i} cx={noise(i*9)*900} cy={noise(i*47)*180} r={i%4===0?1.25:.65} fill="#ffecca" opacity=".8"/>)}
    <g transform={`translate(${moonX} 103)`}>
      <circle r="141" fill={paint("glow")} opacity=".7"/><circle r="48" fill="#ffeac6"/>
      <circle r="52" fill="none" stroke="#f7dfb1" opacity=".52"/>
      {range(7).map(i=><path key={i} d={`M${-86+noise(i)*15} ${16+i*5}h${95+noise(i+5)*64}`} stroke="#b0bba8" strokeWidth={2+i*.23} opacity=".68"/>)}
    </g>
    <path d="M-20 131 57 107l86 62 47-8 92 45 151-63 40 9 54-12 114 47 106-39 44 11L918 87v215H-20Z" fill="#587784"/>
    <path d="M-20 156 49 130l126 60 89 26 86-13 56-24 73 12 53-29 86 32 94-12 75 8 135-52v157H-20Z" fill="#375764"/>
    <Rooftops fill="#35535c" y={266} size={.66} paint={paint}/>
    <g className="mist-layer" fill="#c7d4c3" opacity=".24">{range(13).map(i=><ellipse key={i} cx={noise(7+i)*900} cy={193+noise(i*3)*37} rx={88+noise(i*5)*100} ry={2+noise(7+i)*6}/>)}</g>
    {district==="harbor" ? <Harbor paint={paint}/> : district==="express" ? <Express paint={paint}/> : <Clocktower paint={paint}/>}
  </svg>;
}
