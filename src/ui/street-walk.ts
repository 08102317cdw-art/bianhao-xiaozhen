export interface Point { x: number; y: number }

export function streetWalk(start: Point, end: Point) {
  const lane = start.x + (end.x < start.x ? -48 : 48);
  const curb = (p: Point) => ({ x: p.x, y: p.y + 16 });
  const points = [{ x: start.x, y: start.y + 4 }, curb(start)];
  if (start.y !== end.y) points.push({ x: lane, y: start.y + 16 }, { x: lane, y: end.y + 16 });
  points.push(curb(end), { x: end.x, y: end.y + 4 });
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x-points[i].x, p.y-points[i].y));
  const distance = lengths.reduce((a,b) => a+b,0);
  const movingMs = Math.min(1420, 470 + distance * 3);
  const turnMs = 65, departMs = 240;
  const duration = movingMs + turnMs * (lengths.length-1);
  const stops = [{ ...points[0], time: 0 }];
  const prints: { x: number; y: number; angle: number; time: number }[] = [];
  let walked = 0, nextPrint = 6, time = 0;
  for (let i=0; i<lengths.length; i++) {
    const a = points[i], b = points[i+1], length = lengths[i];
    const dx = (b.x-a.x)/length, dy = (b.y-a.y)/length;
    // 左右脚随路段旋转。转角稍停，脚印与行人共用这条时间线。
    while (nextPrint < walked + length) {
      const step = nextPrint-walked, side = prints.length%2 ? 1.5 : -1.5;
      prints.push({ x: a.x+dx*step-dy*side, y: a.y+dy*step+dx*side,
        angle: Math.atan2(dy,dx)*180/Math.PI, time: departMs+time+step/distance*movingMs });
      nextPrint += 7.8;
    }
    walked += length;
    time += length/distance*movingMs;
    stops.push({ ...b, time });
    if (i < lengths.length-1) { time += turnMs; stops.push({ ...b, time }); }
  }
  return { path: points.map((p,i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" "),
    stops, prints, duration, departMs, arrival: departMs+duration };
}
