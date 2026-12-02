// マンガの効果線を SVG のパスで作る。サーバーとブラウザで同じ絵になるよう、乱数は種つきにする

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => n.toFixed(1);

/** 集中線。中心に向かって細くなるくさびを放射状に並べる。inner は線の先端が止まる半径の範囲 */
export function focusLines(cx: number, cy: number, { n = 140, inner = [120, 200] as [number, number], outer = 900, width = 0.012, seed = 1, rx = 1, ry = 1 } = {}) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.03;
    const w = width * (0.4 + r() * 1.2);
    const rin = inner[0] + r() * (inner[1] - inner[0]);
    const tip = [cx + Math.cos(a) * rin * rx, cy + Math.sin(a) * rin * ry];
    const p1 = [cx + Math.cos(a - w) * outer, cy + Math.sin(a - w) * outer];
    const p2 = [cx + Math.cos(a + w) * outer, cy + Math.sin(a + w) * outer];
    d += `M${f(tip[0])} ${f(tip[1])}L${f(p1[0])} ${f(p1[1])}L${f(p2[0])} ${f(p2[1])}Z`;
  }
  return d;
}

/** 横に流れる速度線。右端から左へ細くなる */
export function speedLines(x0: number, x1: number, y0: number, y1: number, { n = 40, seed = 2, thick = 3 } = {}) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) {
    const y = y0 + r() * (y1 - y0);
    const len = (x1 - x0) * (0.25 + r() * 0.6);
    const start = x0 + r() * (x1 - x0 - len);
    const t = thick * (0.3 + r());
    d += `M${f(start)} ${f(y)}L${f(start + len)} ${f(y - t / 2)}L${f(start + len)} ${f(y + t / 2)}Z`;
  }
  return d;
}

/** トゲのあるフキダシや爆発の形。楕円のまわりを、外と内の半径で交互にたどる */
export function spiky(cx: number, cy: number, rx: number, ry: number, { n = 18, depth = 0.22, seed = 3 } = {}) {
  const r = rng(seed);
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const k = i % 2 === 0 ? 1 + r() * 0.12 : 1 - depth - r() * 0.08;
    pts.push(`${f(cx + Math.cos(a) * rx * k)},${f(cy + Math.sin(a) * ry * k)}`);
  }
  return pts.join(" ");
}

/** 丸いフキダシのしっぽ。楕円の縁の2点から、tx,ty へ伸びる三角形 */
export function tail(cx: number, cy: number, rx: number, ry: number, tx: number, ty: number, spread = 0.2) {
  const a = Math.atan2((ty - cy) / ry, (tx - cx) / rx);
  const p = (b: number) => `${f(cx + Math.cos(b) * rx * 0.92)},${f(cy + Math.sin(b) * ry * 0.92)}`;
  return `${p(a - spread)} ${f(tx)},${f(ty)} ${p(a + spread)}`;
}

export const poly = (pts: [number, number][]) => pts.map((p) => p.join(",")).join(" ");

export function bbox(pts: [number, number][]) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
