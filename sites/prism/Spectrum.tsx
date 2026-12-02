"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { CATEGORIES, prismState } from "./state";

const PRESETS: Record<string, number[]> = {
  堅実: [55, 30, 10, 5],
  バランス: [50, 20, 20, 10],
  攻め: [45, 10, 35, 10],
};

const yen = (n: number) => `¥${Math.round(n).toLocaleString("ja-JP")}`;

// 分光の節：手取りの光がプリズムで4色に分かれる。仕切りをドラッグすると光の太さ（配分）が変わる
export default function Spectrum() {
  const [alloc, setAlloc] = useState([50, 20, 20, 10]);
  const [income, setIncome] = useState(300000);
  const bar = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const labels = useRef<HTMLDivElement[]>([]);

  useEffect(() => {
    prismState.alloc = alloc;
  }, [alloc]);
  useEffect(() => {
    prismState.income = income;
  }, [income]);

  // 光線の右端にラベルを付ける。位置は Scene が毎フレーム計算している
  useEffect(() => {
    const tick = () => {
      // 細い光線どうしのラベルが重ならないよう、上から順に最低限の間をあける
      let prev = -1;
      labels.current.forEach((el, i) => {
        if (!el) return;
        const y = Math.max(prismState.labelY[i], prev + 0.075);
        prev = y;
        el.style.top = `${y * 100}%`;
        el.style.opacity = String(prismState.spectrum);
      });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  // 仕切り i は、i 番目と i+1 番目の境目。ドラッグした位置まで境目を動かす（どちらも 0% 未満にはしない）
  const moveTo = (clientX: number) => {
    const i = drag.current;
    if (i === null || !bar.current) return;
    const r = bar.current.getBoundingClientRect();
    const pct = gsap.utils.clamp(0, 100, ((clientX - r.left) / r.width) * 100);
    setAlloc((a) => {
      const before = a.slice(0, i).reduce((x, y) => x + y, 0);
      const pair = a[i] + a[i + 1];
      const left = Math.round(gsap.utils.clamp(0, pair, pct - before));
      const next = [...a];
      next[i] = left;
      next[i + 1] = pair - left;
      return next;
    });
  };

  let acc = 0;
  const edges = alloc.slice(0, -1).map((v) => (acc += v));

  return (
    <>
      {/* 光線の右端のラベル */}
      <div className="pointer-events-none fixed inset-y-0 right-[3vw] z-2 w-[160px] max-md:hidden">
        {CATEGORIES.map((c, i) => (
          <div
            key={c.k}
            ref={(el) => {
              if (el) labels.current[i] = el;
            }}
            className="absolute right-0 -translate-y-1/2 text-right font-jp opacity-0"
          >
            <p className="text-[12px] font-bold" style={{ color: c.c }}>
              {c.k} {alloc[i]}%
            </p>
            <p className="font-grotesk text-[18px] font-bold tabular-nums">{yen((income * alloc[i]) / 100)}</p>
          </div>
        ))}
      </div>

      <div className="pointer-events-auto w-[min(440px,100%)] border border-[rgba(232,232,240,0.12)] bg-[rgba(12,13,19,0.8)] p-7 backdrop-blur-[12px]" data-spectrum-panel>
        <p className="font-jp text-[13px] font-bold tracking-[0.2em] text-[#7cf5c4]">自動振り分け</p>
        <h2 className="mt-3 font-jp text-[clamp(24px,2.4vw,34px)] leading-[1.4] font-bold">給料という光を、4色に分ける。</h2>

        <label className="mt-5 block">
          <span className="flex justify-between font-jp text-[13px]">
            <span className="opacity-70">手取りの月収</span>
            <span className="font-grotesk text-[18px] font-bold tabular-nums">{yen(income)}</span>
          </span>
          <input
            type="range"
            min={100000}
            max={1000000}
            step={10000}
            value={income}
            onChange={(e) => setIncome(Number(e.target.value))}
            className="mt-2 w-full accent-[#e8e8f0]"
            aria-label="手取りの月収"
          />
        </label>

        <p className="mt-5 font-jp text-[12px] opacity-60">仕切りをドラッグして、割合を決める</p>
        <div
          ref={bar}
          className="relative mt-2 flex h-14 touch-none overflow-hidden rounded-xl select-none"
          onPointerMove={(e) => moveTo(e.clientX)}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          {CATEGORIES.map((c, i) => (
            <div key={c.k} className="flex min-w-0 items-center justify-center font-grotesk text-[13px] font-bold text-[#06070b]" style={{ width: `${alloc[i]}%`, background: c.c }}>
              {alloc[i] >= 8 ? `${alloc[i]}%` : ""}
            </div>
          ))}
          {edges.map((e, i) => (
            <button
              key={i}
              aria-label={`${CATEGORIES[i].k}と${CATEGORIES[i + 1].k}の仕切り`}
              onPointerDown={(ev) => {
                ev.currentTarget.parentElement!.setPointerCapture(ev.pointerId);
                drag.current = i;
              }}
              onKeyDown={(ev) => {
                const d = ev.key === "ArrowLeft" ? -1 : ev.key === "ArrowRight" ? 1 : 0;
                if (!d) return;
                ev.preventDefault();
                setAlloc((a) => {
                  const pair = a[i] + a[i + 1];
                  const left = gsap.utils.clamp(0, pair, a[i] + d);
                  const next = [...a];
                  next[i] = left;
                  next[i + 1] = pair - left;
                  return next;
                });
              }}
              className="absolute inset-y-0 w-5 -translate-x-1/2 cursor-ew-resize"
              style={{ left: `${e}%` }}
            >
              <span className="mx-auto block h-full w-[3px] bg-[#06070b] shadow-[0_0_0_1px_rgba(255,255,255,0.6)]" />
            </button>
          ))}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 font-jp text-[13px]">
          {CATEGORIES.map((c, i) => (
            <li key={c.k} className="flex items-center gap-2">
              <i className="size-2.5 rounded-[3px]" style={{ background: c.c }} />
              <span className="opacity-75">{c.k}</span>
              <span className="ml-auto font-grotesk font-bold tabular-nums">{yen((income * alloc[i]) / 100)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-2">
          {Object.entries(PRESETS).map(([k, v]) => (
            <button key={k} onClick={() => setAlloc(v)} className="rounded-full border border-[rgba(232,232,240,0.3)] px-4 py-2 font-jp text-[12px]">
              {k}
            </button>
          ))}
          <button onClick={() => (prismState.pulse = 1)} className="ml-auto rounded-full bg-[#e8e8f0] px-4 py-2 font-jp text-[12px] font-bold text-[#06070b]">
            給料日を試す ✦
          </button>
        </div>
        <p className="mt-4 font-jp text-[12px] leading-[1.8] opacity-60">
          年に貯まるのは <b className="text-[#7cf5c4]">{yen(income * alloc[1] * 0.12)}</b>、投資に回るのは <b className="text-[#8b7bff]">{yen(income * alloc[2] * 0.12)}</b> です。
        </p>
      </div>
    </>
  );
}
