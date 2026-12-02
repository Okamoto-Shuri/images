"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { synapseState, textToPoints } from "./state";
import { N } from "./Scene.constants";

const SUGGEST = ["来期の売上", "採用", "未来", "会議を減らす"];

// 言葉ごとの答え。どれにも当たらなければ、言葉を差し込んだ汎用の答えを返す
const ANSWERS: { match: RegExp; lines: string[] }[] = [
  { match: /売上|収益|利益/, lines: ["12,480件の商談ログと請求データを読みました。", "・大口3社の更新時期が第2四半期に集中しています", "・失注理由の41%が「導入時期」。提案を1か月早めると改善の余地があります", "→ 来期の着地見込みは前年比 +8〜12% です。"] },
  { match: /採用|人材|面接/, lines: ["過去3年の応募と面接評価を読みました。", "・内定辞退の多くは、一次面接から2週間以上空いた候補者でした", "・リファラル経由の入社者は定着率が1.6倍です", "→ 面接日程の自動調整から始めるのがおすすめです。"] },
  { match: /会議|ミーティング/, lines: ["先月の予定表と議事録 1,920件を読みました。", "・定例のうち34%は、議事録に決定事項がありません", "・参加者8人以上の会議は、発言者が平均2.3人でした", "→ 決定事項のない定例を、非同期の報告に置き換えられます。"] },
];

function answerFor(word: string) {
  const hit = ANSWERS.find((a) => a.match.test(word));
  if (hit) return hit.lines;
  return [
    `社内の資料から「${word}」に関わる 3,204件を読みました。`,
    "・部署ごとに言葉の使われ方がずれています（営業と開発で意味が違います）",
    "・この半年で言及が2.4倍に増え、関心が高まっています",
    `→ まず「${word}」の定義をそろえる1枚の資料を下書きしましょうか？`,
  ];
}

// 最初の画面：入力した言葉が、背景の点群でそのかたちになる。答えは1文字ずつ流れてくる
export default function Ask() {
  const [value, setValue] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const [out, setOut] = useState<string[]>([]);
  const tl = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => () => void tl.current?.kill(), []);

  const ask = (raw: string) => {
    const word = raw.trim().slice(0, 8);
    if (!word) return;
    setAsked(word);
    setValue("");
    synapseState.text = textToPoints(word, N);
    synapseState.textOn = 1;

    tl.current?.kill();
    const lines = answerFor(word);
    const buf: string[] = [];
    setOut([]);
    const t = gsap.timeline({ delay: 0.9 });
    lines.forEach((line, li) => {
      const o = { n: 0 };
      t.to(o, {
        n: line.length,
        duration: line.length * 0.022,
        ease: "none",
        onUpdate: () => {
          buf[li] = line.slice(0, Math.round(o.n));
          setOut([...buf]);
        },
      }, "+=0.2");
    });
    tl.current = t;
  };

  return (
    <div className="flex max-w-[560px] flex-col gap-4" data-hero-sub>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(value);
        }}
        className="flex items-center gap-2 rounded-2xl border border-[rgba(129,140,248,0.4)] bg-[rgba(3,7,18,0.75)] p-2 pl-5 shadow-[0_0_40px_rgba(99,102,241,0.25)] backdrop-blur-[12px] focus-within:border-[#a78bfa]"
      >
        <span className="font-mono text-[#818cf8]">›</span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={8}
          placeholder="SYNAPSE に聞きたいことを、ひとことで"
          aria-label="SYNAPSE に聞きたいこと"
          className="min-w-0 flex-1 bg-transparent py-3 text-[16px] outline-none placeholder:text-white/35"
        />
        <button className="rounded-xl bg-[linear-gradient(90deg,#3b82f6,#a855f7)] px-5 py-3 text-[14px] font-bold text-white">考える</button>
      </form>
      <div className="flex flex-wrap gap-2">
        {SUGGEST.map((s) => (
          <button key={s} onClick={() => ask(s)} className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] opacity-75 transition-opacity hover:opacity-100">
            {s}
          </button>
        ))}
        {asked && (
          <button
            onClick={() => {
              synapseState.textOn = 0;
              setAsked(null);
              setOut([]);
              tl.current?.kill();
            }}
            className="rounded-full px-3 py-1.5 text-[12px] text-[#a5b4fc] underline underline-offset-4"
          >
            ほどく
          </button>
        )}
      </div>
      <div className="min-h-[140px] font-mono text-[13px] leading-[1.9]" aria-live="polite">
        {asked && out.length === 0 && <p className="text-[#a5b4fc]">▸ 「{asked}」のかたちを考えています…</p>}
        {out.map((l, i) => (
          <p key={i} className={l.startsWith("→") ? "text-[#86efac]" : i === 0 ? "text-[#93c5fd]" : "opacity-80"}>
            {l}
          </p>
        ))}
      </div>
    </div>
  );
}
