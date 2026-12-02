"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { Flip } from "gsap/Flip";
import { useGSAP } from "@gsap/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import { DETAILS, FLOOR, ITEMS, SHAPES, listedAt, perSec, priceAt, type Item } from "./items";

gsap.registerPlugin(ScrollTrigger, Draggable, InertiaPlugin, Flip);

const yen = (n: number, dec = 2) => `¥${n.toLocaleString("ja-JP", { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
const seeded = (i: number) => {
  const x = Math.sin(i * 91.7 + 13.1) * 43758.5453;
  return x - Math.floor(x);
};
type Spot = { left: number; top: number; rot: number };
const initialSpots = (): Spot[] => ITEMS.map((_, i) => ({ left: 3 + seeded(i) * 72, top: 3 + seeded(i + 40) * 62, rot: (seeded(i + 80) - 0.5) * 34 }));
type SortKey = "no" | "era" | "start" | "now" | "drop";

function Garment({ it, className = "" }: { it: Item; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path d={SHAPES[it.kind]} fill={it.color} stroke="#000" strokeWidth={3} strokeLinejoin="round" fillRule="evenodd" />
      {DETAILS[it.kind] && <path d={DETAILS[it.kind]} fill="none" stroke="#000" strokeWidth={2} strokeLinecap="round" />}
    </svg>
  );
}

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const pile = useRef<HTMLDivElement>(null);
  const cross = useRef<HTMLDivElement>(null);
  const drags = useRef<Draggable[]>([]);
  const flipState = useRef<Flip.FlipState | null>(null);
  const soldRef = useRef<Record<string, number>>({});
  const [spots, setSpots] = useState<Spot[]>(initialSpots);
  const [tidy, setTidy] = useState(false);
  const [bones, setBones] = useState(false);
  const [sold, setSold] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "no", asc: true });
  const [now, setNow] = useState<number | null>(null);
  const [hl, setHl] = useState<string | null>(null);
  soldRef.current = sold;

  // 値札の値段と時計は、React を通さずに毎フレーム書き換える
  useEffect(() => {
    setNow(Date.now());
    let raf = 0;
    const tick = () => {
      const t = Date.now();
      root.current?.querySelectorAll<HTMLElement>("[data-price]").forEach((el) => {
        const i = Number(el.dataset.price);
        const it = ITEMS[i];
        const s = soldRef.current[it.id];
        el.textContent = yen(s ?? priceAt(it, i, t));
      });
      const c = root.current?.querySelector("[data-clock]");
      if (c) c.textContent = new Date(t).toLocaleTimeString("ja-JP", { hour12: false });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, []);

  // 画面いっぱいの十字線と座標
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const el = cross.current!;
    const lab = el.querySelector<HTMLElement>("[data-xy]")!;
    const move = (e: PointerEvent) => {
      el.style.setProperty("--x", `${e.clientX}px`);
      el.style.setProperty("--y", `${e.clientY}px`);
      lab.textContent = `x:${Math.round(e.clientX)} y:${Math.round(e.clientY + window.scrollY)}`;
      el.style.opacity = "1";
    };
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, []);

  useGSAP(
    () => {
      let z = 10;
      drags.current = Draggable.create("[data-tag]", {
        bounds: pile.current,
        inertia: true,
        edgeResistance: 0.75,
        zIndexBoost: false,
        dragClickables: false,
        onPress(this: Draggable) {
          (this.target as HTMLElement).style.zIndex = String(++z);
        },
        onDragStart(this: Draggable) {
          gsap.to(this.target, { scale: 1.06, boxShadow: "14px 14px 0 #000", duration: 0.15 });
        },
        onRelease(this: Draggable) {
          gsap.to(this.target, { scale: 1, boxShadow: "6px 6px 0 #000", duration: 0.2 });
        },
      });
      gsap.set("[data-tag]", { rotation: (i) => initialSpots()[i].rot });
      gsap.from("[data-tag]", { y: -600, rotation: () => gsap.utils.random(-90, 90), duration: 1.1, ease: "bounce.out", stagger: 0.06, scrollTrigger: { trigger: pile.current, start: "top 70%" } });
      gsap.from("[data-giant]", { yPercent: 40, duration: 1.2, ease: "expo.out" });
      gsap.to("[data-marq]", { xPercent: -50, duration: 18, ease: "none", repeat: -1 });
    },
    { scope: root },
  );

  // 片付ける / ぶちまける。いまの位置を覚えてから並びを変え、Flip で飛ばす
  useLayoutEffect(() => {
    if (!flipState.current) return;
    const tags = gsap.utils.toArray<HTMLElement>("[data-tag]");
    gsap.set(tags, { x: 0, y: 0, rotation: (i) => (tidy ? 0 : spots[i].rot) });
    Flip.from(flipState.current, { duration: 0.9, ease: "power3.inOut", stagger: 0.03, absolute: true, nested: true });
    flipState.current = null;
    drags.current.forEach((d) => (tidy ? d.disable() : d.enable()));
  }, [tidy, spots]);

  const toggleTidy = (v: boolean) => {
    flipState.current = Flip.getState("[data-tag]", { props: "rotation" });
    if (!v) setSpots(ITEMS.map(() => ({ left: 2 + Math.random() * 74, top: 2 + Math.random() * 64, rot: (Math.random() - 0.5) * 40 })));
    setTidy(v);
  };

  const buy = (it: Item, i: number) => {
    if (sold[it.id]) return;
    const p = Math.floor(priceAt(it, i, Date.now()));
    setSold((s) => ({ ...s, [it.id]: p }));
  };

  const rows = ITEMS.map((it, i) => {
    const p = now ? priceAt(it, i, now) : it.start;
    return { it, i, p, drop: 1 - p / it.start };
  }).sort((a, b) => {
    const v = (r: typeof a) => (sort.key === "no" ? r.i : sort.key === "era" ? parseInt(r.it.era) : sort.key === "start" ? r.it.start : sort.key === "now" ? r.p : r.drop);
    return (v(a) - v(b)) * (sort.asc ? 1 : -1);
  });
  const th = (key: SortKey, label: string) => (
    <th className="border-2 border-black p-0 text-left">
      <button onClick={() => setSort((s) => ({ key, asc: s.key === key ? !s.asc : true }))} className="w-full px-2 py-1.5 text-left hover:bg-[#ffff00]">
        {label} {sort.key === key ? (sort.asc ? "▲" : "▼") : ""}
      </button>
    </th>
  );
  const visitor = now ? String(42817 + Math.floor((now - 1.7e12) / 600000)).padStart(8, "0") : "--------";

  return (
    <SmoothScroll>
      <SiteChrome slug="zatsu" tone="light" />
      <div
        ref={root}
        className={`bg-white font-times text-[17px] text-black selection:bg-[#ffff00] ${bones ? "[&_*]:outline-1 [&_*]:outline-[#ff0000] [&_*]:outline-dashed" : ""}`}
      >
        {/* 十字線 */}
        <div ref={cross} className="pointer-events-none fixed inset-0 z-[90] opacity-0 mix-blend-difference max-md:hidden" aria-hidden>
          <div className="absolute inset-x-0 h-px bg-white" style={{ top: "var(--y)" }} />
          <div className="absolute inset-y-0 w-px bg-white" style={{ left: "var(--x)" }} />
          <span data-xy className="absolute ml-2 font-mono text-[11px] text-white" style={{ left: "var(--x)", top: "calc(var(--y) + 6px)" }} />
        </div>

        {/* 1996年ごろのページの頭 */}
        <header className="border-b-4 border-black px-4 pt-[76px] pb-3 text-[15px] leading-[1.9]">
          <p>
            <b>雑 ZATSU</b> — 古着倉庫 ｜{" "}
            {[
              ["#pile", "在庫の山"],
              ["#list", "一覧表"],
              ["#rules", "きまり"],
              ["#map", "地図"],
            ].map(([h, l]) => (
              <a key={h} href={h} className="mr-2 text-[#0000ee] underline visited:text-[#551a8b] hover:bg-[#0000ee] hover:text-white">
                [{l}]
              </a>
            ))}
            ｜ 現在時刻 <span data-clock className="font-mono">--:--:--</span> ｜ あなたは <span className="bg-black px-1 font-mono text-[#00ff00]">{visitor}</span> 人目の客です ｜{" "}
            <button onClick={() => setBones((v) => !v)} className="text-[#0000ee] underline hover:bg-[#0000ee] hover:text-white">
              [{bones ? "骨組みを隠す" : "骨組みを見る"}]
            </button>
          </p>
        </header>

        {/* 巨大な「雑」 */}
        <section className="relative overflow-hidden border-b-4 border-black bg-[#ffff00]">
          <p data-giant className="-mt-[6vw] -ml-[4vw] font-jp text-[78vw] leading-[0.82] max-md:text-[165vw] font-black tracking-[-0.05em] select-none" aria-hidden>
            雑
          </p>
          <h1 className="absolute top-[8%] right-[4%] max-w-[46vw] bg-black p-4 font-jp text-[clamp(26px,4.6vw,72px)] leading-[1.1] font-black text-white max-md:max-w-[80vw] max-md:text-[28px]">
            値段は、
            <br />
            1秒ごとに
            <br />
            下がる。
          </h1>
          <p className="absolute right-[4%] bottom-[16%] max-w-[380px] -rotate-2 border-4 border-black bg-white p-4 text-[16px] leading-[1.7] max-md:bottom-[20%] max-md:left-[4%] max-md:max-w-none">
            入荷した瞬間から、値札は下がりはじめる。20時間で3割まで。
            <b className="bg-[#ff0000] px-1 text-white">誰かが買ったら、そこで終わり。</b>
          </p>
          <div className="absolute inset-x-0 bottom-0 overflow-hidden border-t-4 border-black bg-[#ff0000] py-2 font-archivo text-[22px] whitespace-nowrap text-white">
            <div data-marq className="inline-block">
              {Array.from({ length: 2 }, (_, k) => (
                <span key={k}>
                  {Array.from({ length: 6 }, (_, j) => (
                    <span key={j} className="mx-6">
                      PRICES FALL EVERY SECOND ★ 値下がり中 ★ NO FITTING ROOM ★ 返品不可 ★
                    </span>
                  ))}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* きまり */}
        <section id="rules" className="grid border-b-4 border-black md:grid-cols-[280px_1fr]">
          <h2 className="border-black p-6 font-archivo text-[44px] leading-none md:border-r-4">RULES</h2>
          <ol className="list-inside list-decimal p-6 text-[clamp(20px,2.4vw,32px)] leading-[1.6] font-bold">
            <li>値札は、毎秒下がる。</li>
            <li>最後は、元値の3割で止まる。</li>
            <li>買った人の値段が、その服の値段になる。</li>
            <li>試着室はない。返品もない。</li>
            <li>山は、好きにかき回してよい。</li>
          </ol>
        </section>

        {/* 在庫の山 */}
        <section id="pile" className="border-b-4 border-black">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-4 border-black p-6">
            <div>
              <h2 className="font-archivo text-[clamp(40px,6vw,88px)] leading-none">THE PILE</h2>
              <p className="mt-2">在庫の山（{ITEMS.length}点）。値札はつかんで、投げられる。</p>
            </div>
            <div className="flex gap-3 font-mono text-[15px]">
              <button onClick={() => toggleTidy(true)} disabled={tidy} className="border-4 border-black px-4 py-2 hover:bg-black hover:text-white disabled:bg-black disabled:text-white">
                [片付ける]
              </button>
              <button onClick={() => toggleTidy(false)} className="border-4 border-black bg-[#ff0000] px-4 py-2 text-white hover:bg-black">
                [ぶちまける]
              </button>
            </div>
          </div>
          <div
            ref={pile}
            className={`relative bg-[repeating-linear-gradient(0deg,#000_0_1px,transparent_1px_40px),repeating-linear-gradient(90deg,#000_0_1px,transparent_1px_40px)] bg-[#f2f2f2] ${
              tidy ? "grid grid-cols-2 gap-6 p-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" : "h-[max(900px,120vh)] overflow-hidden max-md:h-[1300px]"
            }`}
          >
            {ITEMS.map((it, i) => {
              const s = sold[it.id];
              return (
                <article
                  key={it.id}
                  data-tag
                  data-flip-id={it.id}
                  className={`w-[210px] cursor-grab border-[3px] border-black bg-white p-3 shadow-[6px_6px_0_#000] active:cursor-grabbing max-md:w-[170px] ${tidy ? "relative w-auto! cursor-default" : "absolute"} ${hl === it.id ? "bg-[#ffff00]" : ""}`}
                  style={tidy ? undefined : { left: `${spots[i].left}%`, top: `${spots[i].top}%` }}
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span>No.{it.no}</span>
                    <span className="size-3.5 rounded-full border-2 border-black bg-[#f2f2f2]" aria-hidden />
                    <span>{it.era}</span>
                  </div>
                  <Garment it={it} className="mx-auto mt-2 block size-[110px] max-md:size-[84px]" />
                  <h3 className="mt-2 font-jp text-[14px] leading-snug font-bold">{it.name}</h3>
                  <p className="font-mono text-[11px]">
                    SIZE {it.size} ／ 元値 {yen(it.start, 0)}
                  </p>
                  <p data-price={i} className={`mt-1 font-mono text-[20px] leading-tight font-bold tabular-nums max-md:text-[16px] ${s ? "text-[#ff0000]" : ""}`}>
                    {yen(it.start)}
                  </p>
                  <p className="font-mono text-[11px]">{s ? "売約済み" : `−${perSec(it).toFixed(3)}円/秒`}</p>
                  <button onClick={() => buy(it, i)} disabled={!!s} className="mt-2 text-left font-jp text-[13px] text-[#0000ee] underline hover:bg-[#0000ee] hover:text-white disabled:text-black disabled:no-underline">
                    {s ? "→ あなたが買いました" : "[今の値段で買う]"}
                  </button>
                  {s && (
                    <span className="pointer-events-none absolute top-[38%] left-1/2 -translate-x-1/2 -rotate-12 border-4 border-[#ff0000] px-3 py-1 font-archivo text-[30px] whitespace-nowrap text-[#ff0000]">
                      SOLD {yen(s, 0)}
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* 一覧表 */}
        <section id="list" className="border-b-4 border-black p-6">
          <h2 className="font-archivo text-[clamp(32px,4vw,56px)] leading-none">INVENTORY.TXT</h2>
          <p className="mt-2 mb-5">見出しを押すと並べ替える。行を押すと、山の中の値札が黄色くなる。</p>
          <div className="overflow-x-auto" data-lenis-prevent>
            <table className="w-full min-w-[760px] border-collapse border-2 border-black font-mono text-[14px]">
              <thead className="bg-[#e0e0e0]">
                <tr>
                  {th("no", "No.")}
                  <th className="border-2 border-black px-2 py-1.5 text-left">品名</th>
                  {th("era", "年代")}
                  <th className="border-2 border-black px-2 py-1.5 text-left">SIZE</th>
                  {th("start", "元値")}
                  {th("now", "今の値段")}
                  {th("drop", "下げ幅")}
                  <th className="border-2 border-black px-2 py-1.5 text-left">状態</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ it, i, drop }) => (
                  <tr key={it.id} onClick={() => setHl((h) => (h === it.id ? null : it.id))} className={`cursor-pointer hover:bg-[#ffff00] ${hl === it.id ? "bg-[#ffff00]" : ""}`}>
                    <td className="border-2 border-black px-2 py-1.5">{it.no}</td>
                    <td className="border-2 border-black px-2 py-1.5 font-jp">{it.name}</td>
                    <td className="border-2 border-black px-2 py-1.5">{it.era}</td>
                    <td className="border-2 border-black px-2 py-1.5">{it.size}</td>
                    <td className="border-2 border-black px-2 py-1.5 text-right">{yen(it.start, 0)}</td>
                    <td data-price={i} className="border-2 border-black px-2 py-1.5 text-right tabular-nums">
                      {yen(it.start)}
                    </td>
                    <td className="border-2 border-black px-2 py-1.5">
                      <span className="inline-block h-3 bg-black align-middle" style={{ width: `${(drop / (1 - FLOOR)) * 80}px` }} /> {(drop * 100).toFixed(1)}%
                    </td>
                    <td className="border-2 border-black px-2 py-1.5 font-jp">
                      {sold[it.id] ? <b className="text-[#ff0000]">SOLD</b> : now && now < listedAt(i, now) ? "入荷待ち" : drop >= 1 - FLOOR - 0.001 ? "底値" : "値下がり中"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 地図 */}
        <section id="map" className="grid border-b-4 border-black md:grid-cols-2">
          <div className="border-black p-6 md:border-r-4">
            <h2 className="font-archivo text-[clamp(32px,4vw,56px)] leading-none">MAP</h2>
            <pre className="mt-6 overflow-x-auto font-mono text-[13px] leading-[1.35]" data-lenis-prevent>{`
  [駅] =========== 線路 ===========
    |
    |  北口を出て、まっすぐ
    |
    +------ 徒歩3分 ------+
                          |
            [コンビニ]    |
                          v
                   +-------------+
                   |  倉庫 2F    |
                   |  ZATSU      |  <- 階段のみ
                   +-------------+
`}</pre>
          </div>
          <dl className="grid content-start gap-0 p-6 text-[18px]">
            {[
              ["営業", "13:00 — 21:00（入荷は毎日0時から97分おき）"],
              ["定休", "なし（倉庫の気分による）"],
              ["支払い", "現金のみ。1円玉まで数える"],
              ["駐車場", "ない"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[90px_1fr] border-b-2 border-black py-3">
                <dt className="font-bold">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <footer className="p-6 pb-[96px] text-[14px] leading-[1.9]">
          <hr className="mb-4 border-t-2 border-black" />
          <p>© 2026 雑 ZATSU. 最終更新: {now ? new Date(now).toLocaleDateString("ja-JP") : "----/--/--"}</p>
          <p>このページは 800×600 以上の画面で、いちばんよく見えます。</p>
          <p className="mt-2 text-[12px]">※ 架空の古着屋です。値段が本当に下がることはありません</p>
        </footer>
      </div>
    </SmoothScroll>
  );
}
