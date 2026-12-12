import { useLayoutEffect, useRef } from "react";

// 固定在同一取景框内构图，远山、街面和近处门廊各自随镜头移动。
const W = 640, H = 310;
const sat = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const t = sat(n); return t * t * (3 - 2 * t); };
const noise = (seed: number) => { const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };

function paint(ctx: CanvasRenderingContext2D, t: number, snow: boolean, attack: boolean) {
  const wind = attack ? t + 2.7 : t;
  const push = attack ? 1 + .18 * ease(t / .74) : ease(t / 2.65);
  const door = attack ? 1 - ease((t - .13) / .32) : ease((t - .55) / .92);
  function shape(color: string, ...xy: number[]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(xy[0], xy[1]);
    for (let i = 2; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1]);
    ctx.closePath();
    ctx.fill();
  }
  function line(color: string, width: number, ...xy: number[]) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(xy[0], xy[1]);
    for (let i = 2; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1]);
    ctx.stroke();
  }
  function rect(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
  }
  function glow(x: number, y: number, radius: number, core: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, core); g.addColorStop(1, "transparent");
    ctx.fillStyle = g; ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
  }
  function pine(x: number, y: number, height: number, color: string) {
    const r = height * .24;
    shape(color, x,y-height, x+r*.58,y-height*.53, x+r*.32,y-height*.55, x+r*.84,y-height*.27,
      x+r*.55,y-height*.3, x+r,y, x-r,y, x-r*.53,y-height*.29, x-r*.84,y-height*.26,
      x-r*.31,y-height*.55, x-r*.6,y-height*.52);
  }
  const sky = ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0, attack ? "#22232e" : "#132637");
  sky.addColorStop(.54, snow ? "#809a9f" : "#66878a");
  sky.addColorStop(1, "#374f54");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-push * 3, 0);
  for (let i = 0; i < 39; i++) rect("#b8c7bd", noise(i)*W, noise(60+i)*110, i%5 ? 1 : 1.7, 1);
  glow(231,64,87,"#d9dab64f");
  ctx.fillStyle = "#eae1bf"; ctx.beginPath(); ctx.arc(231,64,22,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#c3c4aa";
  for(let i=0;i<11;i++){
    const angle=noise(420+i)*Math.PI*2, r=noise(440+i)*17;
    ctx.beginPath();ctx.arc(231+Math.cos(angle)*r,64+Math.sin(angle)*r,.7+noise(470+i)*1.9,0,Math.PI*2);ctx.fill();
  }
  for (let i=0; i<7; i++) {
    const x = 204 + noise(i+104)*16 + wind*1.8;
    rect("#9eb3af77", x, 65+i*3, 49-i*4, 1.1);
  }
  shape("#587783", -10,141, 44,108, 90,114, 153,72, 211,116, 276,85, 313,100, 365,60, 430,115, 491,85, 563,117, 657,78, 658,199, -10,199);
  shape("#496873",153,72,150,84,154,88,135,104,160,95,181,93);
  shape("#496873",365,60,353,82,357,87,335,105,367,89,384,83);
  if(snow) {
    shape("#adbfbd",111,100,153,72,183,96,156,86,147,90,150,83);
    shape("#adbfbd",328,85,365,60,399,90,370,75,361,79,364,70);
    for(let i=0;i<55;i++) pine(i*13-12,151+noise(i+20)*8,18+noise(i+22)*28,"#395863");
  } else {
    for(let i=0;i<24;i++) {
      const x = i*28-12, y = 127-noise(i+14)*26;
      rect("#405f69", x,y,24,160-y);
      shape("#405f69",x-3,y, x+10,y-9, x+27,y);
      if(i%4===1) rect("#c7b894",x+9,y+6,3,4);
    }
    // 远处的报时塔固定于天际线，透视消失点位于塔脚。
    rect("#304e59",285,86,13,70);
    shape("#304e59",282,87,291,66,301,87);
    ctx.fillStyle="#d8c69f"; ctx.beginPath();ctx.arc(291.5,94,4.3,0,Math.PI*2);ctx.fill();
    line("#384b4d",1,291,91,291,94,294,95);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(290,155);ctx.scale(1+push*.045,1+push*.045);ctx.translate(-290,-155);
  shape(snow ? "#7e9194" : "#536769", -30,176,310,148,675,170,675,330,-30,330);
  shape(snow ? "#586e77" : "#394d52", -50,330,285,150,308,149,650,330);
  for(let row=0;row<15;row++) {
    const y=154+row*row*.83;
    for(let col=-4;col<5;col++) {
      const x=291+(col+(row%2)*.47)*(4+row*4.4);
      line(snow?"#a5b4b079":"#84908a65",.6+row*.064,x,y,x+2+row*1.9,y+.4);
    }
  }
  for (let i=0;i<5;i++) {
    const x=238-i*57, base=158+i*10, height=30+i*10, w=32+i*6;
    const top=base-height;
    shape("#304953",x-w,top+1,x,top+5,x,base,x-w,base+5);
    shape("#46616a",x,top+5,x+w*.36,top-1,x+w*.36,base-2,x,base);
    shape(snow?"#a1b2b1":"#273e49",x-w-4,top+2,x-w*.72,top-13,x-2,top-9,x+w*.42,top,x,top+6);
    line("#93a19a",.9,x-w-3,top+2,x,top+6,x+w*.37,top+.5);
    rect("#344750",x-w*.8,top-17,4+i,9);
    for(let j=0;j<4;j++) line("#8b979067",.8,x-w*.71+j*6,top-12+j*.4,x-w*.95+j*6,top+1+j*.4);
    for(let j=0;j<2;j++){
      const wx=x-w*(j ? .31 : .89), wy=top+12+j*2, ww=5+i*1.3, wh=7+i*1.65;
      rect("#233941",wx-1.2,wy-1.2,ww+2.4,wh+2.4);
      rect(j ? "#889693" : "#ccb78a",wx,wy,ww,wh);
      line("#405056",1,wx+ww*.48,wy,wx+ww*.48,wy+wh);
      line("#405056",1,wx,wy+wh*.55,wx+ww,wy+wh*.55);
    }
    shape("#253b44",x-w*.54,base-height*.48,x-w*.36,base-height*.47,x-w*.36,base+2,x-w*.54,base+2);
  }
  for(let i=0;i<5;i++) {
    const x=346+i*26, base=155+i*6;
    if(snow) pine(x,base,(i+2)*12,"#294750");
    else {
      shape("#3b545a",x,base-26-i*5,x+23,base-31-i*5,x+23,base+4,x,base);
      shape("#253f48",x-2,base-25-i*5,x+7,base-38-i*5,x+26,base-32-i*5);
    }
  }
  // 栏杆、街灯与水雾沿街巷的纵深布置。
  line("#203c43",2,26,210,221,161);
  for(let i=0;i<9;i++){const f=i/9;const x=28+f*188,y=222-f*57;line("#253f47",3-f*2,x,y,x,y-(18-f*11));}
  for(let i=0;i<3;i++){
    const x=99+i*65, y=203-i*19, h=54-i*14;
    line("#20343b",2.8-i*.55,x,y,x,y-h,x+5,y-h-4,x+10,y-h-4);
    glow(x+10,y-h,16-i*3,"#f3ce8966");
    shape("#d9c79b",x+7,y-h-2,x+13,y-h-2,x+12,y-h+4,x+8,y-h+4);
  }
  const fog = ctx.createRadialGradient(0,0,0,0,0,1);
  fog.addColorStop(0,"#c2c9b85e");fog.addColorStop(1,"transparent");
  for(let i=0;i<3;i++){
    ctx.save();ctx.translate(150+i*118+wind*(5-i),147+i*9);ctx.scale(115,6+i*2);
    ctx.fillStyle=fog;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  // Rain catches the amber reflections of the lamps. On the ridge, a cable car
  // instead crosses the pass with a lagging, pendular sway.
  if (snow) {
    ctx.save();
    ctx.strokeStyle="#162933";ctx.lineWidth=1.3;
    ctx.beginPath();ctx.moveTo(-12,6);ctx.quadraticCurveTo(280,129,658,-29);ctx.stroke();
    const u=.17+wind*.03;
    const x=-12*(1-u)**2+560*u*(1-u)+658*u*u;
    const y=6*(1-u)**2+258*u*(1-u)-29*u*u;
    ctx.translate(x,y);
    ctx.rotate(.055*Math.sin(wind*5));
    line("#152831",1.4,0,0,0,8);
    rect("#233c42",-13,7,26,15);
    rect("#303939",-11,10,22,10);
    for(let i=0;i<3;i++)rect("#fab56e",-10+7*i,10,5,6);
    line("#becdc3",1.3,-12,7,12,7);
    ctx.restore();
  } else {
    for (let i=0;i<48;i++) {
      const x=204+noise(40+i)*85, y=173+noise(20+i)*129;
      line("#edc98147",1.1,x,y,x+noise(i)*17,y);
    }
    for(let i=0;i<9;i++) {
      const age=(wind*.82+noise(99+i))%1;
      ctx.strokeStyle=`rgba(178,201,189,${.45*(1-age)})`;ctx.lineWidth=.8;
      ctx.beginPath();ctx.ellipse(16+noise(i)*435,200+noise(82+i)*110,1+age*16,1+age*3,0,0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.restore();
  ctx.save();ctx.translate(-push*9,push*2);
  // 门廊的背光从门缝中投出；夜袭时沿同一铰链合门。
  shape("#1b313a",444,-15,670,-15,670,349,444,242);
  shape("#34464b",428,51,570,-2,668,-3,668,45,435,95);
  shape(snow?"#c3ceca":"#617477",419,49,557,-3,580,-3,429,61);
  line("#81918b",2,431,74,650,-4);
  for(let i=0;i<10;i++) line("#476064",1,448,99+i*13,656,44+i*20);
  shape("#101f29",481,101,553,77,553,278,481,244);
  shape("#e6b775",485,104,548,84,548,273,485,242);
  const gap=3+door*40;
  shape("#293938",485+gap,104+door*4,548,84,548,273,485+gap,242-door*14);
  line("#766c53",2,488+gap,113+door*4,542,96);
  line("#8d8061",2,488+gap,231-door*12,542,254);
  const panel=gap/63;
  for(let i=0;i<2;i++) {
    const y=112+i*69;
    line("#617066",1.4,490+gap,y+8,541,y-8+panel*6,541,y+42,490+gap,y+47,490+gap,y+8);
  }
  rect("#dec089",490+gap,177,3.3,2.5);
  ctx.save();ctx.globalAlpha=.28+door*.45;
  const spill=ctx.createLinearGradient(367,314,500,237);
  spill.addColorStop(0,"#e0bb7400");spill.addColorStop(1,"#eecb8a");
  ctx.fillStyle=spill;ctx.beginPath();ctx.moveTo(485,242);ctx.lineTo(485+gap,243+door*15);ctx.lineTo(380+door*25,326);ctx.lineTo(340-door*60,326);ctx.closePath();ctx.fill();ctx.restore();
  // 悬灯与支架分别绘制；灯笼在夜风中轻摆。
  line("#1b2b31",4,455,75,433,69,412,75);
  const sinceSlam = Math.max(0,t-.4);
  const swing = attack ? Math.sin(sinceSlam*24)*Math.exp(-sinceSlam*7)*.24 : 0;
  ctx.save();ctx.translate(412,75);ctx.rotate(Math.sin(wind*3.5+.4)*.042+swing);
  line("#263339",2,0,0,0,10);
  glow(0,24,43,attack?"#dd9a5c47":"#ffd39167");
  shape("#243238",-10,15,-4,10,4,10,10,15);
  shape("#ffd692",-7,16,7,16,5,32,-5,32);
  line("#383b34",1.6,0,16,0,32);line("#222e30",3,-6,33,6,33);
  ctx.restore();ctx.restore();
  for(let i=0;i<(snow?113:74);i++){
    const z=.35+noise(700+i)*.75;
    const x=((noise(800+i)*W+wind*z*(snow?41:-62))%(W+14))-7;
    const y=(noise(900+i)*H+wind*z*(snow?48:336)+H)%(H+5);
    if(snow) line("#e5ede4aa",z*1.65,x,y,x+z*2,y+z*3.6);
    else line("#d2e2da55",.74*z,x,y,x-z*1.7,y+z*9);
  }
  const vignette=ctx.createRadialGradient(295,147,75,315,142,376);
  vignette.addColorStop(0,"transparent");vignette.addColorStop(1,"#09131dc4");
  ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
}

export function NightStreet({ snow, attack }: { snow: boolean; attack: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    const duration = attack ? .79 : 2.7;
    let request = 0;
    function draw(now: number) {
      const t = motion.matches ? duration : Math.min(duration, (now-start)/1000);
      paint(ctx!, t, snow, attack);
      if (t < duration) request = requestAnimationFrame(draw);
    }
    function resize() {
      cancelAnimationFrame(request);
      const ratio = Math.min(2, devicePixelRatio || 1);
      el!.width = Math.max(1, Math.round(el!.clientWidth * ratio));
      el!.height = Math.max(1, Math.round(el!.clientHeight * ratio));
      ctx!.setTransform(el!.width/W,0,0,el!.height/H,0,0);
      draw(performance.now());
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    motion.addEventListener("change",resize);
    resize();
    return () => { cancelAnimationFrame(request); observer.disconnect(); motion.removeEventListener("change",resize); };
  }, [snow,attack]);
  return <canvas className="night-film" ref={canvas} aria-hidden="true"/>;
}
