import { focusLines, poly, speedLines, spiky } from "./art";
import { PAGE, PANELS } from "./data";
import { Bubble, Hero, Person, Sfx, Tones } from "./Parts";

const INK = "#111";
const RED = "#e8322b";
const STRAPS = [110, 215, 320, 425, 530, 635, 740];

// 1ページのマンガ。各コマの中身は data-r="コマ番号" の g にまとめ、読むときに Site 側で出していく
export function MangaPage() {
  return (
    <>
      <svg viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} className="absolute inset-0 size-full" aria-hidden>
        <Tones />
        <defs>
          {PANELS.map((p, i) => (
            <clipPath key={i} id={`kk-clip-${i}`}>
              <polygon points={poly(p.pts)} />
            </clipPath>
          ))}
        </defs>

        {/* 1: 満員電車 */}
        <g clipPath="url(#kk-clip-0)">
          <g data-r={0}>
            <rect x={40} y={40} width={920} height={340} fill="#fff" />
            <rect x={40} y={104} width={920} height={128} fill="url(#kk-dots-l)" />
            <path d={speedLines(40, 960, 112, 224, { n: 46, seed: 11, thick: 4 })} fill={INK} opacity={0.55} />
            <rect x={40} y={40} width={920} height={34} fill={INK} />
            <line x1={40} x2={960} y1={84} y2={84} stroke={INK} strokeWidth={6} />
            {STRAPS.map((x) => (
              <g key={x} data-sway>
                <line x1={x} x2={x} y1={84} y2={130} stroke={INK} strokeWidth={6} />
                <circle cx={x} cy={148} r={17} fill="none" stroke={INK} strokeWidth={6} />
              </g>
            ))}
            {[90, 230, 380, 700, 840].map((x, i) => (
              <Person key={x} x={x} y={262 + (i % 2) * 14} s={34} fill="url(#kk-dots-d)" />
            ))}
            {[160, 300, 780, 920].map((x, i) => (
              <Person key={x} x={x} y={300 + (i % 2) * 10} s={44} bag={i === 2} />
            ))}
            <Hero x={545} y={268} s={50} mood="tired" />
            <Sfx x={120} y={150} text="ガタン" size={46} rot={-10} seed={21} />
            <Sfx x={430} y={176} text="ゴトン" size={38} rot={8} seed={22} />
          </g>
        </g>

        {/* 2: 通知が鳴る */}
        <g clipPath="url(#kk-clip-1)">
          <g data-r={1}>
            <rect x={480} y={396} width={480} height={424} fill="#fff" />
            <path data-lines d={focusLines(745, 612, { n: 150, inner: [150, 215], outer: 700, seed: 31 })} fill={INK} />
            <g transform="translate(745 612) rotate(-14)">
              <ellipse cx={20} cy={120} rx={120} ry={84} fill="#fff" stroke={INK} strokeWidth={4} />
              <rect x={-76} y={-136} width={152} height={272} rx={22} fill={INK} />
              <rect x={-66} y={-124} width={132} height={246} rx={12} fill="#fff" />
              <rect x={-58} y={-104} width={116} height={54} rx={9} fill={INK} />
              <circle cx={-40} cy={-77} r={11} fill={RED} />
              <rect x={-22} y={-88} width={66} height={7} rx={3.5} fill="#fff" />
              <rect x={-22} y={-73} width={48} height={6} rx={3} fill="#fff" opacity={0.6} />
              {[-40, -8, 24].map((y) => (
                <rect key={y} x={-54} y={y} width={108} height={20} rx={4} fill="url(#kk-dots-l)" />
              ))}
              {[-22, 16, 54].map((y, i) => (
                <rect key={y} x={-104} y={y} width={46} height={32} rx={16} fill="#fff" stroke={INK} strokeWidth={4} transform={`rotate(${-6 + i * 4} -81 ${y + 16})`} />
              ))}
              <rect x={52} y={24} width={74} height={34} rx={17} fill="#fff" stroke={INK} strokeWidth={4} transform="rotate(-40 89 41)" />
              {/* 画面から出る光 */}
              {[-60, -30, 0, 30, 60].map((a) => (
                <line key={a} x1={0} y1={-150} x2={0} y2={-184} stroke={INK} strokeWidth={4} strokeLinecap="round" transform={`rotate(${a} 0 0)`} />
              ))}
            </g>
            <Sfx x={590} y={470} text="ピコン！" size={58} rot={-12} gap={0.86} seed={32} horizontal />
          </g>
        </g>

        {/* 3: 目のアップ */}
        <g clipPath="url(#kk-clip-2)">
          <g data-r={2}>
            <rect x={40} y={396} width={490} height={424} fill="#fff" />
            <rect x={40} y={396} width={490} height={424} fill="url(#kk-vlines)" opacity={0.35} />
            <path data-ink d="M110 490 Q270 430 440 488" fill="none" stroke={INK} strokeWidth={16} strokeLinecap="round" />
            <path d="M104 618 Q270 466 448 592 Q290 706 104 618 Z" fill="#fff" />
            <g clipPath="url(#kk-eye)">
              <circle cx={278} cy={604} r={92} fill="url(#kk-iris)" />
              <circle cx={278} cy={604} r={64} fill="none" stroke="#fff" strokeOpacity={0.25} strokeWidth={3} />
              <circle cx={278} cy={604} r={30} fill={INK} />
              <circle cx={312} cy={566} r={21} fill="#fff" />
              <circle cx={250} cy={640} r={8} fill="#fff" />
            </g>
            <defs>
              <clipPath id="kk-eye">
                <path d="M104 618 Q270 466 448 592 Q290 706 104 618 Z" />
              </clipPath>
            </defs>
            <path data-ink d="M96 622 Q270 452 456 586" fill="none" stroke={INK} strokeWidth={17} strokeLinecap="round" />
            <path data-ink d="M456 586 L486 566 M440 574 L466 548 M420 562 L440 534" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
            <path data-ink d="M150 646 Q284 694 414 614" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          </g>
        </g>

        {/* 4: スマホの画面 */}
        <g clipPath="url(#kk-clip-3)">
          <g data-r={3}>
            <rect x={520} y={836} width={440} height={538} fill="url(#kk-dots-l)" />
            <rect x={560} y={876} width={360} height={480} rx={40} fill={INK} />
            <rect x={576} y={892} width={328} height={448} rx={26} fill="#fff" />
            <text x={596} y={920} fontSize={14} fill={INK} fontFamily="var(--f-mono)">
              8:13
            </text>
            <text x={596} y={960} fontSize={30} fill={RED} style={{ fontFamily: "var(--f-dela)" }}>
              コマコマ
            </text>
            <circle cx={880} cy={950} r={9} fill="none" stroke={INK} strokeWidth={3} />
            <rect x={596} y={976} width={80} height={28} rx={14} fill={RED} />
            <text x={636} y={995} fontSize={15} fill="#fff" textAnchor="middle" fontWeight={700}>
              新連載
            </text>
            <rect x={596} y={1016} width={132} height={188} rx={6} fill={INK} />
            <path d="M622 1064 l14 -30 l6 32 M702 1064 l-14 -30 l-6 32" fill="none" stroke="#fff" strokeWidth={5} strokeLinejoin="round" />
            <circle cx={662} cy={1100} r={30} fill="#fff" />
            <path d="M646 1098 l10 4 M678 1098 l-10 4" stroke={INK} strokeWidth={4} strokeLinecap="round" />
            <path d="M650 1140 L674 1140 L680 1196 L644 1196 Z" fill={RED} />
            {[..."定時の魔王"].map((c, i) => (
              <text key={i} x={712} y={1036 + i * 17} fontSize={15} fill="#fff" textAnchor="middle" fontWeight={900}>
                {c}
              </text>
            ))}
            <text x={744} y={1044} fontSize={24} fill={INK} fontWeight={900}>
              定時の魔王
            </text>
            <text x={744} y={1070} fontSize={14} fill={INK} opacity={0.6}>
              夜見ハル
            </text>
            <text x={744} y={1104} fontSize={14} fill={INK}>
              第1話
            </text>
            <text x={744} y={1124} fontSize={14} fill={INK}>
              定時退社は、魔王の特権
            </text>
            {["お仕事", "ファンタジー"].map((t, i) => (
              <g key={t}>
                <rect x={744 + i * 64} y={1150} width={i ? 92 : 56} height={24} rx={12} fill="none" stroke={INK} strokeWidth={2} />
                <text x={744 + i * 64 + (i ? 46 : 28)} y={1167} fontSize={12} textAnchor="middle" fill={INK}>
                  {t}
                </text>
              </g>
            ))}
            <rect x={596} y={1222} width={288} height={56} rx={28} fill={RED} />
            <text x={740} y={1257} fontSize={20} fill="#fff" textAnchor="middle" fontWeight={900}>
              第1話を無料で読む
            </text>
            {[596, 694, 792].map((x) => (
              <rect key={x} x={x} y={1296} width={90} height={60} rx={6} fill="url(#kk-dots)" />
            ))}
            <g data-pop>
              <circle cx={836} cy={1250} r={30} fill="none" stroke={INK} strokeWidth={3} />
              <circle cx={836} cy={1250} r={46} fill="none" stroke={INK} strokeWidth={2} opacity={0.5} />
            </g>
            <path d="M960 1410 L852 1284 C834 1262 860 1238 882 1256 L990 1370 Z" fill="#fff" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
            <path d="M858 1272 q8 -14 22 -8" fill="none" stroke={INK} strokeWidth={3} />
            <Sfx x={912} y={1150} text="ポチッ" size={42} rot={10} seed={41} />
          </g>
        </g>

        {/* 5: 衝撃（ベタフラッシュ） */}
        <g clipPath="url(#kk-clip-4)">
          <g data-r={4}>
            <rect x={40} y={836} width={464} height={324} fill={INK} />
            <path data-lines d={focusLines(272, 1000, { n: 170, inner: [140, 200], outer: 600, seed: 51, width: 0.008 })} fill="#fff" />
            <Hero x={272} y={1012} s={100} mood="shock" />
            <Sfx x={462} y={880} text="ドドド" size={46} rot={6} seed={52} />
            <Sfx x={82} y={1030} text="ドド" size={40} rot={-8} seed={53} />
          </g>
        </g>

        {/* 6: 降りる駅 */}
        <g clipPath="url(#kk-clip-5)">
          <g data-r={5}>
            <rect x={40} y={1136} width={464} height={238} fill="#fff" />
            <rect x={40} y={1136} width={464} height={238} fill="url(#kk-dots-l)" opacity={0.6} />
            <rect x={40} y={1330} width={464} height={44} fill={INK} />
            <line x1={40} x2={504} y1={1340} y2={1340} stroke="#fff" strokeWidth={3} strokeDasharray="10 8" />
            <line x1={150} x2={150} y1={1318} y2={1330} stroke={INK} strokeWidth={8} />
            <line x1={360} x2={360} y1={1318} y2={1330} stroke={INK} strokeWidth={8} />
            <rect x={110} y={1206} width={290} height={112} fill="#fff" stroke={INK} strokeWidth={5} />
            <text x={255} y={1230} fontSize={14} textAnchor="middle" fill={INK}>
              ていじまち
            </text>
            <text x={255} y={1274} fontSize={42} textAnchor="middle" fill={INK} style={{ fontFamily: "var(--f-dela)" }}>
              定時町
            </text>
            <rect x={110} y={1290} width={290} height={28} fill={INK} />
            <text x={122} y={1309} fontSize={13} fill="#fff">
              ← ねぶそく
            </text>
            <text x={388} y={1309} fontSize={13} fill="#fff" textAnchor="end">
              かいしゃ →
            </text>
            <Sfx x={70} y={1196} text="プシュー" size={30} rot={-4} seed={61} />
          </g>
        </g>

        {/* コマの枠線 */}
        {PANELS.map((p, i) => (
          <polygon key={i} points={poly(p.pts)} fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="miter" />
        ))}
        <text x={960} y={1402} fontSize={14} textAnchor="end" fill={INK} opacity={0.5} fontFamily="var(--f-mono)">
          — 1 —
        </text>
      </svg>

      <Bubble panel={0} kind="narr" x={872} y={82} w={76} h={196} size={22}>
        朝8時12分。
        <br />
        満員電車。
      </Bubble>
      <Bubble panel={0} kind="think" x={622} y={104} w={104} h={150} size={20} to={[-26, 150]}>
        …今日も
        <br />
        長いな
      </Bubble>
      <Bubble panel={2} kind="round" x={70} y={690} w={124} h={112} size={26} to={[120, -40]}>
        …ん？
      </Bubble>
      <Bubble panel={3} kind="narr" x={530} y={846} w={44} h={170} size={18}>
        新連載、第1話。
      </Bubble>
      <Bubble panel={4} kind="shout" x={58} y={852} w={150} h={172} size={25} seed={9}>
        おもしろ
        <br />
        すぎる…！！
      </Bubble>
      <Bubble panel={5} kind="narr" x={414} y={1152} w={80} h={170} size={19}>
        気づけば、
        <br />
        降りる駅。
      </Bubble>
    </>
  );
}

// 表紙。右の辺を軸に、右へ開く（日本のマンガは右綴じ）
export function Cover() {
  return (
    <svg viewBox={`0 0 ${PAGE.w} ${PAGE.h}`} className="absolute inset-0 size-full" aria-hidden>
      <Tones id="kc" />
      <rect width={PAGE.w} height={PAGE.h} fill="#fff" />
      <path d={focusLines(470, 820, { n: 220, inner: [300, 380], outer: 1400, seed: 71, width: 0.01 })} fill={INK} />
      <circle cx={470} cy={820} r={300} fill="url(#kc-dots-l)" opacity={0.6} />
      <Hero x={470} y={850} s={210} mood="sparkle" tie={RED} />
      <polygon points={spiky(230, 270, 175, 150, { n: 14, depth: 0.24, seed: 72 })} fill={RED} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
      <text x={230} y={236} fontSize={40} textAnchor="middle" fill="#fff" style={{ fontFamily: "var(--f-dela)" }}>
        新連載
      </text>
      <text x={230} y={300} fontSize={62} textAnchor="middle" fill="#fff" style={{ fontFamily: "var(--f-dela)" }}>
        12本
      </text>
      <text x={230} y={342} fontSize={26} textAnchor="middle" fill="#fff" style={{ fontFamily: "var(--f-dela)" }}>
        同時スタート！！
      </text>
      {[..."コマコマ"].map((c, i) => (
        <text
          key={i}
          x={850}
          y={200 + i * 172}
          fontSize={176}
          textAnchor="middle"
          dominantBaseline="central"
          fill={i % 2 ? RED : INK}
          stroke="#fff"
          strokeWidth={18}
          paintOrder="stroke"
          strokeLinejoin="round"
          style={{ fontFamily: "var(--f-dela)" }}
          transform={`rotate(${i % 2 ? 6 : -5} 850 ${200 + i * 172})`}
        >
          {c}
        </text>
      ))}
      <text x={40} y={70} fontSize={20} fill={INK} fontFamily="var(--f-grotesk)" fontWeight={700} letterSpacing={4}>
        MANGA APP KOMAKOMA
      </text>
      <text x={40} y={98} fontSize={16} fill={INK} opacity={0.6}>
        2026年 秋の新連載号
      </text>
      <rect x={0} y={1236} width={PAGE.w} height={178} fill={INK} />
      <text x={500} y={1318} fontSize={60} textAnchor="middle" fill="#fff" style={{ fontFamily: "var(--f-dela)" }}>
        通勤の15分で、1話。
      </text>
      <text x={500} y={1368} fontSize={22} textAnchor="middle" fill="#fff" opacity={0.75}>
        毎朝7時更新 ・ 12,480作品 ・ 1話ずつ無料
      </text>
    </svg>
  );
}

// 表紙の裏（見返し）
export function CoverBack() {
  return (
    <div className="absolute inset-0 flex items-end justify-center bg-[#f1ece2] p-[60px]">
      <p className="text-center font-jp text-[18px] leading-[2] text-[#111]/50">
        この物語はフィクションです。
        <br />
        実在の電車・駅・会社とは関係ありません。
      </p>
    </div>
  );
}
