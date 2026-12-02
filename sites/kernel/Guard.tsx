"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";

// ファイアウォール監視：流れてくるアクセスの記録を見て、怪しい接続元をクリックで遮断する。
// ログイン失敗を繰り返す相手と、短い時間に大量に来る相手が紛れている。お客さんを止めてしまうと売上が落ちる。
const DURATION = 30;
const TICK = 450;

type Row = { id: number; t: number; ip: string; req: string; code: number; bad: boolean; dropped: boolean };

const CUSTOMERS = ["203.0.113.24", "203.0.113.57", "198.51.100.8", "198.51.100.91", "192.0.2.33", "192.0.2.140"];
const PAGES = ["GET /", "GET /products", "GET /products/12", "GET /products/48", "POST /cart", "GET /cart", "POST /checkout"];
const ATTACK = { login: "198.51.100.203", flood: "203.0.113.250" };

let uid = 0;

export default function Guard({ onEnd }: { onEnd: (summary: string[]) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [left, setLeft] = useState(DURATION);
  const [stats, setStats] = useState({ through: 0, stopped: 0, lost: 0 });
  const blockedRef = useRef<string[]>([]);
  blockedRef.current = blocked;
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const ended = useRef(false);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    let t = 0;
    const id = window.setInterval(() => {
      t += TICK / 1000;
      const add: Omit<Row, "id" | "dropped">[] = [];
      const c = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)];
      // お客さんは、たまにパスワードを1回だけ打ち間違える
      if (Math.random() < 0.08) add.push({ t, ip: c, req: "POST /login", code: 401, bad: false });
      else add.push({ t, ip: c, req: PAGES[Math.floor(Math.random() * PAGES.length)], code: 200, bad: false });
      if (t > 4 && Math.random() < 0.65) add.push({ t, ip: ATTACK.login, req: "POST /login", code: 401, bad: true });
      if (t > 14) for (let k = 0; k < 2; k++) add.push({ t, ip: ATTACK.flood, req: "GET /products", code: 429, bad: true });
      const bl = blockedRef.current;
      let { through, stopped, lost } = statsRef.current;
      const made = add.map((r) => {
        const dropped = bl.includes(r.ip);
        if (r.bad) dropped ? stopped++ : through++;
        else if (dropped) lost++;
        return { ...r, id: ++uid, dropped };
      });
      setStats({ through, stopped, lost });
      setRows((rs) => [...rs, ...made].slice(-16));
      setLeft(Math.max(0, Math.ceil(DURATION - t)));
      if (t >= DURATION && !ended.current) {
        ended.current = true;
        window.clearInterval(id);
        const total = through + stopped;
        const rate = total ? Math.round((stopped / total) * 100) : 0;
        endRef.current([
          `監視終了。不審なアクセスの ${rate}% を遮断しました（通過 ${through} 件）。`,
          lost ? `お客さんのアクセスを ${lost} 件止めてしまいました。1回の打ち間違いは、攻撃ではありません。` : "お客さんは1人も止めませんでした。",
          "ログイン失敗の連続には回数制限と通知、大量アクセスには流量制限を。カーネルは、この設定の見直しから手伝います。",
        ]);
      }
    }, TICK);
    return () => window.clearInterval(id);
  }, []);

  const toggle = (ip: string) => setBlocked((b) => (b.includes(ip) ? b.filter((x) => x !== ip) : [...b, ip]));

  return (
    <motion.div
      className="fixed top-[84px] right-[max(20px,3vw)] z-2 w-[min(520px,calc(100vw-40px))] rounded-[6px] border border-[#39ff88]/40 bg-black/90 p-4 font-mono text-[12px] text-[#b8f5cc] shadow-[0_0_40px_rgba(57,255,136,0.15)] max-lg:top-auto max-lg:bottom-[150px]"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <span className="text-[#39ff88]">FIREWALL WATCH — shop.example</span>
        <span className="text-[#ffcf5c]">残り {left}s</span>
      </div>
      <p className="mt-1 text-[11px] opacity-60">怪しい行をクリックすると、その接続元を遮断します（もう一度で解除）。</p>
      <div className="mt-3 h-[260px] overflow-hidden max-lg:h-[180px]">
        {rows.map((r) => (
          <button
            key={r.id}
            onClick={() => toggle(r.ip)}
            className={`flex w-full gap-3 text-left leading-[1.6] hover:bg-[#39ff88]/10 ${r.dropped ? "text-[#ff5c5c]/60 line-through" : r.code === 200 ? "" : "text-[#ffcf5c]"}`}
          >
            <span className="w-10 opacity-50">{r.t.toFixed(1)}</span>
            <span className="w-[120px]">{r.ip}</span>
            <span className="flex-1 truncate">{r.req}</span>
            <span>{r.dropped ? "DROP" : r.code}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#39ff88]/20 pt-3 text-center">
        <p>
          <span className="block text-[18px] text-[#39ff88]">{stats.stopped}</span>遮断した攻撃
        </p>
        <p>
          <span className="block text-[18px] text-[#ffcf5c]">{stats.through}</span>通過した攻撃
        </p>
        <p>
          <span className="block text-[18px] text-[#ff5c5c]">{stats.lost}</span>止めたお客さん
        </p>
      </div>
      {blocked.length > 0 && <p className="mt-2 truncate text-[11px] opacity-70">遮断中: {blocked.join(", ")}</p>}
    </motion.div>
  );
}
