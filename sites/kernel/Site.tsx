"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { useGSAP } from "@gsap/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SiteChrome from "@/components/SiteChrome";
import type { Model } from "./Scene";
import Guard from "./Guard";

gsap.registerPlugin(ScrambleTextPlugin);

const Scene = dynamic(() => import("./Scene"), { ssr: false });

const CHARS = "01<>/\\|#%&*アイウエオカキクケコ";
const reduce = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 意味のない文字の羅列から、本来の文字列へ解読されていく1行 */
function Line({ text, delay = 0, className = "" }: { text: string; delay?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const el = ref.current!;
    if (reduce()) {
      el.textContent = text;
      return;
    }
    gsap.to(el, {
      duration: Math.min(1.1, 0.25 + text.length * 0.012),
      delay,
      ease: "none",
      scrambleText: { text, chars: CHARS, revealDelay: 0.15, speed: 0.8 },
    });
  });
  return (
    <span ref={ref} className={`block min-h-[1.7em] whitespace-pre-wrap ${className}`}>
      {" "}
    </span>
  );
}

/** [#####.....] 形式の進捗。gsap で 0 → 100 を進める */
function Bar({ label, delay, onDone }: { label: string; delay: number; onDone?: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const o = { v: 0 };
    gsap.to(o, {
      v: 100,
      duration: reduce() ? 0.01 : 1.1,
      delay,
      ease: "power1.inOut",
      onUpdate: () => {
        const n = Math.round(o.v / 5);
        ref.current!.textContent = `${label.padEnd(12, " ")} [${"#".repeat(n)}${".".repeat(20 - n)}] ${String(Math.round(o.v)).padStart(3, " ")}%`;
      },
      onComplete: onDone,
    });
  });
  return <span ref={ref} className="block min-h-[1.7em] whitespace-pre text-[#39ff88]/80" />;
}

const LOGO = String.raw` _  _______ ____  _   _ _____ _
| |/ / ____|  _ \| \ | | ____| |
| ' /|  _| | |_) |  \| |  _| | |
| . \| |___|  _ <| |\  | |___| |___
|_|\_\_____|_| \_\_| \_|_____|_____|`;

const COMMANDS: [string, string][] = [
  ["help", "コマンドの一覧"],
  ["about", "カーネルについて"],
  ["services", "診断のメニューと料金"],
  ["scan", "このブラウザを、その場で診断する"],
  ["guard", "30秒間、ファイアウォールの監視を体験する"],
  ["cases", "これまでの事例"],
  ["contact", "相談の申し込み"],
  ["clear", "画面を消す"],
  ["exit", "ショーケースに戻る"],
];

type Entry = { id: number; node: React.ReactNode };
type Ask = { step: number; name: string; email: string } | null;

let uid = 0;

/** ブラウザから取れる情報を集める（どこにも送らない） */
function collect() {
  let gpu = "不明";
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    if (gl && ext)
      gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
        .replace(/^ANGLE \((.+)\)$/, "$1")
        .slice(0, 48);
  } catch {}
  const nav = navigator as Navigator & { deviceMemory?: number };
  const items = [
    { ok: location.protocol === "https:", label: "通信の暗号化", value: location.protocol === "https:" ? "HTTPS" : "HTTP（暗号化されていません）" },
    { ok: navigator.cookieEnabled, label: "Cookie", value: navigator.cookieEnabled ? "有効" : "無効" },
    { ok: navigator.doNotTrack === "1", label: "Do Not Track", value: navigator.doNotTrack === "1" ? "送信している" : "送信していない" },
    { ok: true, label: "言語", value: navigator.language },
    { ok: true, label: "タイムゾーン", value: Intl.DateTimeFormat().resolvedOptions().timeZone },
    { ok: true, label: "画面", value: `${screen.width}×${screen.height} @${devicePixelRatio}x` },
    { ok: true, label: "CPU", value: `${navigator.hardwareConcurrency ?? "?"}コア` },
    { ok: true, label: "メモリ", value: nav.deviceMemory ? `約${nav.deviceMemory}GB` : "非公開" },
    { ok: true, label: "GPU", value: gpu },
  ];
  // 組み合わせると、どれくらい見分けがつくか。簡単なハッシュで示す
  const src = items.map((i) => i.value).join("|") + navigator.userAgent;
  let h = 2166136261;
  for (let i = 0; i < src.length; i++) h = Math.imul(h ^ src.charCodeAt(i), 16777619);
  return { items, hash: (h >>> 0).toString(16).padStart(8, "0") };
}

export default function Site() {
  const scroller = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [log, setLog] = useState<Entry[]>([]);
  const [value, setValue] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState(-1);
  const [busy, setBusy] = useState(true);
  const [model, setModel] = useState<Model>("globe");
  const [scanning, setScanning] = useState(false);
  const [ask, setAsk] = useState<Ask>(null);
  const [compact, setCompact] = useState(false);
  const [guard, setGuard] = useState(false);
  const timers = useRef<number[]>([]);

  const print = useCallback((node: React.ReactNode) => setLog((l) => [...l, { id: ++uid, node }]), []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, reduce() ? 0 : ms));

  // 出力が増えたり、解読で行が伸びたりしたら、いちばん下まで送る
  useEffect(() => {
    const ro = new ResizeObserver(() => scroller.current!.scrollTo({ top: scroller.current!.scrollHeight }));
    ro.observe(inner.current!);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const m = () => setCompact(window.innerWidth < 900);
    m();
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);

  // 起動の表示
  useEffect(() => {
    const boot = [
      "KERNEL SECURITY OS v4.2.0 (tty1)",
      "[ OK ] 暗号モジュールを読み込みました",
      "[ OK ] 侵入検知エンジンを起動しました",
      "[ OK ] 42名のアナリストに接続しました",
    ];
    boot.forEach((t, i) => later(250 + i * 280, () => print(<Line text={t} className={t.startsWith("[ OK ]") ? "text-[#39ff88]/75" : "opacity-60"} />)));
    later(1500, () =>
      print(
        <motion.pre
          className="my-3 text-[clamp(8px,1.25vw,15px)] leading-[1.15] text-[#39ff88]"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
        >
          {LOGO}
        </motion.pre>,
      ),
    );
    later(1900, () => print(<Line text="攻撃者と同じ目線で、あなたのシステムを診断します。" className="text-[15px] text-white" />));
    later(2300, () => {
      print(<Line text="「help」と入力するか、下のボタンを押してください。" className="opacity-60" />);
      setBusy(false);
      input.current?.focus();
    });
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const scan = () => {
    setBusy(true);
    setModel("globe");
    setScanning(true);
    const { items, hash } = collect();
    print(<Line text="このブラウザを診断します。集めた情報は、この画面の外には送りません。" />);
    const steps = ["通信", "保存領域", "追跡対策", "端末の特徴"];
    steps.forEach((s, i) => later(300 + i * 1200, () => print(<Bar label={s} delay={0} />)));
    later(300 + steps.length * 1200 + 300, () => {
      items.forEach((it, i) =>
        print(
          <Line
            delay={i * 0.08}
            text={`${it.ok ? "  ✓" : "  !"} ${it.label.padEnd(8, "　")} ${it.value}`}
            className={it.ok ? "text-[#c9ffd9]" : "text-[#ffcf5c]"}
          />,
        ),
      );
      const warn = items.filter((i) => !i.ok).length;
      later(900, () => {
        print(<Line text={`指紋ハッシュ: ${hash}`} className="mt-2 text-white" />);
        print(<Line text="これらを組み合わせると、Cookie を消しても、このブラウザを見分けられる場合があります。" className="opacity-75" />);
        print(
          <Line
            text={warn ? `注意が ${warn} 件あります。サイトの運営者は、同じ点を利用者側からも見ています。` : "大きな問題は見つかりませんでした。"}
            className="text-[#ffcf5c]"
          />,
        );
        setScanning(false);
        setBusy(false);
      });
    });
  };

  const run = (raw: string) => {
    const cmd = raw.trim();
    // 相談の申し込みは、名前 → メール → 内容 の順に聞く
    if (ask) {
      print(<span className="block text-white/80">{`> ${cmd}`}</span>);
      if (ask.step === 0) {
        if (!cmd) return print(<Line text="お名前を入力してください。" className="text-[#ffcf5c]" />);
        setAsk({ ...ask, step: 1, name: cmd });
        return print(<Line text="メールアドレスを入力してください。" />);
      }
      if (ask.step === 1) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cmd))
          return print(<Line text="メールアドレスの形式が正しくありません。もう一度どうぞ。" className="text-[#ffcf5c]" />);
        setAsk({ ...ask, step: 2, email: cmd });
        return print(<Line text="ご相談の内容を、ひとことで教えてください。" />);
      }
      setAsk(null);
      setModel("shield");
      print(<Line text={`${ask.name} さん、ありがとうございます。`} className="text-white" />);
      print(<Line delay={0.3} text={`2営業日以内に ${ask.email} へご連絡します。`} />);
      return print(<Line delay={0.6} text="（デモのため、実際には送信していません）" className="opacity-50" />);
    }

    print(
      <span className="block">
        <span className="text-[#39ff88]">guest@kernel</span>
        <span className="opacity-60">:~$ </span>
        <span className="text-white">{cmd}</span>
      </span>,
    );
    if (!cmd) return;
    setHistory((h) => [cmd, ...h].slice(0, 30));
    setCursor(-1);
    const [name] = cmd.toLowerCase().split(/\s+/);

    switch (name) {
      case "help":
        setModel("globe");
        COMMANDS.forEach(([c, d], i) => print(<Line delay={i * 0.05} text={`  ${c.padEnd(10, " ")} ${d}`} />));
        break;
      case "about":
        setModel("shield");
        [
          "株式会社カーネル（2012年創業・東京）",
          "ホワイトハッカー42名が、攻撃者と同じ手順でシステムを調べ、",
          "見つけた穴と、その塞ぎ方を報告します。",
          "",
          "  診断実績      1,280件",
          "  発見した脆弱性  9,400件以上",
          "  CVE 登録      37件",
        ].forEach((t, i) => print(<Line delay={i * 0.08} text={t} className={i === 0 ? "text-white" : ""} />));
        break;
      case "services":
        setModel("lock");
        [
          ["Webアプリ診断", "ログイン、決済、管理画面を、手作業で調べます", "¥800,000〜"],
          ["ペネトレーションテスト", "社内ネットワークに、実際に侵入を試みます", "¥1,800,000〜"],
          ["クラウド設定診断", "AWS / GCP / Azure の設定の穴を洗い出します", "¥600,000〜"],
          ["インシデント対応", "侵入されたときに、24時間以内に駆けつけます", "年額 ¥2,400,000"],
        ].forEach(([n, d, p], i) => {
          print(<Line delay={i * 0.12} text={`▸ ${n}  ${p}`} className="mt-1 text-white" />);
          print(<Line delay={i * 0.12 + 0.05} text={`  ${d}`} className="opacity-70" />);
        });
        break;
      case "scan":
        scan();
        break;
      case "guard":
        setBusy(true);
        setModel("shield");
        setScanning(true);
        setGuard(true);
        print(<Line text="shop.example のアクセスを30秒間、見張ります。怪しい接続元を遮断してください。" className="text-white" />);
        break;
      case "cases":
        setModel("shield");
        [
          ["EC サイト（小売）", "注文番号を書き換えると、他人の注文が見られる穴を発見。公開前に修正。"],
          ["自治体の予約システム", "管理画面のパスワードが、初期値のまま。3時間で対応。"],
          ["フィンテック", "API の回数制限がなく、総当たりで口座番号を推測できる状態を報告。"],
        ].forEach(([t, d], i) => {
          print(<Line delay={i * 0.15} text={`# ${t}`} className="mt-1 text-white" />);
          print(<Line delay={i * 0.15 + 0.05} text={`  ${d}`} className="opacity-75" />);
        });
        break;
      case "contact":
        setModel("shield");
        setAsk({ step: 0, name: "", email: "" });
        print(<Line text="ご相談を受け付けます（Esc で中止）。お名前を入力してください。" />);
        break;
      case "clear":
        setLog([]);
        break;
      case "exit":
        print(<Line text="ショーケースに戻ります…" />);
        later(700, () => (window.location.href = "/"));
        break;
      case "sudo":
        print(<Line text="guest には権限がありません。この操作は記録されました。" className="text-[#ff5c5c]" />);
        break;
      case "whoami":
        print(<Line text="guest（あなたです）" />);
        break;
      default:
        print(<Line text={`${name}: コマンドが見つかりません。「help」で一覧を表示します。`} className="text-[#ffcf5c]" />);
    }
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      if (busy) return;
      run(value);
      setValue("");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const c = Math.min(history.length - 1, cursor + 1);
      if (c >= 0) (setCursor(c), setValue(history[c]));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const c = cursor - 1;
      setCursor(Math.max(-1, c));
      setValue(c >= 0 ? history[c] : "");
    } else if (e.key === "Tab") {
      e.preventDefault();
      const hit = COMMANDS.find(([c]) => value && c.startsWith(value.toLowerCase()));
      if (hit) setValue(hit[0]);
    } else if (e.key === "Escape" && ask) {
      setAsk(null);
      print(<Line text="申し込みを中止しました。" className="opacity-60" />);
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setLog([]);
    }
  };

  const prompt = ask ? ["お名前", "メール", "内容"][ask.step] + " >" : null;

  return (
    <MotionConfig reducedMotion="user">
      <Scene model={model} scanning={scanning} compact={compact} />
      <SiteChrome slug="kernel" />
      <AnimatePresence>
        {guard && (
          <Guard
            onEnd={(lines) => {
              setGuard(false);
              setScanning(false);
              setBusy(false);
              lines.forEach((t, i) => print(<Line delay={i * 0.2} text={t} className={i === 0 ? "text-white" : "opacity-80"} />));
            }}
          />
        )}
      </AnimatePresence>
      <main
        className="fixed inset-0 z-1 font-mono text-[14px] leading-[1.7] text-[#b8f5cc]"
        onClick={() => window.getSelection()?.isCollapsed && input.current?.focus()}
      >
        {/* 文字が読みやすいよう、端末の側だけ背景を暗くする */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.92)_0%,rgba(0,0,0,0.85)_45%,transparent_75%)] max-lg:bg-black/70" />
        <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.25)_0px,rgba(0,0,0,0.25)_1px,transparent_1px,transparent_3px)]" />
        <div className="relative flex h-full w-[min(760px,100%)] flex-col px-[max(20px,4vw)] pt-[84px] pb-[76px]">
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]" aria-live="polite">
            <div ref={inner}>
              {log.map((e) => (
                <div key={e.id}>{e.node}</div>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["help", "services", "scan", "guard", "contact"].map((c) => (
              <motion.button
                key={c}
                whileTap={{ scale: 0.94 }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (busy || ask) return;
                  run(c);
                  input.current?.focus();
                }}
                disabled={busy || !!ask}
                className="rounded-[4px] border border-[#39ff88]/35 px-3 py-1.5 text-[12px] text-[#39ff88] transition-colors hover:bg-[#39ff88] hover:text-black disabled:opacity-30"
              >
                {c}
              </motion.button>
            ))}
          </div>
          <label className="mt-3 flex items-center gap-2 border-t border-[#39ff88]/20 pt-3">
            {prompt ? (
              <span className="shrink-0 text-[#ffcf5c]">{prompt}</span>
            ) : (
              <span className="shrink-0">
                <span className="text-[#39ff88]">guest@kernel</span>
                <span className="opacity-60">:~$</span>
              </span>
            )}
            <span className="relative flex-1">
              <input
                ref={input}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={onKey}
                className="w-full bg-transparent text-white caret-transparent outline-none"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-label="コマンドを入力"
              />
              {/* ブロック型のカーソル */}
              <span
                className="pointer-events-none absolute top-1/2 h-[1.2em] w-[0.6em] -translate-y-1/2 animate-blink bg-[#39ff88]"
                style={{ left: `${value.length * 0.6}em` }}
              />
            </span>
            {busy && <span className="shrink-0 animate-blink text-[11px] opacity-60">実行中</span>}
          </label>
          <p className="mt-2 text-[10px] opacity-40">↑↓ 履歴 · TAB 補完 · CTRL+L 消去 · ※ 架空のセキュリティ会社です</p>
        </div>
      </main>
    </MotionConfig>
  );
}
