"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SiteChrome from "@/components/SiteChrome";
import { charsIn } from "@/lib/anim";
import { COLORS, SHAPES, tsumikiState, type Block, type Shape } from "./state";
import Shake from "./Shake";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const GOAL = 4;
const MAX_BLOCKS = 140;

type Product = {
  name: string;
  age: string;
  price: number;
  body: string;
  mix: [Shape, number][];
  palette: string[];
};
const PRODUCTS: Product[] = [
  {
    name: "はじめてのつみき",
    age: "1歳から",
    price: 6600,
    body: "白木の20ピース。角を大きく落として、口に入れても安心な仕上げにしました。",
    mix: [
      ["cube", 8],
      ["plank", 4],
      ["pillar", 4],
      ["roof", 2],
      ["ball", 2],
    ],
    palette: ["#e2c79b"],
  },
  {
    name: "いろつみき",
    age: "2歳から",
    price: 9900,
    body: "4色に染めた30ピース。染料は植物由来で、木目が透けて見えます。",
    mix: [
      ["cube", 14],
      ["plank", 6],
      ["pillar", 4],
      ["roof", 4],
      ["ball", 2],
    ],
    palette: ["#e4572e", "#2e6fdb", "#f2b705", "#3a9d5d"],
  },
  {
    name: "おしろ",
    age: "3歳から",
    price: 14300,
    body: "柱と屋根を多めにした42ピース。高く積むほど、崩れたときの音も大きくなります。",
    mix: [
      ["cube", 12],
      ["plank", 10],
      ["pillar", 12],
      ["roof", 8],
    ],
    palette: ["#e2c79b", "#e2c79b", "#e4572e"],
  },
  {
    name: "ころころ",
    age: "3歳から",
    price: 8800,
    body: "たまと板の組み合わせ。坂をつくって、たまを転がして遊びます。",
    mix: [
      ["ball", 10],
      ["plank", 8],
    ],
    palette: ["#f2b705", "#e2c79b", "#2e6fdb"],
  },
];

let uid = 0;
const makeBlock = (shape: Shape, color: string): Block => ({
  id: ++uid,
  shape,
  color,
  x: (Math.random() - 0.5) * 7,
  z: (Math.random() - 0.5) * 3,
});

function initialBlocks() {
  const out: Block[] = [];
  for (let i = 0; i < 18; i++) out.push(makeBlock(SHAPES[i % 5].key, COLORS[i % COLORS.length].key));
  return out;
}

function ShapeIcon({ shape }: { shape: Shape }) {
  const c = "fill-current";
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      {shape === "cube" && <rect x={5} y={5} width={14} height={14} rx={1.5} className={c} />}
      {shape === "plank" && <rect x={2} y={10} width={20} height={5} rx={1} className={c} />}
      {shape === "pillar" && <rect x={8.5} y={3} width={7} height={18} rx={3.5} className={c} />}
      {shape === "roof" && <path d="M3 19 L12 5 L21 19 Z" className={c} />}
      {shape === "ball" && <circle cx={12} cy={12} r={7.5} className={c} />}
    </svg>
  );
}

const btn = "rounded-full px-4 py-2.5 text-[13px] font-bold transition-colors";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [color, setColor] = useState(COLORS[1].key);
  const [zeroG, setZeroG] = useState(false);
  const [quake, setQuake] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const [sound, setSound] = useState(false);
  const [height, setHeight] = useState(0);
  const [best, setBest] = useState(0);
  const [catalog, setCatalog] = useState(false);
  const [shakeRun, setShakeRun] = useState(0);

  // 高さは Scene が毎フレーム測っている。表示は 5 回/秒で十分
  useEffect(() => {
    const id = window.setInterval(() => {
      const h = tsumikiState.height;
      setHeight(h);
      setBest((b) => Math.max(b, h));
    }, 200);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    tsumikiState.sound = sound;
  }, [sound]);

  useGSAP(
    () => {
      charsIn("[data-title]", { stagger: 0.04, delay: 0.5 });
      gsap.from("[data-fade]", { opacity: 0, y: 16, stagger: 0.1, delay: 1.1 });
    },
    { scope: root },
  );

  const add = (list: Block[]) => setBlocks((b) => [...b, ...list].slice(-MAX_BLOCKS));
  const drop = (p: Product) => {
    const list: Block[] = [];
    p.mix.forEach(([shape, n]) => {
      for (let i = 0; i < n; i++)
        list.push({
          ...makeBlock(shape, p.palette[(i + list.length) % p.palette.length]),
          y: 9 + list.length * 0.35,
        });
    });
    setCatalog(false);
    add(list);
  };
  const reset = () => {
    setBlocks([]);
    setZeroG(false);
    setBest(0);
    setResetKey((k) => k + 1);
  };

  const reached = best >= GOAL;

  return (
    <MotionConfig reducedMotion="user">
      <Scene blocks={blocks} zeroG={zeroG} quake={quake} resetKey={resetKey} />
      <SiteChrome slug="tsumiki" tone="light" />
      <main ref={root} className="pointer-events-none fixed inset-0 z-1 font-jp text-[#2b2118] select-none">
        <div className="absolute top-[86px] left-5 max-w-[440px] sm:left-8">
          <p className="font-syne text-[11px] font-bold tracking-[0.3em] text-[#e4572e]" data-fade>
            TSUMIKI — WOODEN TOYS SINCE 1968
          </p>
          <h1 className="mt-3 text-[clamp(28px,3.6vw,48px)] leading-[1.35] font-black" data-title data-intro>
            <span className="whitespace-nowrap">つかんで、なげて、</span>
            <br />
            つみあげる。
          </h1>
          <p className="mt-4 text-[14px] leading-[1.9] opacity-75 max-sm:hidden" data-fade>
            旭川の工房で、ブナの木から積み木をつくっています。画面の積み木は、どれでもつかんで投げられます。
          </p>
        </div>

        {/* 高さのチャレンジ */}
        <div className="absolute top-[86px] right-5 flex items-end gap-3 sm:right-8" data-fade>
          <div className="text-right">
            <p className="text-[11px] font-bold tracking-[0.2em] opacity-60">いまの高さ</p>
            <p className="font-syne text-[40px] leading-none font-extrabold tabular-nums">
              {height.toFixed(1)}
              <small className="text-[14px]">m</small>
            </p>
            <p className="mt-1 text-[12px] opacity-60">
              最高 {best.toFixed(1)}m / 目標 {GOAL.toFixed(1)}m
            </p>
          </div>
          <div className="relative h-[120px] w-2.5 overflow-hidden rounded-full bg-[#2b2118]/10">
            <motion.div
              className="absolute inset-x-0 bottom-0 rounded-full bg-[#e4572e]"
              animate={{ height: `${Math.min(100, (height / GOAL) * 100)}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
            />
            <div className="absolute inset-x-0 h-0.5 bg-[#2b2118]" style={{ bottom: `${Math.min(100, (best / GOAL) * 100)}%` }} />
          </div>
        </div>
        <AnimatePresence>
          {reached && (
            <motion.p
              key="goal"
              className="absolute top-[230px] right-5 rounded-full bg-[#3a9d5d] px-4 py-2 text-[13px] font-bold text-white sm:right-8"
              initial={{ scale: 0, rotate: -12 }}
              animate={{ scale: 1, rotate: -4 }}
              exit={{ scale: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 14 }}
            >
              {GOAL}m 達成！
            </motion.p>
          )}
        </AnimatePresence>

        <Shake run={shakeRun} />

        {/* 道具箱 */}
        <div className="absolute inset-x-3 bottom-[70px] flex justify-center" data-fade>
          <div
            className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-[22px] border border-[#2b2118]/10 bg-white/70 p-2 shadow-[0_10px_40px_rgba(60,40,20,0.12)] backdrop-blur-[12px]"
            data-ui
          >
            <div className="flex gap-1">
              {SHAPES.map((s) => (
                <motion.button
                  key={s.key}
                  onClick={() => add([makeBlock(s.key, color)])}
                  whileTap={{ scale: 0.85, y: 4 }}
                  whileHover={{ y: -3 }}
                  className="grid size-11 place-items-center rounded-full"
                  style={{ color }}
                  aria-label={`${s.name}を落とす`}
                  title={`${s.name}を落とす`}
                >
                  <ShapeIcon shape={s.key} />
                </motion.button>
              ))}
            </div>
            <div className="flex gap-1.5 px-1">
              {COLORS.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setColor(c.key)}
                  className="relative size-6 rounded-full"
                  style={{ background: c.key }}
                  aria-label={`${c.name}を選ぶ`}
                  aria-pressed={color === c.key}
                >
                  {color === c.key && <motion.span layoutId="tsumiki-color" className="absolute -inset-1 rounded-full border-2 border-[#2b2118]" />}
                </button>
              ))}
            </div>
            <span className="mx-1 h-6 w-px bg-[#2b2118]/15 max-sm:hidden" />
            <motion.button whileTap={{ scale: 0.9, rotate: -4 }} onClick={() => setQuake((n) => n + 1)} className={`${btn} bg-[#2b2118] text-white`}>
              ゆらす
            </motion.button>
            <button onClick={() => (setZeroG(false), setShakeRun((n) => n + 1))} className={`${btn} bg-[#f2b705]/25`}>
              耐震テスト
            </button>
            <button onClick={() => setZeroG((z) => !z)} className={`${btn} ${zeroG ? "bg-[#2e6fdb] text-white" : "bg-[#2b2118]/8"}`} aria-pressed={zeroG}>
              無重力
            </button>
            <button onClick={() => setSound((s) => !s)} className={`${btn} ${sound ? "bg-[#f2b705]" : "bg-[#2b2118]/8"}`} aria-pressed={sound}>
              木の音 {sound ? "ON" : "OFF"}
            </button>
            <button onClick={reset} className={`${btn} bg-[#2b2118]/8`}>
              かたづける
            </button>
            <button onClick={() => setCatalog(true)} className={`${btn} bg-[#e4572e] text-white`}>
              カタログ
            </button>
          </div>
        </div>

        {/* カタログ。下から引き出すシートで、下へ投げると閉じる */}
        <AnimatePresence>
          {catalog && (
            <>
              <motion.div
                key="shade"
                className="pointer-events-auto absolute inset-0 z-2 bg-[#2b2118]/25"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setCatalog(false)}
                data-ui
              />
              <motion.section
                key="sheet"
                className="pointer-events-auto absolute inset-x-0 bottom-0 z-3 mx-auto max-h-[82svh] max-w-[1100px] overflow-y-auto rounded-t-[28px] bg-[#fbf6ee] px-[clamp(18px,4vw,44px)] pt-3 pb-24 shadow-[0_-20px_60px_rgba(60,40,20,0.2)]"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 260, damping: 30 }}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.05, bottom: 0.8 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 140 || info.velocity.y > 600) setCatalog(false);
                }}
                data-ui
              >
                <div className="mx-auto h-1.5 w-12 cursor-grab rounded-full bg-[#2b2118]/20" />
                <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="font-syne text-[11px] font-bold tracking-[0.3em] text-[#e4572e]">CATALOG</p>
                    <h2 className="mt-2 text-[clamp(24px,3vw,36px)] font-black">積み木のセット</h2>
                  </div>
                  <p className="max-w-[420px] text-[13px] leading-[1.9] opacity-70">
                    「降らせる」を押すと、そのセットの積み木が画面に落ちてきます。買う前に、遊び心地を試してください。
                  </p>
                </div>
                <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {PRODUCTS.map((p, i) => (
                    <motion.article
                      key={p.name}
                      className="flex flex-col rounded-[20px] bg-white p-5"
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.12 + i * 0.06 }}
                    >
                      <div className="flex h-[70px] items-end gap-1">
                        {p.mix.map(([shape], k) => (
                          <span key={shape} style={{ color: p.palette[k % p.palette.length] }}>
                            <ShapeIcon shape={shape} />
                          </span>
                        ))}
                      </div>
                      <p className="mt-3 text-[12px] opacity-60">
                        {p.age} · {p.mix.reduce((a, [, n]) => a + n, 0)}ピース
                      </p>
                      <h3 className="mt-1 text-[20px] font-black">{p.name}</h3>
                      <p className="mt-2 flex-1 text-[13px] leading-[1.8] opacity-75">{p.body}</p>
                      <p className="mt-4 font-syne text-[24px] font-extrabold">¥{p.price.toLocaleString()}</p>
                      <motion.button whileTap={{ scale: 0.95 }} onClick={() => drop(p)} className={`${btn} mt-3 bg-[#2b2118] text-white`}>
                        この積み木を降らせる
                      </motion.button>
                    </motion.article>
                  ))}
                </div>
                <dl className="mt-10 grid gap-6 text-[13px] leading-[1.8] sm:grid-cols-3">
                  {[
                    ["素材", "北海道産のブナ。仕上げは亜麻仁油と蜜ろうだけです。"],
                    ["安全", "塗料と木地の両方で、食品衛生法の溶出試験に合格しています。"],
                    ["修理", "欠けた積み木は、1ピース220円で作りなおします。"],
                  ].map(([t, d]) => (
                    <div key={t} className="border-t border-[#2b2118]/15 pt-4">
                      <dt className="font-bold">{t}</dt>
                      <dd className="mt-1 opacity-70">{d}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-8 text-[12px] opacity-50">※ 架空の工房です</p>
              </motion.section>
            </>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
