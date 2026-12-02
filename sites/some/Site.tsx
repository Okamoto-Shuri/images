"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SiteChrome from "@/components/SiteChrome";
import { charsIn } from "@/lib/anim";
import { DYES, GROUNDS, PATTERNS, paint, type Design } from "./pattern";
import { someState } from "./state";
import Pour from "./Pour";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const BASE = 1320;
const NAME_FEE = 550;

type Fly = { id: number; x: number; y: number; tx: number; ty: number; color: string };
let flyId = 0;

const label = "text-[11px] font-bold tracking-[0.2em] opacity-60";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const cartRef = useRef<HTMLSpanElement>(null);
  const [design, setDesign] = useState<Design>({ pattern: "asanoha", dye: DYES[0].key, ground: GROUNDS[0].key, bleed: true, name: "", reverse: false });
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [cart, setCart] = useState(0);
  const [flies, setFlies] = useState<Fly[]>([]);
  const [wind, setWind] = useState(0);
  const [compact, setCompact] = useState(false);
  const [tiltOn, setTiltOn] = useState(false);
  const [canTilt, setCanTilt] = useState(false);

  const set = <K extends keyof Design>(k: K, v: Design[K]) => setDesign((d) => ({ ...d, [k]: v }));

  // 柄の見本は、いまの色で描きなおす
  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = 150;
    c.height = 190;
    const out: Record<string, string> = {};
    PATTERNS.forEach((p) => {
      paint(c, { ...design, pattern: p.key, name: "", bleed: false }, 0.42);
      out[p.key] = c.toDataURL();
    });
    setThumbs(out);
  }, [design.dye, design.ground, design.reverse]);

  useEffect(() => {
    const id = window.setInterval(() => setWind(someState.wind), 250);
    const m = () => setCompact(window.innerWidth < 900);
    m();
    window.addEventListener("resize", m);
    setCanTilt(typeof DeviceOrientationEvent !== "undefined" && matchMedia("(pointer: coarse)").matches);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", m);
    };
  }, []);

  // スマホを傾けると、傾けた向きに風が吹く
  useEffect(() => {
    if (!tiltOn) return;
    const on = (e: DeviceOrientationEvent) => {
      someState.tilt.x = gsap.utils.clamp(-1, 1, (e.gamma ?? 0) / 45);
      someState.tilt.y = gsap.utils.clamp(-1, 1, ((e.beta ?? 45) - 45) / 45);
    };
    window.addEventListener("deviceorientation", on);
    return () => {
      window.removeEventListener("deviceorientation", on);
      someState.tilt.x = someState.tilt.y = 0;
    };
  }, [tiltOn]);
  const askTilt = async () => {
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (D.requestPermission && (await D.requestPermission()) !== "granted") return;
    setTiltOn((v) => !v);
  };

  useGSAP(
    () => {
      charsIn("[data-title]", { stagger: 0.05, delay: 0.3 });
      gsap.from("[data-block]", { opacity: 0, y: 24, stagger: 0.08, duration: 0.8, ease: "power3.out", delay: 0.6 });
    },
    { scope: root },
  );

  const unit = BASE + (design.name.trim() ? NAME_FEE : 0);
  const total = Math.round(unit * qty * (qty >= 3 ? 0.9 : 1));
  const pat = PATTERNS.find((p) => p.key === design.pattern)!;

  // カートに入れると、小さな手ぬぐいがカートへ飛んでいく
  const addToCart = (e: React.MouseEvent) => {
    const from = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const to = cartRef.current!.getBoundingClientRect();
    setFlies((f) => [
      ...f,
      {
        id: ++flyId,
        x: from.left + from.width / 2,
        y: from.top,
        tx: to.left + to.width / 2,
        ty: to.top + to.height / 2,
        color: design.reverse ? design.ground : design.dye,
      },
    ]);
  };

  return (
    <MotionConfig reducedMotion="user">
      <Scene design={design} offset={compact ? 0 : -0.35} />
      <SiteChrome slug="some" tone="light" />
      <main ref={root} className="pointer-events-none fixed inset-0 z-1 font-jp text-[#2a241c]">
        <div className="absolute top-[86px] left-5 max-w-[340px] sm:left-8 max-md:hidden">
          <p className="font-grotesk text-[11px] font-bold tracking-[0.3em] text-[#b8323a]">SOME — CHUSEN TENUGUI</p>
          <h1 className="mt-3 font-mincho text-[clamp(30px,3.4vw,46px)] leading-[1.4] font-extrabold" data-title data-intro>
            風に、
            <br />
            柄を泳がせる。
          </h1>
          <p className="mt-4 text-[13px] leading-[1.9] opacity-70">
            浅草橋の染め場で、注染の手ぬぐいを染めています。布はつまんで引っぱれます。マウスを動かすと、風が吹きます。
          </p>
          <div className="pointer-events-auto mt-6 flex items-center gap-3">
            <span className="font-grotesk text-[12px] font-bold tabular-nums">風 {(wind * 1.6).toFixed(1)} m/s</span>
            <span className="h-1 w-24 overflow-hidden rounded-full bg-[#2a241c]/10">
              <motion.span className="block h-full bg-[#1f3a6b]" animate={{ width: `${Math.min(100, wind * 18)}%` }} />
            </span>
            {canTilt && (
              <button onClick={askTilt} className="rounded-full border border-[#2a241c]/20 px-3 py-1.5 text-[11px] font-bold" aria-pressed={tiltOn}>
                {tiltOn ? "傾きの風 ON" : "傾けて風を送る"}
              </button>
            )}
          </div>
        </div>

        {/* 染めの注文票 */}
        <aside
          className="pointer-events-auto absolute top-[78px] right-4 bottom-[72px] flex w-[min(400px,calc(100vw-32px))] flex-col overflow-hidden rounded-[24px] bg-[#faf6ee]/92 shadow-[0_30px_80px_rgba(60,40,20,0.18)] backdrop-blur-[14px] sm:right-6 max-md:top-auto max-md:h-[48svh]"
          data-ui
        >
          <div className="flex items-center justify-between border-b border-[#2a241c]/10 px-6 py-4">
            <p className="font-mincho text-[18px] font-extrabold">染めの注文票</p>
            <span ref={cartRef} className="relative flex items-center gap-1.5 text-[12px] font-bold">
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
                <path d="M3 5h3l2 10h10l2-7H7" className="fill-none stroke-current" strokeWidth={1.8} strokeLinejoin="round" />
                <circle cx={9} cy={19} r={1.6} className="fill-current" />
                <circle cx={17} cy={19} r={1.6} className="fill-current" />
              </svg>
              <motion.span key={cart} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="tabular-nums">
                {cart}
              </motion.span>
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <section data-block>
              <p className={label}>柄</p>
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {PATTERNS.map((p) => (
                  <button key={p.key} onClick={() => set("pattern", p.key)} className="group relative text-left" aria-pressed={design.pattern === p.key}>
                    <span className="relative block aspect-[150/190] overflow-hidden rounded-[10px] bg-[#e9e1d3]">
                      {thumbs[p.key] && (
                        <img src={thumbs[p.key]} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-110" />
                      )}
                      {design.pattern === p.key && (
                        <motion.span layoutId="some-pattern" className="absolute inset-0 rounded-[10px] ring-[3px] ring-[#b8323a] ring-inset" />
                      )}
                    </span>
                    <span className="mt-1 block text-center font-mincho text-[13px] font-bold">{p.name}</span>
                  </button>
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.p
                  key={pat.key}
                  className="mt-3 text-[12px] leading-[1.8] opacity-70"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 0.7, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  {pat.name}：{pat.meaning}
                </motion.p>
              </AnimatePresence>
            </section>

            <section className="mt-6" data-block>
              <p className={label}>染料</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {DYES.map((d) => (
                  <button key={d.key} onClick={() => set("dye", d.key)} className="flex flex-col items-center gap-1" aria-pressed={design.dye === d.key}>
                    <span className="relative block size-9 rounded-full" style={{ background: d.key }}>
                      {design.dye === d.key && <motion.span layoutId="some-dye" className="absolute -inset-1 rounded-full border-2 border-[#2a241c]" />}
                    </span>
                    <span className="text-[10px]">{d.name}</span>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <p className={`${label} mr-1`}>地</p>
                {GROUNDS.map((g) => (
                  <button
                    key={g.key}
                    onClick={() => set("ground", g.key)}
                    className={`rounded-full border px-3 py-1.5 text-[12px] ${design.ground === g.key ? "border-[#2a241c]" : "border-[#2a241c]/15"}`}
                    style={{ background: g.key }}
                    aria-pressed={design.ground === g.key}
                  >
                    {g.name}
                  </button>
                ))}
                <button
                  onClick={() => set("reverse", !design.reverse)}
                  className={`rounded-full px-3 py-1.5 text-[12px] font-bold ${design.reverse ? "bg-[#2a241c] text-white" : "bg-[#2a241c]/8"}`}
                  aria-pressed={design.reverse}
                >
                  白抜き
                </button>
              </div>
            </section>

            <section className="mt-6" data-block>
              <p className={label}>染め方</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(
                  [
                    [true, "注染", "上から染料を注ぐ。にじみとむらが、一枚ずつ違う"],
                    [false, "型染", "型紙で糊を置く。線がくっきり出る"],
                  ] as const
                ).map(([v, n, d]) => (
                  <button
                    key={n}
                    onClick={() => set("bleed", v)}
                    className={`rounded-[14px] border p-3 text-left transition-colors ${design.bleed === v ? "border-[#1f3a6b] bg-[#1f3a6b]/6" : "border-[#2a241c]/12"}`}
                    aria-pressed={design.bleed === v}
                  >
                    <span className="block font-mincho text-[15px] font-extrabold">{n}</span>
                    <span className="mt-1 block text-[11px] leading-[1.6] opacity-65">{d}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="mt-6" data-block>
              <label className={label} htmlFor="some-name">
                名入れ（4文字まで · +¥{NAME_FEE}）
              </label>
              <input
                id="some-name"
                value={design.name}
                maxLength={4}
                onChange={(e) => set("name", e.target.value)}
                placeholder="例：さくら"
                className="mt-2 w-full rounded-[12px] border border-[#2a241c]/15 bg-white px-4 py-2.5 font-mincho text-[16px] outline-none focus:border-[#b8323a]"
              />
              <p className="mt-1.5 text-[11px] opacity-55">右下に、朱の落款として染め抜きます</p>
              <Pour design={design} />
            </section>
          </div>

          <div className="border-t border-[#2a241c]/10 px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="size-8 rounded-full border border-[#2a241c]/20" aria-label="減らす">
                  −
                </button>
                <span className="w-8 text-center font-grotesk text-[16px] font-bold tabular-nums">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(20, q + 1))} className="size-8 rounded-full border border-[#2a241c]/20" aria-label="増やす">
                  +
                </button>
                <span className="ml-1 text-[11px] opacity-55">{qty >= 3 ? "3枚以上で1割引" : "枚"}</span>
              </div>
              <p className="font-grotesk text-[22px] font-bold tabular-nums">¥{total.toLocaleString()}</p>
            </div>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={addToCart}
              className="mt-3 w-full rounded-full bg-[#2a241c] py-3.5 text-[14px] font-bold text-[#faf6ee]"
            >
              この柄で染めてもらう
            </motion.button>
            <p className="mt-2 text-center text-[10px] opacity-45">染め上がりまで約3週間 · ※ 架空の染め場です</p>
          </div>
        </aside>

        {/* カートへ飛んでいく手ぬぐい */}
        {flies.map((f) => (
          <motion.span
            key={f.id}
            className="fixed top-0 left-0 z-50 block h-9 w-4 rounded-[2px] shadow-md"
            style={{ background: f.color }}
            initial={{ x: f.x, y: f.y, rotate: 0, scale: 1.4 }}
            animate={{ x: [f.x, (f.x + f.tx) / 2 - 60, f.tx], y: [f.y, Math.min(f.y, f.ty) - 120, f.ty], rotate: 540, scale: 0.4 }}
            transition={{ duration: 0.9, ease: "easeInOut" }}
            onAnimationComplete={() => {
              setFlies((l) => l.filter((x) => x.id !== f.id));
              setCart((c) => c + qty);
            }}
          />
        ))}
      </main>
    </MotionConfig>
  );
}
