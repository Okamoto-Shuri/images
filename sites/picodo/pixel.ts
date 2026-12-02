// ドット絵の道具。16色のパレットで、図形を塗ってから黒の縁どりを自動でつける

export const PAL: Record<string, string> = {
  "0": "#000000",
  "1": "#1d2b53",
  "2": "#7e2553",
  "3": "#008751",
  "4": "#ab5236",
  "5": "#5f574f",
  "6": "#c2c3c7",
  "7": "#fff1e8",
  "8": "#ff004d",
  "9": "#ffa300",
  a: "#ffec27",
  b: "#00e436",
  c: "#29adff",
  d: "#83769c",
  e: "#ff77a8",
  f: "#ffccaa",
};

export type Grid = string[][];

export class Canvas {
  g: Grid;
  constructor(
    public w: number,
    public h: number,
  ) {
    this.g = Array.from({ length: h }, () => Array.from({ length: w }, () => "."));
  }
  px(x: number, y: number, c: string) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = c;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, c);
    return this;
  }
  circ(cx: number, cy: number, r: number, c: string) {
    for (let j = Math.floor(cy - r); j <= cy + r; j++)
      for (let i = Math.floor(cx - r); i <= cx + r; i++) if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r + r * 0.6) this.px(i, j, c);
    return this;
  }
  /** 文字列の行で直接描く（"." は透明） */
  rows(x: number, y: number, rows: string[]) {
    rows.forEach((row, j) => [...row].forEach((c, i) => c !== "." && this.px(x + i, y + j, c)));
    return this;
  }
  /** 塗られていないマスのうち、塗られたマスに上下左右で接するところを c で塗る */
  outline(c = "0") {
    const src = this.g.map((r) => [...r]);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (src[y][x] !== ".") continue;
        const n = [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ].some(([i, j]) => src[j]?.[i] && src[j][i] !== ".");
        if (n) this.g[y][x] = c;
      }
    return this;
  }
  done() {
    return this.g;
  }
}

/** 色ごとに 1×1 の四角をつないだ SVG パスにする（要素の数を減らすため） */
export function toPaths(grid: Grid) {
  const out: Record<string, string> = {};
  grid.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c === ".") return;
      out[c] = (out[c] ?? "") + `M${x} ${y}h1v1h-1z`;
    }),
  );
  return out;
}

export function drawGrid(ctx: CanvasRenderingContext2D, grid: Grid, ox: number, oy: number, flip = false) {
  const w = grid[0].length;
  grid.forEach((row, y) =>
    row.forEach((c, x) => {
      if (c === ".") return;
      ctx.fillStyle = PAL[c];
      ctx.fillRect(ox + (flip ? w - 1 - x : x), oy + y, 1, 1);
    }),
  );
}
