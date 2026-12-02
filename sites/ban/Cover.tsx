import type { Rec } from "./records";

// ジャケットの図案。写真を使わず、6種類の図案を盤ごとの色で描く
export default function Cover({ r }: { r: Rec }) {
  const [a, b, c] = r.colors;
  const uid = `c-${r.id}`;
  return (
    <svg viewBox="0 0 100 100" className="block size-full" aria-hidden>
      <rect width={100} height={100} fill={a} />
      {r.art === 0 && (
        // 大きな円と帯
        <>
          <circle cx={62} cy={40} r={30} fill={b} />
          <rect x={0} y={70} width={100} height={9} fill={c} />
          <rect x={0} y={82} width={100} height={3} fill={c} />
        </>
      )}
      {r.art === 1 && (
        // 網点
        <>
          <defs>
            <pattern id={uid} width={6} height={6} patternUnits="userSpaceOnUse">
              <circle cx={3} cy={3} r={1.6} fill={b} />
            </pattern>
            <radialGradient id={`${uid}-g`}>
              <stop offset="0%" stopColor="white" />
              <stop offset="100%" stopColor="black" />
            </radialGradient>
            <mask id={`${uid}-m`}>
              <circle cx={35} cy={55} r={45} fill={`url(#${uid}-g)`} />
            </mask>
          </defs>
          <rect width={100} height={100} fill={`url(#${uid})`} mask={`url(#${uid}-m)`} />
          <rect x={60} y={10} width={30} height={30} fill={c} />
        </>
      )}
      {r.art === 2 && (
        // 題の頭文字を大きく
        <>
          <text x={-4} y={92} fontSize={110} fontWeight={900} fill={b} fontFamily="var(--f-syne), sans-serif" letterSpacing={-8}>
            {r.en.slice(0, 2)}
          </text>
          <rect x={8} y={8} width={22} height={4} fill={c} />
        </>
      )}
      {r.art === 3 && (
        // 斜めの縞
        <>
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={-60 + i * 14} y={-20} width={6} height={160} fill={i % 3 === 0 ? c : b} transform="rotate(35 50 50)" />
          ))}
          <rect x={10} y={10} width={80} height={80} fill="none" stroke={a} strokeWidth={6} />
        </>
      )}
      {r.art === 4 && (
        // 同心円
        <>
          {Array.from({ length: 9 }, (_, i) => (
            <circle key={i} cx={50} cy={50} r={46 - i * 5} fill={i % 2 ? a : i % 4 === 0 ? b : c} />
          ))}
        </>
      )}
      {r.art === 5 && (
        // 水平線に沈む太陽
        <>
          <defs>
            <linearGradient id={`${uid}-s`} x1={0} y1={0} x2={0} y2={1}>
              <stop offset="0%" stopColor={b} />
              <stop offset="100%" stopColor={c} />
            </linearGradient>
          </defs>
          <circle cx={50} cy={58} r={28} fill={`url(#${uid}-s)`} />
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={0} y={60 + i * 5.2} width={100} height={1.2 + i * 0.5} fill={a} />
          ))}
          <rect x={0} y={86} width={100} height={14} fill={a} />
        </>
      )}
      <text x={6} y={96} fontSize={5} fill={r.art === 3 ? a : c} fontFamily="var(--f-grotesk), sans-serif" fontWeight={700} letterSpacing={0.6}>
        {r.en}
      </text>
    </svg>
  );
}
