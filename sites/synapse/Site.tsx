"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, motion } from "motion/react";
import SmoothScroll from "@/components/SmoothScroll";
import SiteChrome from "@/components/SiteChrome";
import Accordion from "@/components/Accordion";
import { charsIn, countUp, fadeUp } from "@/lib/anim";
import { synapseState } from "./state";
import Ask from "./Ask";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const STAGES = [
  { n: "01", t: "理解する", en: "Understand", body: "社内のドキュメント、チャット、データベースをひとつの知識グラフに。バラバラだった情報の点と点がつながります。" },
  { n: "02", t: "推論する", en: "Reason", body: "つながった知識の上で、複数のステップを自律的に考え抜く。結び目のように、論理が絡み合います。" },
  { n: "03", t: "創り出す", en: "Create", body: "考えた結果を、レポート、コード、資料として出力する。思考が波になって、チーム全体に広がっていきます。" },
];

const TABS = [
  { id: "sales", label: "営業", text: "商談ログから次の一手を提案。受注確度を自動でスコアリングし、週次の報告書も下書きします。" },
  { id: "dev", label: "開発", text: "Issue を読み、修正方針とテストを含むプルリクエストを下書きします。レビューの指摘にも対応。" },
  { id: "cs", label: "サポート", text: "過去の問い合わせを学習し、一次回答の 72% を自動で完結させます。" },
  { id: "bo", label: "バックオフィス", text: "請求書や契約書を読み取り、会計ソフトへの入力と承認依頼までを自動化します。" },
];

const TERMINAL = [
  "$ synapse ask \"来期の売上リスクは？\"",
  "▸ 12,480 件のドキュメントを走査中...",
  "▸ 3 つの主要リスクを検出",
  "  1. 大口顧客 A 社の更新率低下（-18%）",
  "  2. 新規チャネルの顧客獲得コスト上昇",
  "  3. 為替影響による粗利圧迫",
  "✓ 対策レポートを生成しました (2.4秒)",
];

const CASES = [
  { co: "大手商社", tag: "営業部門・800名", result: "提案書の作成時間を 1/3 に", body: "過去10年分の提案書を学習させ、顧客ごとの叩き台を数分で作成。若手の立ち上がりも早くなりました。" },
  { co: "地方銀行", tag: "コールセンター・120名", result: "平均応答時間を 42% 短縮", body: "約款やマニュアルを横断検索し、オペレーターの画面に回答候補を表示しています。" },
  { co: "SaaS企業", tag: "開発チーム・60名", result: "レビュー待ちを 1日 → 2時間に", body: "プルリクエストの一次レビューを自動化。人は設計の議論に集中できるようになりました。" },
];

const SECURITY = [
  { t: "学習に使いません", b: "お客様のデータを、AI モデルの学習に使うことはありません。" },
  { t: "国内リージョン", b: "データは東京・大阪のデータセンターにのみ保存されます。" },
  { t: "権限をそのまま継承", b: "社内の閲覧権限を引き継ぎ、見られない資料は回答にも使いません。" },
  { t: "第三者認証", b: "ISMS（ISO 27001）と SOC 2 Type II を取得しています。" },
];

const PLANS = [
  { name: "スターター", m: 0, f: ["5ユーザーまで", "月 500 回の質問", "ドキュメント連携 3件"] },
  { name: "チーム", m: 4800, f: ["ユーザー数無制限", "質問回数無制限", "Slack・Teams 連携", "管理者ダッシュボード"], hot: true },
  { name: "エンタープライズ", m: 12800, f: ["チームプランの全機能", "SSO・監査ログ", "専任の導入支援", "オンプレミス対応"] },
];

const FAQ = [
  { q: "無料トライアルの期間は？", a: "チームプランを14日間、全機能無料でお試しいただけます。クレジットカードの登録は不要です。" },
  { q: "導入にどれくらい時間がかかりますか？", a: "Google Drive や Slack との連携は、管理者の設定だけで最短1日です。大規模な導入でも2〜4週間が目安です。" },
  { q: "回答が間違っていることはありますか？", a: "あります。そのため、すべての回答に参照元の資料へのリンクを表示し、確認しやすくしています。" },
  { q: "請求書払いはできますか？", a: "チームプランの年払い、およびエンタープライズプランで対応しています。" },
];

const eyebrow = "font-jp text-[13px] font-bold tracking-[0.15em] text-[#818cf8]";
const h2 = "mt-4 font-jp text-[clamp(30px,4.4vw,64px)] leading-[1.35] font-bold tracking-[-0.01em]";
const glass = "border border-[rgba(148,163,184,0.15)] backdrop-blur-[12px]";
const panel = `rounded-[18px] bg-[rgba(3,7,18,0.7)] ${glass}`;
const dot = "size-[11px] rounded-full bg-[#334155]";

export default function Site() {
  const root = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(TABS[0].id);
  const [yearly, setYearly] = useState(true);
  const [lines, setLines] = useState<string[]>([]);

  useGSAP(
    () => {
      const q = (s: string) => root.current!.querySelector(s)!;
      charsIn("[data-title]", { stagger: 0.05, duration: 1.2, delay: 0.2 });
      gsap.from("[data-hero-sub] > *", { opacity: 0, y: 20, stagger: 0.1, delay: 0.8 });

      // 背景の点群は、各キーとなる要素が画面中央に来たときにその形になる
      // （球・ノット・波＝3つのステージ、らせん＝導入事例、銀河＝FAQ）。間は位置に応じて補間する
      synapseState.morph = 0;
      // 最初の画面を離れたら言葉のかたちをほどき、戻ったらまた結ぶ
      ScrollTrigger.create({
        trigger: "[data-hero]",
        start: "top top",
        end: "60% top",
        onLeave: () => (synapseState.textOn = 0),
        onEnterBack: () => (synapseState.textOn = synapseState.text ? 1 : 0),
      });
      const stages = gsap.utils.toArray<HTMLElement>("[data-stage]");
      const keys = [...stages, q("[data-cases]"), q("[data-faqs]")].map((el) =>
        ScrollTrigger.create({ trigger: el, start: "center center" }),
      );
      ScrollTrigger.create({
        trigger: stages[0],
        start: "top bottom",
        endTrigger: "[data-faqs]",
        end: "bottom top",
        onUpdate: (self) => {
          const y = self.scroll();
          const i = keys.findIndex((k) => k.start > y);
          if (i === 0) synapseState.morph = 0;
          else if (i === -1) synapseState.morph = keys.length - 1;
          else synapseState.morph = i - 1 + (y - keys[i - 1].start) / (keys[i].start - keys[i - 1].start);
        },
        onLeave: () => (synapseState.morph = keys.length - 1),
        onLeaveBack: () => (synapseState.morph = 0),
      });

      stages.forEach((el) => {
        gsap.from(el.querySelectorAll("[data-stage-inner] > *"), {
          opacity: 0,
          x: -40,
          stagger: 0.1,
          duration: 1,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 60%", end: "bottom 40%", toggleActions: "play reverse play reverse" },
        });
      });

      // ターミナルは画面に入ったら1行ずつ文字を打つ
      ScrollTrigger.create({
        trigger: "[data-terminal]",
        start: "top 70%",
        once: true,
        onEnter: () => {
          const out: string[] = [];
          const tl = gsap.timeline();
          TERMINAL.forEach((line, li) => {
            const o = { n: 0 };
            tl.to(o, {
              n: line.length,
              duration: line.length * 0.025,
              ease: "none",
              onUpdate: () => {
                out[li] = line.slice(0, Math.round(o.n));
                setLines([...out]);
              },
            }, "+=0.25");
          });
        },
      });

      countUp(q("[data-results]"));
      fadeUp("[data-result]", q("[data-results]"), { stagger: 0.12 });
      fadeUp("[data-case]", q("[data-cases]"), { stagger: 0.12 });
      fadeUp("[data-sec]", q("[data-security]"), { stagger: 0.08 });
      fadeUp("[data-plan]", q("[data-pricing]"));
      fadeUp("[data-faq]", q("[data-faqs]"), { stagger: 0.08 });
      return () => {
        synapseState.text = null;
        synapseState.textOn = 0;
      };
    },
    { scope: root }
  );

  const current = TABS.find((t) => t.id === tab)!;

  return (
    <SmoothScroll>
      <Scene />
      <SiteChrome slug="synapse" />
      <main ref={root} className="relative z-1 font-jp text-[#e5e7eb]">
        <section className="flex min-h-svh flex-col justify-center gap-7 px-[7vw] py-[12vh]" data-hero>
          <span className="w-fit rounded-full border border-[rgba(96,165,250,0.4)] bg-[rgba(59,130,246,0.1)] px-3.5 py-2 text-[12px] tracking-[0.1em] text-[#93c5fd]">
            ● 公開ベータ版を提供中
          </span>
          <h1 className="text-[clamp(48px,7vw,120px)] leading-[1.15] font-bold tracking-[-0.03em]" data-title data-intro>
            思考に、
            <br />
            <span className="text-[#a78bfa] [text-shadow:0_0_60px_rgba(139,92,246,0.6)]">かたちを。</span>
          </h1>
          <p className="max-w-[560px] text-[17px] leading-[1.9] opacity-85" data-hero-sub>
            SYNAPSE は、組織の知識をつなぎ、考え、形にする AI です。聞きたいことを入力すると、思考がそのかたちになります。
          </p>
          <Ask />
        </section>

        {STAGES.map((st, i) => (
          <section key={st.n} className={`flex min-h-svh items-center px-[7vw] ${i === 1 ? "justify-end" : ""}`} data-stage>
            <div className={`max-w-[500px] rounded-[20px] bg-[rgba(3,7,18,0.55)] p-9 ${glass}`} data-stage-inner>
              <span className="font-mono text-[#818cf8]">{st.n}</span>
              <h2 className="my-2 text-[clamp(44px,5.4vw,84px)] font-bold">{st.t}</h2>
              <p className="mb-[1.2rem] font-inter text-[15px] tracking-[0.1em] text-[#a5b4fc]">{st.en}</p>
              <p className="leading-[1.9] opacity-80">{st.body}</p>
            </div>
          </section>
        ))}

        <section className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,420px),1fr))] items-start gap-8 px-[7vw] py-[14vh]">
          <div
            className="overflow-hidden rounded-[14px] border border-[rgba(148,163,184,0.2)] bg-[rgba(2,6,23,0.9)] shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
            data-terminal
          >
            <div className="flex items-center gap-2 border-b border-[rgba(148,163,184,0.15)] px-4 py-3">
              <i className={dot} />
              <i className={dot} />
              <i className={dot} />
              <span className="ml-auto font-mono text-[11px] opacity-50">synapse — zsh</span>
            </div>
            <pre className="min-h-[250px] p-[22px] font-mono text-[13px] leading-[1.9] whitespace-pre-wrap">
              {lines.map((l, i) => (
                <div key={i} className={l.startsWith("✓") ? "text-[#86efac]" : l.startsWith("$") ? "text-[#93c5fd]" : ""}>
                  {l}
                </div>
              ))}
              <span className="animate-blink text-[#a855f7]">▋</span>
            </pre>
          </div>

          <div className={`rounded-[14px] bg-[rgba(3,7,18,0.6)] p-7 ${glass}`}>
            <p className={eyebrow}>部門ごとの使い方</p>
            <div className="mt-5 flex w-fit flex-wrap gap-1 rounded-xl bg-[rgba(30,41,59,0.6)] p-1">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`relative rounded-[9px] px-5 py-2.5 text-[14px] ${tab === t.id ? "text-white" : "text-[#94a3b8]"}`}
                >
                  {tab === t.id && (
                    <motion.span
                      layoutId="tab-pill"
                      className="absolute inset-0 rounded-[9px] bg-[linear-gradient(90deg,#3b82f6,#8b5cf6)]"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )}
                  <span className="relative">{t.label}</span>
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.p
                key={current.id}
                className="mt-7 min-h-[5.4em] text-[19px] leading-[1.8]"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
              >
                {current.text}
              </motion.p>
            </AnimatePresence>
          </div>
        </section>

        <section className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-8 px-[7vw] py-[12vh]" data-results>
          {[
            { to: "1200", unit: "社", l: "導入企業数" },
            { to: "38", unit: "%", l: "資料作成にかかる時間の削減（平均）" },
            { to: "4.8", dec: "1", unit: "/ 5", l: "管理者の満足度" },
          ].map((r) => (
            <div key={r.l} className="border-t border-[rgba(148,163,184,0.25)] pt-6" data-result>
              <strong className="font-inter text-[clamp(52px,6vw,96px)] leading-none font-bold tracking-[-0.03em] text-[#c4b5fd] tabular-nums">
                <span data-to={r.to} data-dec={r.dec}>
                  0
                </span>
                <small className="ml-1 text-[0.35em] text-[#e5e7eb]">{r.unit}</small>
              </strong>
              <p className="mt-3 text-[14px] opacity-70">{r.l}</p>
            </div>
          ))}
        </section>

        <section className="px-[7vw] py-[14vh]" data-cases>
          <p className={eyebrow}>導入事例</p>
          <h2 className={`${h2} mb-12`}>毎日の「探す」「まとめる」を、減らした会社たち。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-5">
            {CASES.map((c) => (
              <motion.article key={c.co} className={`flex flex-col gap-4 p-8 ${panel}`} whileHover={{ y: -8, borderColor: "rgba(167,139,250,0.6)" }} data-case>
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-[20px] font-bold">{c.co}</h3>
                  <span className="text-[12px] opacity-60">{c.tag}</span>
                </div>
                <p className="bg-[linear-gradient(90deg,#60a5fa,#c084fc)] bg-clip-text text-[24px] font-bold text-transparent">{c.result}</p>
                <p className="text-[14px] leading-[1.9] opacity-75">{c.body}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="px-[7vw] py-[14vh]" data-security>
          <p className={eyebrow}>セキュリティ</p>
          <h2 className={`${h2} mb-12`}>情報システム部門の方へ。</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-5">
            {SECURITY.map((s) => (
              <div key={s.t} className={`p-7 ${panel}`} data-sec>
                <span className="mb-4 grid size-10 place-items-center rounded-lg bg-[rgba(99,102,241,0.2)] text-[#a5b4fc]">✓</span>
                <h3 className="text-[18px] font-bold">{s.t}</h3>
                <p className="mt-2 text-[14px] leading-[1.8] opacity-70">{s.b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col items-center gap-12 px-[7vw] py-[14vh]" data-pricing>
          <div className="text-center">
            <p className={eyebrow}>料金プラン</p>
            <h2 className={h2}>チームの規模に合わせて。</h2>
          </div>
          <div
            className="relative grid w-80 cursor-pointer grid-cols-2 rounded-full bg-[rgba(30,41,59,0.8)] p-1"
            onClick={() => setYearly(!yearly)}
            role="switch"
            aria-checked={yearly}
          >
            {[
              { label: "月払い", on: !yearly },
              { label: "年払い 20%オフ", on: yearly },
            ].map((o) => (
              <span
                key={o.label}
                className={`relative z-1 p-2.5 text-center text-[13px] transition-colors duration-300 ${o.on ? "text-white" : "text-[#94a3b8]"}`}
              >
                {o.label}
              </span>
            ))}
            <motion.i
              layout
              className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full bg-[#3b82f6]"
              style={{ left: yearly ? "50%" : "4px" }}
              transition={{ type: "spring", stiffness: 500, damping: 35 }}
            />
          </div>
          <div className="grid w-full max-w-[1000px] grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
            {PLANS.map((p) => (
              <motion.div
                key={p.name}
                className={`relative flex flex-col gap-2 p-8 ${panel} ${p.hot ? "border-[rgba(167,139,250,0.7)] shadow-[0_0_50px_rgba(139,92,246,0.25)]" : ""}`}
                whileHover={{ y: -8 }}
                data-plan
              >
                {p.hot && <span className="absolute -top-3 left-8 rounded-full bg-[#8b5cf6] px-3 py-1 text-[12px] font-bold">おすすめ</span>}
                <h3 className="text-[18px] font-bold text-[#a5b4fc]">{p.name}</h3>
                <AnimatePresence mode="popLayout">
                  <motion.strong
                    key={String(yearly)}
                    className="font-inter text-[44px] tracking-[-0.03em]"
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -20, opacity: 0 }}
                  >
                    {p.m === 0 ? "無料" : `¥${Math.round(yearly ? p.m * 0.8 : p.m).toLocaleString()}`}
                  </motion.strong>
                </AnimatePresence>
                <span className="text-[12px] opacity-60">{p.m === 0 ? "ずっと無料" : "1ユーザーあたり / 月（税別）"}</span>
                <ul className="mt-5 flex flex-col gap-2 border-t border-[rgba(148,163,184,0.2)] pt-5 text-[14px]">
                  {p.f.map((x) => (
                    <li key={x}>
                      <span className="mr-2 text-[#a78bfa]">✓</span>
                      {x}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[960px] px-[7vw] py-[14vh]" data-faqs>
          <p className={eyebrow}>よくあるご質問</p>
          <h2 className={`${h2} mb-10`}>導入前によく聞かれること</h2>
          <Accordion
            items={FAQ}
            dataAttr="data-faq"
            itemClass="border-t border-[rgba(148,163,184,0.2)] last:border-b"
            buttonClass="py-6 text-[18px] font-bold"
            bodyClass="pb-7 leading-[1.9] opacity-75"
            iconClass="text-[28px] text-[#a78bfa]"
          />
        </section>

        <section className="flex min-h-[80svh] flex-col items-center justify-center gap-10 px-[7vw] pb-[16vh] text-center">
          <h2 className="text-[clamp(36px,5.6vw,96px)] leading-[1.3] font-bold">
            会社の知識を、
            <br />
            <span className="text-[#a78bfa]">みんなの頭脳に。</span>
          </h2>
          <div className="flex flex-wrap justify-center gap-4">
            <button className="rounded-xl bg-[linear-gradient(90deg,#3b82f6,#a855f7)] px-[34px] py-[18px] font-bold text-white shadow-[0_10px_40px_rgba(99,102,241,0.45)]">
              14日間 無料で試す
            </button>
            <button className="rounded-xl border border-[rgba(148,163,184,0.4)] px-[34px] py-[18px] font-bold">資料をダウンロード</button>
          </div>
          <p className="text-[12px] opacity-50">※ 架空のサービスです</p>
        </section>
      </main>
    </SmoothScroll>
  );
}
