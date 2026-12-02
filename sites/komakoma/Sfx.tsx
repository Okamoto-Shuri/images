"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { focusLines, rng } from "./art";
import type { SfxStyle } from "./data";

const INK = "#111";
const RED = "#e8322b";

// 擬音スタジオのプレビュー。入れた文字を、選んだ調子の描き文字にして 800 × 460 のコマに置く
export default function SfxPreview({ text, style }: { text: string; style: SfxStyle }) {
  const root = useRef<HTMLDivElement>(null);
  const chars = [...(text || "　")].slice(0, 8);
  const n = chars.length;
  const r = rng(n * 31 + chars.join("").charCodeAt(0));

  useGSAP(
    () => {
      const ch = root.current!.querySelectorAll("[data-ch]");
      if (style === "impact") {
        gsap.fromTo(ch, { scale: 2.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, stagger: 0.07, ease: "power4.in", transformOrigin: "50% 50%" });
        gsap.fromTo(root.current, { x: 0 }, { x: 10, duration: 0.05, repeat: 7, yoyo: true, delay: 0.3 + n * 0.07, ease: "none", clearProps: "x" });
      } else if (style === "ominous") {
        gsap.fromTo(ch, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.12, ease: "power2.out" });
        gsap.to(ch, { x: "random(-3, 3)", y: "random(-2, 2)", duration: 0.06, repeat: -1, repeatRefresh: true, ease: "none" });
      } else if (style === "heart") {
        gsap.fromTo(ch, { scale: 0, rotation: -30 }, { scale: 1, rotation: 0, duration: 0.7, stagger: 0.08, ease: "back.out(3)", transformOrigin: "50% 50%" });
        gsap.to(ch, { y: -10, duration: 1.2, stagger: { each: 0.15, repeat: -1, yoyo: true }, ease: "sine.inOut", delay: 0.8 });
      } else {
        gsap.fromTo(ch, { opacity: 0 }, { opacity: 1, duration: 1.6, stagger: 0.25, ease: "power1.inOut" });
      }
    },
    { scope: root, dependencies: [text, style], revertOnUpdate: true },
  );

  // 文字の置き方。衝撃は右上がりに大きく、不穏は斜め下へ流す、ときめきは波打たせる、静寂は小さく真ん中に
  const step = Math.min(style === "silence" ? 64 : 170, 660 / n);
  const items = chars.map((c, i) => {
    const t = n === 1 ? 0 : i / (n - 1);
    const x = 400 - ((n - 1) * step) / 2 + i * step;
    if (style === "impact") return { c, x, y: 260 - (t - 0.5) * 70, s: step * (1 + t * 0.35), rot: (r() - 0.5) * 24 };
    if (style === "ominous") return { c, x, y: 190 + (t - 0.5) * 120, s: step * 0.95, rot: -8 + (r() - 0.5) * 8 };
    if (style === "heart") return { c, x, y: 240 + Math.sin(i * 1.4) * 30, s: step * (0.8 + r() * 0.3), rot: (r() - 0.5) * 20 };
    return { c, x, y: 230, s: 46, rot: 0 };
  });

  const face = style === "heart" ? "var(--f-maru)" : style === "silence" ? "var(--f-mincho)" : "var(--f-dela)";
  return (
    <div ref={root} className="relative aspect-[800/460] overflow-hidden @container" role="img" aria-label={`${text}（${SFX_STYLES_NAME[style]}）`}>
      <svg viewBox="0 0 800 460" className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <pattern id="ks-d" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <circle cx={3.5} cy={3.5} r={2.2} fill={INK} />
          </pattern>
          <pattern id="ks-l" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <circle cx={3.5} cy={3.5} r={1} fill={INK} />
          </pattern>
          <linearGradient id="ks-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity={0} />
            <stop offset="100%" stopColor="#fff" stopOpacity={1} />
          </linearGradient>
        </defs>
        <rect width={800} height={460} fill="#fff" />
        {style === "impact" && <path d={focusLines(400, 240, { n: 180, inner: [200, 260], outer: 900, seed: 3, width: 0.01 })} fill={INK} />}
        {style === "ominous" && (
          <>
            <rect width={800} height={460} fill="url(#ks-d)" />
            <rect width={800} height={460} fill="url(#ks-fade)" opacity={0.7} />
          </>
        )}
        {style === "heart" && (
          <>
            <rect width={800} height={460} fill="url(#ks-l)" opacity={0.25} />
            {Array.from({ length: 16 }, (_, i) => {
              const q = rng(i + 90);
              const x = q() * 800;
              const y = q() * 460;
              const s = 8 + q() * 16;
              return i % 3 ? (
                <path key={i} d={`M${x} ${y - s} l${s * 0.3} ${s * 0.7} l${s * 0.7} ${s * 0.3} l${-s * 0.7} ${s * 0.3} l${-s * 0.3} ${s * 0.7} l${-s * 0.3} ${-s * 0.7} l${-s * 0.7} ${-s * 0.3} l${s * 0.7} ${-s * 0.3} Z`} fill={INK} opacity={0.8} />
              ) : (
                <g key={i} transform={`translate(${x} ${y})`}>
                  {[0, 72, 144, 216, 288].map((a) => (
                    <circle key={a} cx={Math.cos((a * Math.PI) / 180) * s * 0.7} cy={Math.sin((a * Math.PI) / 180) * s * 0.7} r={s * 0.5} fill="#fff" stroke={INK} strokeWidth={2} />
                  ))}
                  <circle r={s * 0.35} fill={RED} />
                </g>
              );
            })}
          </>
        )}
        {style === "silence" && (
          <>
            <line x1={140} x2={660} y1={320} y2={320} stroke={INK} strokeWidth={1.2} />
            <path d="M620 120 q10 22 0 34 q-10 -12 0 -34 Z" fill="none" stroke={INK} strokeWidth={2} />
          </>
        )}
      </svg>

      {/* 文字は HTML で重ねる。大きさはコマの幅に対する割合（cqw）で決める */}
      {items.map((it, i) => (
        <span
          key={`${text}-${style}-${i}`}
          className="absolute leading-none whitespace-pre"
          style={{
            left: `${(it.x / 8).toFixed(2)}%`,
            top: `${(it.y / 4.6).toFixed(2)}%`,
            transform: `translate(-50%, -50%) rotate(${it.rot.toFixed(1)}deg)`,
          }}
        >
          {style === "ominous" && (
            <span className="absolute top-[0.06em] left-[0.06em] text-[#111]/35" style={{ fontFamily: face, fontSize: `${(it.s / 8).toFixed(2)}cqw` }} aria-hidden>
              {it.c}
            </span>
          )}
          <span
            data-ch
            className="relative block [paint-order:stroke_fill]"
            style={{
              fontFamily: face,
              fontWeight: style === "heart" ? 900 : 400,
              fontSize: `${(it.s / 8).toFixed(2)}cqw`,
              color: style === "ominous" ? "#fff" : style === "heart" ? RED : INK,
              WebkitTextStroke: style === "silence" ? undefined : `${((it.s * (style === "ominous" ? 0.08 : 0.2)) / 8).toFixed(2)}cqw ${style === "ominous" ? INK : "#fff"}`,
              letterSpacing: style === "silence" ? "0.4em" : undefined,
              // 衝撃は白い縁のさらに外側に、黒い縁をもう1本
              filter: style === "impact" ? "drop-shadow(2px 2px 0 #111) drop-shadow(-2px -2px 0 #111) drop-shadow(2px -2px 0 #111) drop-shadow(-2px 2px 0 #111)" : undefined,
            }}
          >
            {it.c}
          </span>
        </span>
      ))}
    </div>
  );
}

const SFX_STYLES_NAME: Record<SfxStyle, string> = { impact: "衝撃", ominous: "不穏", heart: "ときめき", silence: "静寂" };
