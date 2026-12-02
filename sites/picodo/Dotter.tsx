"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PAL, type Grid } from "./pixel";
import { sfx } from "./sound";
import Sprite from "./Sprite";
import { ITEMS } from "./sprites";

// ドット絵のおかし工場：16×16マスに16色で、自分の駄菓子を描いて、棚に並べる
const N = 16;
const empty = (): Grid => Array.from({ length: N }, () => Array(N).fill("."));
const clone = (g: Grid): Grid => g.map((r) => [...r]);
type Tool = "pen" | "erase" | "fill";

export default function Dotter() {
  const [grid, setGrid] = useState<Grid>(() => clone(ITEMS[0].grid));
  const [color, setColor] = useState("8");
  const [tool, setTool] = useState<Tool>("pen");
  const [mirror, setMirror] = useState(true);
  const [name, setName] = useState("");
  const [price, setPrice] = useState(30);
  const [shelf, setShelf] = useState<{ id: number; grid: Grid; name: string; price: number }[]>([]);
  const down = useRef(false);
  const history = useRef<Grid[]>([]);

  useEffect(() => {
    const up = () => (down.current = false);
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const paint = (x: number, y: number) =>
    setGrid((g) => {
      const c = tool === "erase" ? "." : color;
      if (tool === "fill") {
        // 同じ色でつながっているマスを塗りつぶす
        const from = g[y][x];
        if (from === c) return g;
        const n = clone(g);
        const stack = [[x, y]];
        while (stack.length) {
          const [px, py] = stack.pop()!;
          if (px < 0 || py < 0 || px >= N || py >= N || n[py][px] !== from) continue;
          n[py][px] = c;
          stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
        }
        return n;
      }
      if (g[y][x] === c && (!mirror || g[y][N - 1 - x] === c)) return g;
      const n = clone(g);
      n[y][x] = c;
      if (mirror) n[y][N - 1 - x] = c;
      return n;
    });

  const start = (x: number, y: number) => {
    history.current = [...history.current.slice(-30), grid];
    down.current = true;
    sfx.blip();
    paint(x, y);
  };

  const undo = () => {
    const g = history.current.pop();
    if (g) setGrid(g);
  };

  const place = () => {
    sfx.pay();
    setShelf((s) => [...s.slice(-5), { id: Date.now(), grid: clone(grid), name: name.trim() || "なぞのおかし", price }]);
  };

  return (
    <section className="bg-[#7e2553] px-[5vw] py-[14vh]" data-dotter>
      <h2 className="text-[clamp(28px,3.6vw,48px)] leading-tight [text-shadow:4px_4px_0_#000]">おかしを つくろう</h2>
      <p className="mt-3 max-w-[560px] text-[14px] leading-[1.9] opacity-85">16いろの ドットで、じぶんだけの だがしを かいてみよう。できたら たなに ならべられるよ。</p>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[auto_1fr]">
        <div className="border-4 border-[#fff1e8] bg-[#1d2b53] p-3 shadow-[0_0_0_4px_#000]">
          <div
            className="grid w-[min(80vw,384px)] touch-none select-none"
            style={{ gridTemplateColumns: `repeat(${N}, 1fr)`, backgroundImage: "repeating-conic-gradient(#2a3a66 0 25%, #22305a 0 50%)", backgroundSize: "12.5% 12.5%" }}
            onPointerLeave={() => (down.current = false)}
          >
            {grid.map((row, y) =>
              row.map((c, x) => (
                <button
                  key={`${x}-${y}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    (e.target as Element).releasePointerCapture?.(e.pointerId);
                    start(x, y);
                  }}
                  onPointerEnter={() => down.current && tool !== "fill" && paint(x, y)}
                  className="aspect-square"
                  style={{ background: c === "." ? "transparent" : PAL[c] }}
                  aria-label={`${x + 1},${y + 1}`}
                />
              )),
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className={`grid w-fit grid-cols-8 gap-1.5`}>
            {Object.entries(PAL).map(([k, v]) => (
              <button
                key={k}
                onClick={() => (setColor(k), tool === "erase" && setTool("pen"))}
                className={`size-9 border-2 ${color === k && tool !== "erase" ? "border-[#fff1e8] shadow-[0_0_0_2px_#000]" : "border-black"}`}
                style={{ background: v }}
                aria-label={`いろ ${k}`}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-[13px]">
            {(
              [
                ["pen", "ペン"],
                ["fill", "ぬりつぶし"],
                ["erase", "けしゴム"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} onClick={() => setTool(k)} className={`border-2 border-black px-3 py-2 ${tool === k ? "bg-[#ffec27] text-black" : "bg-[#1d2b53]"}`}>
                {l}
              </button>
            ))}
            <button onClick={() => setMirror((m) => !m)} className={`border-2 border-black px-3 py-2 ${mirror ? "bg-[#29adff] text-black" : "bg-[#1d2b53]"}`}>
              さゆう たいしょう {mirror ? "ON" : "OFF"}
            </button>
            <button onClick={undo} className="border-2 border-black bg-[#1d2b53] px-3 py-2">
              もどす
            </button>
            <button onClick={() => ((history.current = [...history.current, grid]), setGrid(empty()))} className="border-2 border-black bg-[#1d2b53] px-3 py-2">
              まっさら
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div className="grid size-24 place-items-center border-4 border-black bg-[#fff1e8]">
              <Sprite grid={grid} className="size-16" />
            </div>
            <label className="text-[13px]">
              なまえ
              <input value={name} maxLength={8} onChange={(e) => setName(e.target.value)} placeholder="なぞのおかし" className="mt-1 block w-40 border-4 border-black bg-[#fff1e8] px-2 py-1.5 text-[15px] text-black outline-none" />
            </label>
            <label className="text-[13px]">
              ねだん {price}えん
              <input type="range" min={10} max={200} step={10} value={price} onChange={(e) => setPrice(+e.target.value)} className="mt-2 block w-40 accent-[#ffec27]" />
            </label>
            <motion.button whileTap={{ scale: 0.94 }} onClick={place} className="border-4 border-black bg-[#ff004d] px-5 py-3 text-[15px] shadow-[4px_4px_0_#000]">
              たなに ならべる
            </motion.button>
          </div>
          <div className="flex gap-2 text-[12px]">
            <span className="opacity-70">おてほん：</span>
            {ITEMS.slice(0, 5).map((it) => (
              <button key={it.id} onClick={() => ((history.current = [...history.current, grid]), setGrid(clone(it.grid)))} className="grid size-9 place-items-center border-2 border-black bg-[#fff1e8]" aria-label={it.name}>
                <Sprite grid={it.grid} className="size-7" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* つくったおかしの棚 */}
      <div className="mt-10 border-4 border-[#fff1e8] bg-[#ab5236] p-4 shadow-[0_0_0_4px_#000]">
        <p className="text-[13px]">あなたの たな</p>
        <div className="mt-3 flex min-h-[112px] flex-wrap items-end gap-4 border-b-8 border-[#5f574f] pb-2">
          <AnimatePresence>
            {shelf.map((s) => (
              <motion.div key={s.id} className="flex w-20 flex-col items-center" initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 400, damping: 14 }}>
                <Sprite grid={s.grid} className="size-16" />
                <span className="mt-1 w-full truncate text-center text-[11px]">{s.name}</span>
                <span className="font-pixel text-[10px] text-[#ffec27]">{s.price}えん</span>
              </motion.div>
            ))}
          </AnimatePresence>
          {!shelf.length && <p className="self-center text-[12px] opacity-60">まだ なにも ならんでいません</p>}
        </div>
      </div>
    </section>
  );
}
