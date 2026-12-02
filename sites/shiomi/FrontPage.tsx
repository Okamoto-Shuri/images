import { useId, type ReactNode } from "react";
import type { Era } from "./eras";

// 1面。幅 1180px で組み、外側で縮めて見せる。記事は縦書き（vertical-rl）で、本文は段（横の帯）に分けて流す

export const PAGE_W = 1180;

/** 本文を n 段に分ける（文字数で等分） */
const tiers = (text: string, n: number) => {
  const chars = [...text];
  const k = Math.ceil(chars.length / n);
  return Array.from({ length: n }, (_, i) => chars.slice(i * k, (i + 1) * k).join(""));
};

const V = "[writing-mode:vertical-rl]";
const dots = (id: string, r = 1.3, s = 5) => (
  <pattern id={id} width={s} height={s} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <circle cx={s / 2} cy={s / 2} r={r} fill="currentColor" />
  </pattern>
);

/** 時代ごとの写真（網点の絵） */
function Photo({ year }: { year: number }) {
  // 1面は同じページに何枚も描くので、模様の id は描くたびに変える
  const id = `sh-${year}-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 300 200" className="block w-full" aria-hidden>
      <defs>
        {dots(`${id}-l`, 0.9)}
        {dots(`${id}-m`, 1.5)}
        {dots(`${id}-d`, 2.2)}
      </defs>
      <rect width={300} height={200} fill={`url(#${id}-l)`} />
      {year === 1926 && (
        <>
          <rect y={140} width={300} height={60} fill={`url(#${id}-m)`} />
          <path d="M60 140 L240 140 L220 165 L80 165 Z" fill="currentColor" />
          <rect x={110} y={100} width={80} height={40} fill={`url(#${id}-d)`} />
          <rect x={140} y={55} width={16} height={48} fill="currentColor" />
          <path d="M148 50 q20 -20 50 -15 q-10 15 -50 15" fill={`url(#${id}-m)`} />
          <rect x={0} y={150} width={50} height={12} fill="currentColor" />
          {[10, 22, 34].map((x) => (
            <rect key={x} x={x} y={132} width={5} height={18} fill="currentColor" />
          ))}
        </>
      )}
      {year === 1964 && (
        <>
          <path d="M0 200 L0 150 Q80 100 150 120 Q220 90 300 140 L300 200 Z" fill={`url(#${id}-d)`} />
          <path d="M150 20 L135 120 L165 120 Z" fill="none" stroke="currentColor" strokeWidth={3} />
          <path d="M142 70 L158 70 M138 95 L162 95 M146 45 L154 45" stroke="currentColor" strokeWidth={2} />
          <circle cx={150} cy={18} r={4} fill="currentColor" />
        </>
      )}
      {year === 1989 && (
        <>
          <rect y={150} width={300} height={50} fill={`url(#${id}-m)`} />
          <path d="M0 130 L300 130" stroke="currentColor" strokeWidth={6} />
          <path d="M100 130 L100 40 M200 130 L200 40" stroke="currentColor" strokeWidth={5} />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i} stroke="currentColor" strokeWidth={1.2}>
              <path d={`M100 ${45 + i * 8} L${40 - i * 8} 130`} />
              <path d={`M100 ${45 + i * 8} L${160 + i * 8} 130`} />
              <path d={`M200 ${45 + i * 8} L${140 - i * 8} 130`} />
              <path d={`M200 ${45 + i * 8} L${260 + i * 8} 130`} />
            </g>
          ))}
        </>
      )}
      {year === 2000 && (
        <>
          <rect y={120} width={300} height={80} fill={`url(#${id}-d)`} />
          <circle cx={150} cy={122} r={34} fill="white" />
          <rect y={120} width={300} height={80} fill={`url(#${id}-m)`} />
          {Array.from({ length: 26 }, (_, i) => (
            <circle key={i} cx={6 + i * 11.5} cy={185 + (i % 3) * 4} r={5} fill="currentColor" />
          ))}
        </>
      )}
      {year === 2026 && (
        <>
          <rect x={40} y={40} width={220} height={140} fill={`url(#${id}-m)`} />
          <rect x={40} y={40} width={220} height={26} fill="currentColor" />
          <rect x={70} y={80} width={90} height={100} fill="white" />
          <rect x={70} y={80} width={90} height={100} fill={`url(#${id}-l)`} />
          <rect x={180} y={80} width={60} height={60} fill={`url(#${id}-d)`} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i} fill="currentColor">
              <circle cx={20 + i * 26} cy={172} r={7} />
              <rect x={13 + i * 26} y={180} width={14} height={20} />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

function Rule({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`border-current ${className}`}>{children}</div>;
}

export function FrontPage({ era, date, head }: { era: Era; date: string; head?: ReactNode }) {
  return (
    <article className="relative font-mincho text-[15px] leading-[1.75] transition-colors duration-700" style={{ width: PAGE_W, background: era.paper, color: era.ink }}>
      <div className="p-[26px]">
        {/* 戦前は、横書きの見出しを右から左へ */}
        {era.rtl && (
          <p className="mb-3 border-y-2 border-current py-1 text-center font-oldmincho text-[22px] font-black tracking-[0.6em] [direction:rtl] [unicode-bidi:bidi-override]">
            潮見新報 ― 本日創刊
          </p>
        )}
        <div className="grid h-[640px] grid-cols-[300px_1fr_150px] gap-0 border-y-[3px] border-current">
          {/* 左：写真と、もう1本の記事 */}
          <Rule className="flex flex-col border-r">
            <figure className="border-b border-current p-3">
              <Photo year={era.year} />
              <figcaption className="mt-1.5 text-[11px] leading-snug">{era.caption}</figcaption>
            </figure>
            <div className={`flex-1 overflow-hidden p-3 ${V}`}>
              <h3 className="ml-2 font-oldmincho text-[26px] leading-[1.25] font-black">{era.side.head}</h3>
              <p className="text-[14px] leading-[1.7] [text-align:justify]">{era.side.body}</p>
            </div>
          </Rule>

          {/* まんなか：トップ記事 */}
          <div className="flex flex-row-reverse gap-4 overflow-hidden p-4">
            <h2 data-head className={`font-oldmincho text-[58px] leading-[1.1] font-black tracking-[0.02em] ${V}`}>
              {head ?? era.head}
            </h2>
            <p className={`bg-current py-3 font-jp text-[19px] leading-[1.45] font-black ${V}`}>
              <span style={{ color: era.paper }}>{era.sub}</span>
            </p>
            <p className={`border-l border-current pl-3 font-jp text-[15px] leading-[1.7] font-bold ${V}`}>{era.lead}</p>
            {/* 本文は3段に分けて、上の段から下の段へ流す */}
            <div className="flex min-w-0 flex-1 flex-col">
              {tiers(`【潮見】${era.body}　${era.more}`, 3).map((t, i) => (
                <p key={i} className={`min-h-0 flex-1 overflow-hidden text-[14px] leading-[1.72] [text-align:justify] ${V} ${i ? "border-t border-current pt-2" : ""} ${i < 2 ? "pb-2" : ""}`}>
                  {t}
                </p>
              ))}
            </div>
          </div>

          {/* 右：題字 */}
          <Rule className="flex flex-col border-l">
            <div className={`flex flex-1 items-center justify-center border-b-[3px] border-current p-3 ${V}`}>
              <p className="font-oldmincho text-[64px] leading-none font-black tracking-[0.08em]">潮見新報</p>
            </div>
            <div className="space-y-1 p-3 text-center text-[11px] leading-[1.5]">
              <p className="font-bold">{date}</p>
              <p>{era.no}</p>
              <p>{era.price}</p>
              <p className="border-t border-current pt-1">
                天気 <b>{era.weather}</b>
              </p>
            </div>
          </Rule>
        </div>

        {/* 下の帯：潮の時刻、四コマ、広告、三行広告 */}
        <div className="grid h-[230px] grid-cols-[180px_200px_1fr_220px] border-b-[3px] border-current">
          <div className="border-r border-current p-3 text-[12px] leading-[1.6]">
            <p className="border-b border-current pb-1 font-jp font-black">潮のこよみ</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3">
              <dt>満潮</dt>
              <dd className="font-bold">5:12 ・ 17:40</dd>
              <dt>干潮</dt>
              <dd className="font-bold">11:26 ・ 23:58</dd>
              <dt>日の出</dt>
              <dd>5:31</dd>
              <dt>波</dt>
              <dd>1メートル</dd>
            </dl>
          </div>
          {/* 四コマ（上から下へ読む） */}
          <div className="grid grid-rows-4 border-r border-current">
            {[
              ["朝", "いい天気"],
              ["雨", "あれっ"],
              ["傘", "買った"],
              ["晴", "……"],
            ].map(([k, t], i) => (
              <div key={i} className="relative flex items-center gap-3 border-b border-current px-3 last:border-b-0">
                <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
                  <circle cx={20} cy={22} r={12} fill="none" stroke="currentColor" strokeWidth={2} />
                  <circle cx={16} cy={21} r={1.4} fill="currentColor" />
                  <circle cx={24} cy={21} r={1.4} fill="currentColor" />
                  {i === 1 && <path d="M8 6 q6 -6 12 0 q6 -6 12 0" fill="none" stroke="currentColor" strokeWidth={2} />}
                  {i === 2 && <path d="M6 12 q14 -14 28 0 Z M20 12 V34" fill="none" stroke="currentColor" strokeWidth={2} />}
                  {i === 3 && <circle cx={34} cy={6} r={4} fill="currentColor" />}
                  <path d={i === 3 ? "M16 28 h8" : "M16 27 q4 3 8 0"} fill="none" stroke="currentColor" strokeWidth={1.5} />
                </svg>
                <p className="text-[12px] leading-tight">
                  <span className="mr-1 font-jp font-black">{k}</span>
                  {t}
                </p>
                <span className="absolute top-0.5 right-1 text-[9px] opacity-60">{i + 1}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center border-r border-current p-4">
            <div className="flex h-full w-full flex-col items-center justify-center border-2 border-current p-3 text-center">
              <p className="font-jp text-[34px] leading-tight font-black">{era.ad.name}</p>
              <p className="mt-2 font-oldmincho text-[20px] font-bold">{era.ad.copy}</p>
              <p className="mt-2 text-[11px]">潮見駅前通り</p>
            </div>
          </div>
          <div className="p-3 text-[11px] leading-[1.45]">
            <p className="mb-1 border-b border-current pb-1 font-jp font-black">三行広告</p>
            <p className="opacity-80">ご案内は本紙の「三行広告」欄へ。一行八百円。</p>
          </div>
        </div>
        <p className="mt-2 flex justify-between text-[10px]">
          <span>潮見新報社　潮見町港通り一ノ一</span>
          <span>{era.label}</span>
        </p>
      </div>
    </article>
  );
}
