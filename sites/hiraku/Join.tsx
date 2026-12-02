"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DEPTS, hirakuState } from "./state";

const TAGS = ["料理", "登山", "ゲーム", "写真", "子育て", "読書", "筋トレ", "音楽", "旅行"];

// 部署ごとの、架空の先輩たち。好きなことが重なる人を、入社初日のバディにする
const PEOPLE: Record<string, { name: string; team: number; tags: string[]; line: string }[]> = {
  eng: [
    { name: "佐伯", team: -1, tags: ["登山", "料理"], line: "決済まわりのバックエンドを担当。週末は八ヶ岳にいます。" },
    { name: "Liu", team: 1, tags: ["ゲーム", "音楽"], line: "アプリの描画を速くする係。社内ゲーム部の部長です。" },
    { name: "三浦", team: 1, tags: ["子育て", "読書"], line: "時短勤務で開発リード。16時にはいません。" },
  ],
  design: [
    { name: "原", team: -1, tags: ["写真", "旅行"], line: "ブランドの写真はほぼ全部この人。" },
    { name: "Nora", team: 1, tags: ["料理", "音楽"], line: "UIの文言も書くデザイナー。昼は手作り弁当。" },
    { name: "木村", team: -1, tags: ["筋トレ", "ゲーム"], line: "デザインシステムの番人。" },
  ],
  sales: [
    { name: "大野", team: -1, tags: ["旅行", "料理"], line: "全国の工務店を回るフィールドセールス。" },
    { name: "篠田", team: 1, tags: ["筋トレ", "登山"], line: "朝活で筋トレ、午後は商談。" },
    { name: "Park", team: 1, tags: ["読書", "写真"], line: "カスタマーサクセスの立ち上げメンバー。" },
  ],
  corp: [
    { name: "高橋", team: -1, tags: ["子育て", "料理"], line: "人事。選考であなたとも話します。" },
    { name: "森", team: 1, tags: ["読書", "旅行"], line: "経理。月末以外はのんびり。" },
    { name: "Ali", team: -1, tags: ["音楽", "ゲーム"], line: "情シス。PCの初期設定はこの人から。" },
  ],
};

// 組織に加わる：名前と部署と好きなことを選ぶと、背景の組織図に自分のノードが加わり、バディが決まる
export default function Join() {
  const [name, setName] = useState("");
  const [dept, setDept] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [joined, setJoined] = useState<{ buddy: (typeof PEOPLE)["eng"][number]; shared: string[] } | null>(null);

  const toggle = (t: string) => setTags((s) => (s.includes(t) ? s.filter((x) => x !== t) : s.length >= 3 ? s : [...s, t]));

  const join = () => {
    const people = PEOPLE[DEPTS[dept].id];
    const scored = people.map((p) => ({ p, shared: p.tags.filter((t) => tags.includes(t)) })).sort((a, b) => b.shared.length - a.shared.length);
    const best = scored[0];
    hirakuState.me = { dept, side: best.p.team, name: name || "あなた" };
    hirakuState.dept = DEPTS[dept].id;
    setJoined({ buddy: best.p, shared: best.shared });
  };

  return (
    <section className="px-[7vw] py-[12vh]" data-join>
      <div className="max-w-[560px] rounded-[24px] border border-[#1c1c1c]/10 bg-[#f7f7f2]/85 p-[clamp(22px,3.4vw,40px)] backdrop-blur-[10px]">
        <p className="font-grotesk text-[12px] font-bold tracking-[0.25em] text-[#ff6a3d]">JOIN THE ORG</p>
        <h2 className="mt-2 text-[clamp(26px,3vw,40px)] leading-[1.35] font-bold">組織図に、あなたを足してみる。</h2>
        <p className="mt-2 text-[14px] leading-[1.8] text-[#1c1c1c]/70">名前と行きたい部署、好きなことを3つまで。背景の組織図にあなたが加わり、入社初日のバディが決まります。</p>

        <input
          value={name}
          onChange={(e) => {
            setJoined(null);
            setName(e.target.value.slice(0, 10));
          }}
          placeholder="呼ばれたい名前"
          aria-label="呼ばれたい名前"
          className="mt-6 w-full border-b-2 border-[#1c1c1c]/20 bg-transparent py-2 text-[20px] font-bold outline-none focus:border-[#ff6a3d]"
        />
        <div className="mt-5 grid grid-cols-2 gap-2">
          {DEPTS.map((d, i) => (
            <button
              key={d.id}
              onClick={() => {
                setDept(i);
                setJoined(null);
              }}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[13px] font-bold ${dept === i ? "border-[#1c1c1c] bg-white" : "border-[#1c1c1c]/10"}`}
            >
              <i className="size-3 rounded-full" style={{ background: d.color }} />
              {d.name}
            </button>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {TAGS.map((t) => (
            <button
              key={t}
              onClick={() => {
                toggle(t);
                setJoined(null);
              }}
              className={`rounded-full border px-3 py-1.5 text-[13px] ${tags.includes(t) ? "border-[#ff6a3d] bg-[#ff6a3d] text-white" : "border-[#1c1c1c]/15"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <button onClick={join} className="mt-6 w-full rounded-full bg-[#1c1c1c] py-3.5 text-[15px] font-bold text-white">
          組織に加わる →
        </button>

        <AnimatePresence>
          {joined && (
            <motion.div className="mt-6 rounded-2xl bg-white p-5" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <p className="text-[13px] text-[#1c1c1c]/60">
                {DEPTS[dept].name}・チーム{joined.buddy.team < 0 ? "A" : "B"}
              </p>
              <p className="mt-1 text-[17px] font-bold">
                入社初日のバディは、{joined.buddy.name}さんです。
              </p>
              <p className="mt-2 text-[14px] leading-[1.8]">{joined.buddy.line}</p>
              <p className="mt-2 text-[13px] text-[#ff6a3d]">
                {joined.shared.length ? `「${joined.shared.join("」「")}」の話で、きっと盛り上がります。` : "好きなことは重なりませんでしたが、だからこそ話が広がるかもしれません。"}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
