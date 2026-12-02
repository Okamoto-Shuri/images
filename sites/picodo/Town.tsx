"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { drawGrid } from "./pixel";
import { sfx } from "./sound";
import { CAT, KID, OBA, TILES } from "./sprites";
import Sprite from "./Sprite";

// 駅から店まで歩ける、見下ろしのまち。1マス 16px のタイルを 24 × 13 並べる

const MAP = [
  "TTTTTTTTTT~~~~TTTTTTTTTT",
  "TSSS..*...~~~~..rrr.RRRT",
  "TSSS...T..~~~~..wdw.FDFT",
  "T______________________T",
  "T.*....s.T....*..T..v..T",
  "T######.......#####....T",
  "========================",
  "-=-=-=-=-=-=-=-=-=-=-=-=",
  "========================",
  "T_..rrr...T...*..rrr...T",
  "T_..wdw..*....T..wdw.*.T",
  "T______________________T",
  "TTTTTTTTTTTTTTTTTTTTTTTT",
];
const W = MAP[0].length;
const H = MAP.length;
const KEY: Record<string, keyof typeof TILES> = {
  ".": "grass",
  "=": "road",
  "-": "roadline",
  _: "walk",
  "~": "water",
  T: "tree",
  "*": "flower",
  "#": "fence",
  r: "roof",
  w: "wall",
  d: "door",
  R: "shoproof",
  F: "shopfront",
  D: "shopdoor",
  S: "station",
  s: "sign",
  v: "vending",
};
const WALK = new Set([".", "_", "=", "-", "*"]);

type Talk = { at: [number, number][]; lines: string[] };
const NPC = { oba: [21, 3] as [number, number], cat: [4, 4] as [number, number], kid: [15, 10] as [number, number] };
const TALKS: Talk[] = [
  {
    at: [NPC.oba, [21, 2]],
    lines: [
      "おばあちゃん「いらっしゃい。よく きたねえ」",
      "「ピコ堂は 1958ねんから、ここで やってるんだよ」",
      "「おみせは 14じ から 18じはん まで。すいようびは おやすみ」",
      "「300えん もって、また おいで。あたりが でたら、もう1こ あげるよ」",
    ],
  },
  { at: [NPC.cat], lines: ["ねこ「にゃあ」", "（ピコ堂の かんばんねこ、タマ。まいにち ここで ひなたぼっこ している）"] },
  { at: [NPC.kid], lines: ["こども「300えんで なに かう？」", "「ぼくは さくさく棒を 30ぽん。…おかあさんに おこられた」"] },
  { at: [[7, 4]], lines: ["かんばん「→ ピコ堂 まで あと 3ぷん」"] },
  { at: [[20, 4]], lines: ["じどうはんばいき。つめたい ラムネ 80えん。", "…でも ラムネは おみせで かうと、ビー玉が とれるらしい。"] },
  {
    at: [
      [1, 1],
      [2, 1],
      [3, 1],
      [1, 2],
      [2, 2],
      [3, 2],
    ],
    lines: ["ピコえき。でんしゃは 1じかんに 2ほん。", "えきから ピコ堂までは、みちなりに みぎへ。"],
  },
];
const blocked = (x: number, y: number) =>
  x < 0 || y < 0 || x >= W || y >= H || !WALK.has(MAP[y][x]) || Object.values(NPC).some(([i, j]) => i === x && j === y);

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
type Dir = keyof typeof DIRS;
const KEYS: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };

export default function Town() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<[number, number]>([2, 3]);
  const [face, setFace] = useState<Dir>("right");
  const [frame, setFrame] = useState(0);
  const [focused, setFocused] = useState(false);
  const [talk, setTalk] = useState<{ lines: string[]; i: number } | null>(null);
  const [shown, setShown] = useState("");
  const held = useRef<Dir | null>(null);
  const posRef = useRef(pos);
  posRef.current = pos;
  const talkRef = useRef(talk);
  talkRef.current = talk;
  const faceRef = useRef(face);
  faceRef.current = face;

  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    MAP.forEach((row, y) => [...row].forEach((c, x) => drawGrid(ctx, TILES[KEY[c]], x * 16, y * 16)));
  }, []);

  const step = useCallback((d: Dir) => {
    if (talkRef.current) return;
    setFace(d);
    const [x, y] = posRef.current;
    const nx = x + DIRS[d][0];
    const ny = y + DIRS[d][1];
    if (blocked(nx, ny)) return;
    setPos([nx, ny]);
    setFrame((f) => 1 - f);
    sfx.step();
  }, []);

  // 向いている先、なければまわりの4マスから、話しかけられるものを探す
  const act = useCallback(() => {
    const t = talkRef.current;
    if (t) {
      sfx.blip();
      setTalk(t.i + 1 < t.lines.length ? { ...t, i: t.i + 1 } : null);
      return;
    }
    const [x, y] = posRef.current;
    const f = DIRS[faceRef.current];
    const around: [number, number][] = Object.values(DIRS).map(([dx, dy]) => [x + dx, y + dy]);
    const on = (k: Talk, pts: [number, number][]) => k.at.some(([a, b]) => pts.some(([i, j]) => a === i && b === j));
    // 向いている先を優先し、次にまわりの人（TALKS の並び順）
    const hit = TALKS.find((k) => on(k, [[x + f[0], y + f[1]]])) ?? TALKS.find((k) => on(k, around));
    if (hit) {
      sfx.blip();
      setTalk({ lines: hit.lines, i: 0 });
    }
  }, []);

  // 押しているあいだは、一定の間隔で1マスずつ進む
  useEffect(() => {
    const id = window.setInterval(() => held.current && step(held.current), 150);
    return () => window.clearInterval(id);
  }, [step]);

  // 会話の文字は1文字ずつ出す
  useEffect(() => {
    if (!talk) return setShown("");
    const line = talk.lines[talk.i];
    let n = 0;
    setShown("");
    const id = window.setInterval(() => {
      n++;
      setShown(line.slice(0, n));
      if (n % 2 === 0) sfx.talk();
      if (n >= line.length) window.clearInterval(id);
    }, 38);
    return () => window.clearInterval(id);
  }, [talk]);

  const onKey = (e: React.KeyboardEvent) => {
    const d = KEYS[e.key];
    if (d) {
      e.preventDefault();
      if (held.current !== d) {
        held.current = d;
        step(d);
      }
    } else if (e.key === " " || e.key === "Enter" || e.key === "z") {
      e.preventDefault();
      act();
    }
  };

  const at = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${100 / W}%`, height: `${100 / H}%` });

  return (
    <div>
      <div
        ref={box}
        tabIndex={0}
        role="application"
        aria-label="ピコ堂までのまち。やじるしキーで歩き、スペースキーで話しかけます"
        onKeyDown={onKey}
        onKeyUp={(e) => KEYS[e.key] === held.current && (held.current = null)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          held.current = null;
        }}
        className="relative aspect-[24/13] w-full overflow-hidden border-4 border-[#fff1e8] shadow-[0_0_0_4px_#000,8px_8px_0_4px_#000] outline-none"
      >
        <canvas ref={canvas} width={W * 16} height={H * 16} className="absolute inset-0 size-full [image-rendering:pixelated]" />
        {[
          [NPC.oba, OBA],
          [NPC.cat, CAT],
          [NPC.kid, KID[1]],
        ].map(([p, g], i) => (
          <div key={i} className="absolute" style={at(...(p as [number, number]))}>
            <Sprite grid={g as typeof OBA} className="size-full" />
          </div>
        ))}
        <div className="absolute transition-[left,top] duration-150 ease-linear" style={at(...pos)}>
          <Sprite grid={KID[frame]} flip={face === "left"} className="size-full" />
        </div>

        {!focused && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#000]/45">
            <span className="border-4 border-[#fff1e8] bg-[#1d2b53] px-5 py-3 font-dot text-[clamp(13px,1.6vw,18px)] text-[#fff1e8] shadow-[0_0_0_4px_#000]">
              ▶ クリックして あるく
            </span>
          </div>
        )}
        {talk && (
          <button
            onClick={act}
            className="absolute inset-x-[3%] bottom-[4%] min-h-[26%] border-4 border-[#fff1e8] bg-[#1d2b53] p-[2.5%] text-left font-dot text-[clamp(13px,1.8vw,22px)] leading-[1.6] text-[#fff1e8] shadow-[0_0_0_4px_#000]"
          >
            {shown}
            {shown.length === talk.lines[talk.i].length && <span className="ml-2 inline-block animate-blink">▼</span>}
          </button>
        )}
      </div>

      {/* スマホ用のボタン */}
      <div className="mt-8 flex items-center justify-between gap-6 font-dot text-[#fff1e8]">
        <p className="text-[13px] leading-[1.9] opacity-80 max-md:hidden">
          やじるしキー / WASD で あるく
          <br />
          Z・スペース で はなす
        </p>
        <div className="grid grid-cols-3 gap-1 md:hidden" aria-label="いどう">
          {(
            [
              ["", null],
              ["▲", "up"],
              ["", null],
              ["◀", "left"],
              ["", null],
              ["▶", "right"],
              ["", null],
              ["▼", "down"],
              ["", null],
            ] as [string, Dir | null][]
          ).map(([l, d], i) =>
            d ? (
              <button key={i} onClick={() => step(d)} className="size-11 border-2 border-[#fff1e8] bg-[#1d2b53] text-[16px] active:bg-[#29adff]" aria-label={d}>
                {l}
              </button>
            ) : (
              <span key={i} />
            ),
          )}
        </div>
        <button onClick={act} className="size-16 rounded-full border-4 border-[#fff1e8] bg-[#ff004d] text-[20px] shadow-[0_0_0_4px_#000] active:translate-y-0.5" aria-label="はなす">
          A
        </button>
      </div>
    </div>
  );
}
