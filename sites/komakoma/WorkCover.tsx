import { focusLines, speedLines, spiky } from "./art";
import type { Motif, Work } from "./data";

const INK = "#111";

// 作品ごとの表紙。モチーフの絵を1つ大きく置き、題名は右端に縦書きで入れる

function MotifArt({ m, accent }: { m: Motif; accent: string }) {
  switch (m) {
    case "demon":
      return (
        <g>
          <path d="M92 150 L110 70 L130 140 M208 150 L190 70 L170 140" fill={INK} stroke={INK} strokeWidth={10} strokeLinejoin="round" />
          <circle cx={150} cy={200} r={70} fill="#fff" stroke={INK} strokeWidth={6} />
          <path d="M112 196 l26 10 M188 196 l-26 10" stroke={INK} strokeWidth={8} strokeLinecap="round" />
          <path d="M126 236 Q150 250 174 236" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
          <path d="M60 420 C70 310 110 280 150 280 C190 280 230 310 240 420 Z" fill={INK} />
          <path d="M140 284 L160 284 L166 360 L150 376 L134 360 Z" fill={accent} />
        </g>
      );
    case "bowl":
      return (
        <g>
          {[110, 150, 190].map((x, i) => (
            <path key={x} d={`M${x} 190 q-18 -30 0 -60 q18 -30 0 -60`} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" opacity={0.7 - i * 0.1} />
          ))}
          <ellipse cx={150} cy={220} rx={110} ry={26} fill={accent} stroke={INK} strokeWidth={6} />
          <path d="M40 220 Q50 330 150 330 Q250 330 260 220 Z" fill="#fff" stroke={INK} strokeWidth={6} />
          <path d="M70 250 Q150 280 230 250" fill="none" stroke={INK} strokeWidth={4} strokeDasharray="10 8" />
          <path d="M200 90 L250 240 M216 84 L262 234" stroke={INK} strokeWidth={6} strokeLinecap="round" />
        </g>
      );
    case "rocket":
      return (
        <g>
          <circle cx={230} cy={90} r={40} fill="none" stroke={INK} strokeWidth={4} />
          <path d="M150 60 C190 110 190 220 176 280 L124 280 C110 220 110 110 150 60 Z" fill="#fff" stroke={INK} strokeWidth={6} />
          <circle cx={150} cy={160} r={18} fill={accent} stroke={INK} strokeWidth={5} />
          <path d="M124 240 L90 300 L126 290 Z M176 240 L210 300 L174 290 Z" fill={INK} />
          <path d="M130 290 Q150 380 170 290 Z" fill={accent} />
          <path d={speedLines(90, 210, 320, 420, { n: 14, seed: 4, thick: 5 })} fill={INK} transform="rotate(90 150 370)" />
        </g>
      );
    case "heart":
      return (
        <g>
          <path d="M150 300 C40 220 70 110 150 160 C230 110 260 220 150 300 Z" fill={accent} stroke={INK} strokeWidth={6} />
          {[
            [70, 110],
            [236, 150],
            [88, 290],
            [220, 320],
          ].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 16} l5 11 l11 5 l-11 5 l-5 11 l-5 -11 l-11 -5 l11 -5 Z`} fill={INK} />
          ))}
        </g>
      );
    case "door":
      return (
        <g>
          <rect x={70} y={70} width={160} height={290} fill={INK} />
          <rect x={84} y={84} width={132} height={276} fill="#2a2a2a" />
          <circle cx={198} cy={230} r={8} fill="#fff" />
          <text x={150} y={130} fontSize={30} fill="#fff" textAnchor="middle" fontFamily="var(--f-mono)">
            403
          </text>
          <ellipse cx={150} cy={220} rx={34} ry={20} fill="#fff" />
          <circle cx={150} cy={220} r={12} fill={INK} />
          <path d="M84 360 L216 360 L230 420 L70 420 Z" fill="url(#kw-dots)" />
        </g>
      );
    case "fist":
      return (
        <g>
          <polygon points={spiky(150, 200, 120, 120, { n: 12, depth: 0.3, seed: 8 })} fill={accent} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <rect x={96} y={140} width={108} height={96} rx={20} fill="#fff" stroke={INK} strokeWidth={6} />
          <path d="M96 170 H204 M96 200 H204 M130 140 V170 M165 140 V170" stroke={INK} strokeWidth={5} />
          <path d="M110 236 L110 300 L190 300 L190 236" fill="#fff" stroke={INK} strokeWidth={6} />
        </g>
      );
    case "cat":
      return (
        <g>
          <path d="M84 150 L100 80 L140 128 L160 128 L200 80 L216 150 C236 220 206 270 150 270 C94 270 64 220 84 150 Z" fill="#fff" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <path d="M112 188 q12 -10 24 0 M164 188 q12 -10 24 0" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
          <path d="M142 214 l8 8 l8 -8" fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <path d="M70 206 L120 214 M70 230 L120 224 M230 206 L180 214 M230 230 L180 224" stroke={INK} strokeWidth={3} />
          <rect x={120} y={270} width={60} height={30} fill={INK} />
          <path d="M140 272 L160 272 L164 330 L150 342 L136 330 Z" fill={accent} />
        </g>
      );
    case "bread":
      return (
        <g>
          <path d="M40 300 Q150 250 260 300" fill="none" stroke={INK} strokeWidth={4} strokeDasharray="14 10" />
          <path d="M60 240 C60 150 240 150 240 240 C240 270 60 270 60 240 Z" fill={accent} stroke={INK} strokeWidth={6} />
          <path d="M100 190 q20 30 0 60 M150 180 q20 36 0 72 M200 190 q20 30 0 60" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <circle cx={230} cy={90} r={34} fill="#fff" stroke={INK} strokeWidth={5} />
        </g>
      );
  }
}

export default function WorkCover({ work }: { work: Work }) {
  const title = [...work.title];
  const size = Math.min(40, 330 / title.length);
  return (
    <svg viewBox="0 0 300 420" className="block size-full" aria-hidden>
      <defs>
        <pattern id="kw-dots" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <circle cx={3.5} cy={3.5} r={1.3} fill={INK} />
        </pattern>
      </defs>
      <rect width={300} height={420} fill="#fff" />
      <path data-burst d={focusLines(150, 210, { n: 90, inner: [150, 190], outer: 420, seed: work.id.length * 13, width: 0.014 })} fill={INK} opacity={0.9} />
      <rect width={300} height={420} fill="url(#kw-dots)" opacity={0.18} />
      <MotifArt m={work.motif} accent={work.accent} />
      <rect x={250} y={0} width={50} height={420} fill={INK} />
      {title.map((c, i) => (
        <text
          key={i}
          x={275}
          y={24 + size * 0.55 + i * size * 1.02}
          fontSize={size}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#fff"
          transform={"ー".includes(c) ? `rotate(90 275 ${24 + size * 0.55 + i * size * 1.02})` : undefined}
          style={{ fontFamily: "var(--f-dela)" }}
        >
          {c}
        </text>
      ))}
      <text x={14} y={404} fontSize={14} fill={INK} fontWeight={700}>
        {work.author}
      </text>
    </svg>
  );
}
