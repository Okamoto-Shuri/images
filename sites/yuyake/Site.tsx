"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, MotionConfig, animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import SiteChrome from "@/components/SiteChrome";
import {
  CATS,
  COURSES,
  HOUSES,
  MAP_H,
  MAP_W,
  PARK,
  POND,
  RAIL,
  ROADS,
  SHOPS,
  STAIRS,
  STATION,
  TEMPLE_GROUND,
  TREES,
  fmtHour,
  isOpen,
  palette,
  smooth,
  type Cat,
  type Shop,
} from "./map";
import StampCard, { GOAL, Hanko, tilt } from "./Stamp";

const ICON: Record<Cat, string> = { food: "食", cafe: "茶", craft: "工", see: "見" };
const catColor = (c: Cat) => CATS.find((x) => x.key === c)!.color;
const MAX_SCALE = 2.4;

/* ---------- 地図の絵（時刻が変わったときだけ描き直す） ---------- */

const MapArt = memo(function MapArt({ hour }: { hour: number }) {
  const p = palette(hour);
  const lamps = useMemo(() => Array.from({ length: 16 }, (_, i) => i), []);
  const main = ROADS[0].pts;
  return (
    <svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 block" aria-hidden>
      <defs>
        <radialGradient id="yk-lamp">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity={0.9} />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity={0} />
        </radialGradient>
        <pattern id="yk-paper" width={6} height={6} patternUnits="userSpaceOnUse">
          <circle cx={1} cy={1} r={0.6} fill={p.ink} opacity={0.05} />
        </pattern>
      </defs>
      <rect width={MAP_W} height={MAP_H} fill={p.ground} />
      <rect width={MAP_W} height={MAP_H} fill="url(#yk-paper)" />

      {/* 公園と池、お寺の境内 */}
      <rect x={PARK.x} y={PARK.y} width={PARK.w} height={PARK.h} rx={30} fill={p.tree} opacity={0.35} />
      <ellipse cx={POND.cx} cy={POND.cy} rx={POND.rx} ry={POND.ry} fill={p.water} stroke={p.edge} strokeWidth={3} />
      <rect
        x={TEMPLE_GROUND.x}
        y={TEMPLE_GROUND.y}
        width={TEMPLE_GROUND.w}
        height={TEMPLE_GROUND.h}
        rx={8}
        fill={p.block}
        stroke={p.edge}
        strokeWidth={2}
        strokeDasharray="6 5"
      />
      <g transform={`translate(${TEMPLE_GROUND.x + 140} ${TEMPLE_GROUND.y + 70})`}>
        <rect x={-60} y={-8} width={120} height={60} fill={p.house} stroke={p.edge} strokeWidth={2} />
        <path d="M-80 -8 Q0 -46 80 -8 Z" fill={p.roof} />
      </g>

      {/* 線路 */}
      <path d={smooth(RAIL)} fill="none" stroke={p.edge} strokeWidth={14} />
      <path d={smooth(RAIL)} fill="none" stroke={p.ground} strokeWidth={8} strokeDasharray="2 14" />

      {/* 道。縁取りを先に太く描いてから、中を塗る */}
      {ROADS.map((r) => (
        <path key={`e-${r.id}`} d={smooth(r.pts)} fill="none" stroke={p.edge} strokeWidth={r.w + 6} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {ROADS.map((r) => (
        <path key={r.id} id={`yk-road-${r.id}`} d={smooth(r.pts)} fill="none" stroke={p.road} strokeWidth={r.w} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {/* 石段 */}
      {Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        const x = STAIRS[0][0] + (STAIRS[1][0] - STAIRS[0][0]) * t;
        const y = STAIRS[0][1] + (STAIRS[1][1] - STAIRS[0][1]) * t;
        return <line key={i} x1={x - 14} y1={y - 14} x2={x + 14} y2={y + 14} stroke={p.edge} strokeWidth={3} />;
      })}

      {/* 家並み。夜は窓に明かりがつく */}
      {HOUSES.map((h, i) => (
        <g key={i} transform={`translate(${h.x.toFixed(1)} ${h.y.toFixed(1)}) rotate(${h.r.toFixed(2)})`}>
          <rect x={-h.w / 2} y={-h.h / 2} width={h.w} height={h.h} fill={p.house} stroke={p.edge} strokeWidth={1.5} />
          <rect x={-h.w / 2} y={-h.h / 2} width={h.w} height={h.h * 0.42} fill={p.roof} opacity={0.55 + h.tone * 0.35} />
          {h.lit && p.glow > 0.2 && <rect x={-4} y={2} width={8} height={6} fill="#ffd27a" opacity={p.glow} />}
        </g>
      ))}

      {/* 木 */}
      {TREES.map((t, i) => (
        <circle key={i} cx={t.x} cy={t.y} r={t.r} fill={p.tree} stroke={p.edge} strokeWidth={1.5} />
      ))}

      {/* 夜の街灯 */}
      {p.glow > 0.05 &&
        lamps.map((i) => {
          const t = i / 15;
          const k = Math.min(main.length - 2, Math.floor(t * (main.length - 1)));
          const f = t * (main.length - 1) - k;
          const x = main[k][0] + (main[k + 1][0] - main[k][0]) * f;
          const y = main[k][1] + (main[k + 1][1] - main[k][1]) * f + (i % 2 ? 30 : -30);
          return <circle key={i} cx={x} cy={y} r={46} fill="url(#yk-lamp)" opacity={p.glow * 0.8} />;
        })}

      {/* 地名 */}
      <g fill={p.ink} className="font-mincho" style={{ fontWeight: 700 }}>
        {ROADS.filter((r) => r.name).map((r) => (
          <text key={r.id} fontSize={r.id === "main" ? 26 : 18} letterSpacing={r.id === "main" ? 14 : 6} opacity={0.75} dy={-r.w / 2 - 10}>
            <textPath href={`#yk-road-${r.id}`} startOffset="30%">
              {r.name}
            </textPath>
          </text>
        ))}
        <text x={PARK.x + 20} y={PARK.y + PARK.h + 34} fontSize={18} opacity={0.7}>
          ひょうたん池公園
        </text>
        <text x={STATION[0] + 30} y={STATION[1] + 50} fontSize={22} opacity={0.85}>
          根津見駅
        </text>
      </g>
      <g transform={`translate(${STATION[0]} ${STATION[1]})`}>
        <rect x={-34} y={-18} width={68} height={36} rx={6} fill={p.ink} />
        <text x={0} y={7} textAnchor="middle" fontSize={18} fill={p.ground} className="font-mincho" style={{ fontWeight: 800 }}>
          駅
        </text>
      </g>
    </svg>
  );
});

/* ---------- ページ ---------- */

export default function Site() {
  const view = useRef<HTMLDivElement>(null);
  const [hour, setHour] = useState(16.5);
  const [cat, setCat] = useState<Cat | "all">("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [course, setCourse] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(true);
  const [size, setSize] = useState({ w: 1280, h: 800 });
  const [stamps, setStamps] = useState<string[]>([]);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const inv = useTransform(scale, (s) => 1 / s);
  const [zoom, setZoom] = useState(1);
  useMotionValueEvent(scale, "change", (s) => setZoom(Math.round(s * 20) / 20));
  const dragged = useRef(false);

  const minScale = Math.max(size.w / MAP_W, size.h / MAP_H);
  const clampX = useCallback((v: number, s: number) => Math.min(0, Math.max(size.w - MAP_W * s, v)), [size.w]);
  const clampY = useCallback((v: number, s: number) => Math.min(0, Math.max(size.h - MAP_H * s, v)), [size.h]);

  // 地図の点 (px, py) を画面の中心（左の一覧を開いているときは、その右側の中心）に持ってくる
  const flyTo = useCallback(
    (px: number, py: number, s = scale.get()) => {
      const ns = Math.min(MAX_SCALE, Math.max(minScale, s));
      const side = listOpen && size.w > 900 ? 380 : 0;
      const tx = clampX((size.w + side) / 2 - px * ns, ns);
      const ty = clampY(size.h / 2 - py * ns, ns);
      const spring = { type: "spring", stiffness: 70, damping: 18 } as const;
      animate(scale, ns, spring);
      animate(x, tx, spring);
      animate(y, ty, spring);
    },
    [clampX, clampY, listOpen, minScale, scale, size, x, y],
  );

  // カーソルの下の点を動かさずに拡大縮小する
  const zoomAt = useCallback(
    (cx: number, cy: number, factor: number, smoothly = false) => {
      const s0 = scale.get();
      const s1 = Math.min(MAX_SCALE, Math.max(minScale, s0 * factor));
      const nx = clampX(cx - (cx - x.get()) * (s1 / s0), s1);
      const ny = clampY(cy - (cy - y.get()) * (s1 / s0), s1);
      if (smoothly) {
        const t = { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } as const;
        animate(scale, s1, t);
        animate(x, nx, t);
        animate(y, ny, t);
      } else {
        scale.set(s1);
        x.set(nx);
        y.set(ny);
      }
    },
    [clampX, clampY, minScale, scale, x, y],
  );

  useLayoutEffect(() => {
    const measure = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // 最初は商店街の真ん中あたりを映す。時刻もいまに合わせる
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) return;
    first.current = false;
    const s = Math.max(minScale, Math.min(1, size.w / 1400));
    scale.set(s);
    x.set(clampX(size.w / 2 - 980 * s, s));
    y.set(clampY(size.h / 2 - 900 * s, s));
    const d = new Date();
    const h = d.getHours() + d.getMinutes() / 60;
    if (h >= 8) setHour(Math.round(h * 4) / 4);
    // size はまだ初期値のことがあるので、画面幅は直接読む
    if (window.innerWidth < 900) setListOpen(false);
  }, [clampX, clampY, minScale, scale, size, x, y]);

  useEffect(() => {
    const el = view.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0016));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const s = scale.get();
      if (e.key === "ArrowLeft") x.set(clampX(x.get() + 80, s));
      if (e.key === "ArrowRight") x.set(clampX(x.get() - 80, s));
      if (e.key === "ArrowUp") y.set(clampY(y.get() + 80, s));
      if (e.key === "ArrowDown") y.set(clampY(y.get() - 80, s));
      if (e.key === "+" || e.key === "=") zoomAt(size.w / 2, size.h / 2, 1.25, true);
      if (e.key === "-") zoomAt(size.w / 2, size.h / 2, 0.8, true);
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clampX, clampY, scale, size, x, y, zoomAt]);

  const pick = (s: Shop) => {
    setSelected(s.id);
    flyTo(s.x, s.y, Math.max(scale.get(), 1.35));
  };
  const toggleCourse = (id: string) => {
    const c = COURSES.find((k) => k.id === id)!;
    if (course === id) return setCourse(null);
    setCourse(id);
    setSelected(null);
    // コース全体が収まる倍率で映す
    const xs = c.path.map((p) => p[0]);
    const ys = c.path.map((p) => p[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 300;
    const h = Math.max(...ys) - Math.min(...ys) + 300;
    const side = listOpen && size.w > 900 ? 380 : 0;
    flyTo((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, Math.min((size.w - side) / w, (size.h - 160) / h));
  };

  const active = COURSES.find((c) => c.id === course);
  const shop = SHOPS.find((s) => s.id === selected);
  const visible = SHOPS.filter((s) => cat === "all" || s.cat === cat);
  const listed = [...visible].sort((a, b) => Number(isOpen(b, hour)) - Number(isOpen(a, hour)));
  const pal = palette(hour);
  const night = pal.glow > 0.6;
  // 夕方だけ、画面全体を橙色に染める
  const dusk = Math.max(0, 1 - Math.abs(hour - 17.25) / 1.6);

  return (
    <MotionConfig reducedMotion="user">
      <SiteChrome slug="yuyake" tone={night ? "dark" : "light"} />
      <div ref={view} className="fixed inset-0 touch-none overflow-hidden font-jp select-none" style={{ background: pal.ground, color: pal.ink }}>
        <motion.div
          className="absolute top-0 left-0 cursor-grab origin-top-left active:cursor-grabbing"
          style={{ x, y, scale, width: MAP_W, height: MAP_H }}
          drag
          dragConstraints={{ left: size.w - MAP_W * zoom, right: 0, top: size.h - MAP_H * zoom, bottom: 0 }}
          dragElastic={0.08}
          dragTransition={{ power: 0.28, timeConstant: 320, bounceStiffness: 260, bounceDamping: 30 }}
          onDragStart={() => (dragged.current = true)}
          onDragEnd={() => setTimeout(() => (dragged.current = false), 60)}
        >
          <MapArt hour={hour} />

          {/* さんぽコース。道をなぞるように線が引かれ、人が歩いていく */}
          <AnimatePresence>
            {active && (
              <motion.svg key={active.id} width={MAP_W} height={MAP_H} className="pointer-events-none absolute inset-0" exit={{ opacity: 0 }}>
                <motion.path
                  d={smooth(active.path)}
                  fill="none"
                  stroke="#d9573b"
                  strokeWidth={9}
                  strokeLinecap="round"
                  strokeDasharray="0 1"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 2.2, ease: "easeInOut" }}
                />
              </motion.svg>
            )}
          </AnimatePresence>
          {active && (
            <motion.div
              key={`walker-${active.id}`}
              className="pointer-events-none absolute top-0 left-0 grid size-9 place-items-center rounded-full border-[3px] border-white bg-[#d9573b] text-[14px] text-white shadow-lg"
              style={{ offsetPath: `path("${smooth(active.path)}")`, offsetRotate: "0deg" }}
              initial={{ offsetDistance: "0%" }}
              animate={{ offsetDistance: "100%" }}
              transition={{ duration: active.minutes / 5, ease: "linear", repeat: Infinity, repeatDelay: 1.2, delay: 2.2 }}
            >
              🚶
            </motion.div>
          )}

          {/* お店のピン。地図と一緒に拡大しないよう、逆の倍率をかける */}
          <AnimatePresence>
            {visible.map((s) => {
              const open = isOpen(s, hour);
              const stop = active?.stops.indexOf(s.id) ?? -1;
              const showName = zoom > 1.05 || selected === s.id || stop >= 0;
              return (
                <motion.div key={s.id} className="absolute top-0 left-0" style={{ x: s.x, y: s.y }}>
                  <motion.button
                    style={{ scale: inv }}
                    className="relative -translate-x-1/2 -translate-y-full origin-bottom"
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0 }}
                    transition={{ type: "spring", stiffness: 400, damping: 22 }}
                    onClick={() => !dragged.current && pick(s)}
                    aria-label={`${s.name}（${open ? "営業中" : "準備中"}）`}
                  >
                    <motion.span
                      className="flex items-center gap-1.5 rounded-full border-2 border-white py-1 pr-1 pl-1 shadow-[0_6px_16px_rgba(40,20,10,0.25)]"
                      style={{ background: open ? catColor(s.cat) : "#8b857a" }}
                      whileHover={{ y: -4 }}
                      animate={{ scale: selected === s.id ? 1.18 : 1 }}
                    >
                      <span className="grid size-7 place-items-center rounded-full bg-white/20 font-mincho text-[14px] font-extrabold text-white">
                        {stop >= 0 ? stop + 1 : ICON[s.cat]}
                      </span>
                      {showName && <span className="pr-2 text-[12px] font-bold whitespace-nowrap text-white">{s.name}</span>}
                    </motion.span>
                    <span className="mx-auto block h-2.5 w-0.5 bg-white" />
                  </motion.button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>

        {/* 夕焼けの色 */}
        <div
          className="pointer-events-none absolute inset-0 mix-blend-multiply"
          style={{ background: "linear-gradient(200deg,#ff9a5a,#ffd2a0 60%,#fff0e0)", opacity: dusk * 0.45 }}
        />

        {/* 左：題とお店の一覧 */}
        <LayoutGroup>
          <motion.aside
            layout
            className="absolute top-[78px] left-4 flex max-h-[calc(100svh-230px)] w-[min(350px,calc(100vw-32px))] flex-col overflow-hidden rounded-[22px] shadow-[0_20px_50px_rgba(40,20,10,0.18)] backdrop-blur-[14px] sm:left-6"
            style={{ background: night ? "rgba(27,31,51,0.82)" : "rgba(255,250,240,0.86)" }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
          >
            <motion.div layout="position" className="p-5 pb-3">
              <p className="font-grotesk text-[11px] font-bold tracking-[0.25em]" style={{ color: "#d9573b" }}>
                YUYAKE-ZAKA SHOPPING STREET
              </p>
              <div className="flex items-end justify-between gap-2">
                <h1 className="mt-2 font-mincho text-[26px] leading-[1.35] font-extrabold">
                  夕やけ坂
                  <br className="max-sm:hidden" />
                  さんぽ地図
                </h1>
                <button
                  onClick={() => setListOpen((o) => !o)}
                  className="shrink-0 rounded-full border border-current/20 px-3 py-1.5 text-[12px] font-bold whitespace-nowrap"
                  aria-expanded={listOpen}
                >
                  {listOpen ? "閉じる" : "お店を見る"}
                </button>
              </div>
            </motion.div>
            <AnimatePresence initial={false}>
              {listOpen && (
                <motion.div key="list" className="flex min-h-0 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className="px-5 text-[12px] leading-[1.8] opacity-70">ドラッグで移動、ホイールで拡大。時刻を変えると、開いているお店が変わります。</p>
                  <div className="mt-3 flex flex-wrap gap-1 px-4">
                    {CATS.map((c) => (
                      <button
                        key={c.key}
                        onClick={() => setCat(c.key)}
                        className="relative rounded-full px-3 py-1.5 text-[12px] font-bold"
                        aria-pressed={cat === c.key}
                      >
                        {cat === c.key && <motion.span layoutId="yk-cat" className="absolute inset-0 rounded-full" style={{ background: c.color }} />}
                        <span className={`relative ${cat === c.key ? "text-white" : "opacity-70"}`}>{c.name}</span>
                      </button>
                    ))}
                  </div>
                  <ul className="mt-2 min-h-0 overflow-y-auto px-2 pb-3">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {listed.map((s) => {
                        const open = isOpen(s, hour);
                        return (
                          <motion.li
                            key={s.id}
                            layout
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          >
                            <button
                              onClick={() => pick(s)}
                              className={`flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors ${selected === s.id ? "bg-current/10" : "hover:bg-current/5"}`}
                            >
                              <span
                                className="grid size-8 shrink-0 place-items-center rounded-full font-mincho text-[13px] font-extrabold text-white"
                                style={{ background: open ? catColor(s.cat) : "#8b857a" }}
                              >
                                {ICON[s.cat]}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14px] font-bold">{s.name}</span>
                                <span className="block text-[11px] opacity-60">
                                  {s.open === 0 && s.close === 24 ? "いつでも" : `${fmtHour(s.open)}〜${fmtHour(s.close)}`}
                                </span>
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${open ? "bg-[#3f7a6a] text-white" : "bg-current/10 opacity-70"}`}
                              >
                                {open ? "営業中" : "準備中"}
                              </span>
                            </button>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.aside>
        </LayoutGroup>

        <StampCard stamps={stamps} night={night} onUsed={() => setStamps([])} />

        {/* 右：拡大縮小 */}
        <div className="absolute top-1/2 right-4 flex -translate-y-1/2 flex-col gap-1.5 sm:right-6">
          {[
            ["+", 1.3, "拡大"],
            ["−", 0.77, "縮小"],
          ].map(([l, f, label]) => (
            <motion.button
              key={label as string}
              whileTap={{ scale: 0.9 }}
              onClick={() => zoomAt(size.w / 2, size.h / 2, f as number, true)}
              className="grid size-11 place-items-center rounded-full text-[22px] shadow-[0_8px_20px_rgba(40,20,10,0.18)]"
              style={{ background: night ? "#2b3152" : "#fffaf0" }}
              aria-label={label as string}
            >
              {l}
            </motion.button>
          ))}
        </div>

        {/* 下：時刻とコース */}
        <div className="absolute inset-x-3 bottom-[70px] flex justify-center">
          <div
            className="flex max-w-full flex-wrap items-center justify-center gap-x-5 gap-y-3 rounded-[22px] px-5 py-3.5 shadow-[0_20px_50px_rgba(40,20,10,0.2)] backdrop-blur-[14px]"
            style={{ background: night ? "rgba(27,31,51,0.85)" : "rgba(255,250,240,0.9)" }}
          >
            <label className="flex items-center gap-3">
              <span className="text-[18px]" aria-hidden>
                {hour < 16 ? "☀️" : hour < 19 ? "🌇" : "🌙"}
              </span>
              <span className="w-12 font-grotesk text-[18px] font-bold tabular-nums">{fmtHour(hour)}</span>
              <input
                type="range"
                min={8}
                max={23.75}
                step={0.25}
                value={hour}
                onChange={(e) => setHour(+e.target.value)}
                className="w-[min(220px,40vw)] accent-[#d9573b]"
                aria-label="時刻"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COURSES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => toggleCourse(c.id)}
                  className={`rounded-full px-3.5 py-2 text-[12px] font-bold transition-colors ${course === c.id ? "bg-[#d9573b] text-white" : "bg-current/8"}`}
                  aria-pressed={course === c.id}
                >
                  {c.name} <span className="opacity-60">{c.minutes}分</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* お店のカード / コースの説明 */}
        <AnimatePresence mode="wait">
          {(shop || active) && (
            <motion.div
              key={shop?.id ?? active!.id}
              className="absolute right-4 bottom-[150px] w-[min(330px,calc(100vw-32px))] rounded-[22px] p-5 shadow-[0_24px_60px_rgba(40,20,10,0.25)] sm:right-20 max-sm:bottom-[190px]"
              style={{ background: night ? "#20253c" : "#fffaf0" }}
              initial={{ opacity: 0, y: 30, rotate: 2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              exit={{ opacity: 0, y: 16, transition: { duration: 0.15 } }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
            >
              {shop ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white" style={{ background: catColor(shop.cat) }}>
                      {CATS.find((c) => c.key === shop.cat)!.name}
                    </span>
                    <button onClick={() => setSelected(null)} className="size-8 text-[18px] opacity-60" aria-label="閉じる">
                      ×
                    </button>
                  </div>
                  <h2 className="mt-2 font-mincho text-[22px] font-extrabold">{shop.name}</h2>
                  <p className="mt-2 text-[13px] leading-[1.85] opacity-80">{shop.body}</p>
                  {/* スタンプラリー。押せるのは営業中のお店だけ */}
                  <div className="mt-3 flex items-center gap-3">
                    {stamps.includes(shop.id) ? (
                      <motion.span initial={{ scale: 2.4, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
                        <Hanko id={shop.id} size={46} rot={tilt(stamps.indexOf(shop.id))} />
                      </motion.span>
                    ) : (
                      <button
                        onClick={() => stamps.length < GOAL && setStamps((st) => [...st, shop.id])}
                        disabled={!isOpen(shop, hour) || stamps.length >= GOAL}
                        className="rounded-full border-2 border-[#c8322a] px-4 py-1.5 text-[12px] font-bold text-[#c8322a] disabled:border-current/20 disabled:text-current disabled:opacity-40"
                      >
                        スタンプを押す
                      </button>
                    )}
                    <span className="text-[11px] opacity-60">
                      {stamps.includes(shop.id) ? "押しました" : !isOpen(shop, hour) ? "営業中だけ押せます" : stamps.length >= GOAL ? "台紙がいっぱいです" : `あと${GOAL - stamps.length}つで福引き`}
                    </span>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-current/15 pt-3 text-[12px]">
                    <span className="font-bold">{shop.pick}</span>
                    <span className={isOpen(shop, hour) ? "font-bold text-[#3f7a6a]" : "opacity-60"}>
                      {isOpen(shop, hour) ? `営業中 · ${fmtHour(shop.close)}まで` : shop.open > hour ? `${fmtHour(shop.open)}から` : "本日の営業は終了"}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-bold tracking-[0.2em] text-[#d9573b]">WALKING COURSE</p>
                  <h2 className="mt-2 font-mincho text-[22px] font-extrabold">
                    {active!.name} <span className="text-[14px] opacity-60">約{active!.minutes}分</span>
                  </h2>
                  <p className="mt-2 text-[13px] leading-[1.85] opacity-80">{active!.body}</p>
                  <ol className="mt-3 flex flex-col gap-1 border-t border-current/15 pt-3 text-[13px]">
                    {active!.stops.map((id, i) => {
                      const s = SHOPS.find((k) => k.id === id)!;
                      return (
                        <li key={id}>
                          <button onClick={() => pick(s)} className="flex w-full items-center gap-2 text-left hover:underline">
                            <span className="grid size-5 place-items-center rounded-full bg-[#d9573b] text-[11px] font-bold text-white">{i + 1}</span>
                            {s.name}
                            {!isOpen(s, hour) && <span className="text-[11px] opacity-50">（準備中）</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </>
              )}
              <p className="mt-3 text-[10px] opacity-40">※ 架空の商店街です</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
