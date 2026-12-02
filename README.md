# Dynamic Web Showcase

3D・スクロール演出・UIアニメーションを組み合わせた「動く」Webサイトのデモ集です。架空のブランド10サイトと、それらを一覧できるホームで構成されています。

> 掲載しているブランド・製品・数値はすべて架空のデモ用です。

## 技術スタック

| 役割 | ライブラリ |
|---|---|
| フレームワーク | Next.js 16（App Router）、React 19、TypeScript 5 |
| 3D | three.js、@react-three/fiber、@react-three/drei、@react-three/postprocessing |
| スクロール演出 | GSAP（ScrollTrigger、SplitText）、@gsap/react、Lenis |
| UIアニメーション | Motion（`motion/react`） |

## ローカルで起動する

### 必要なもの

- Node.js 20.9 以上（Next.js 16 の要件。動作確認は Node.js 22 で行いました）
- npm
- WebGL が使えるブラウザ（Chrome 推奨）

### 手順

```bash
# 1. 依存パッケージをインストール
npm install

# 2. 開発サーバーを起動
npm run dev
```

ターミナルに表示される URL（通常は http://localhost:3000 ）をブラウザで開くとホームが表示されます。3000番ポートが使用中の場合は、Next.js が自動で 3001、3002… の空いているポートを使います。ポートを指定したい場合は次のようにします。

```bash
npm run dev -- -p 4000
```

### 本番ビルドで確認する

```bash
npm run build   # 本番ビルド（型チェック込み）
npm run start   # ビルド結果を http://localhost:3000 で配信
```

### その他のコマンド

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバー（Turbopack） |
| `npm run build` | 本番ビルド |
| `npm run start` | 本番ビルドの配信 |
| `npm run typecheck` | 型チェックのみ（`tsc --noEmit`） |

## 収録サイト

ホーム（`/`）のカードから各サイトへ移動できます。各サイトの左上の「← SHOWCASE」でホームに戻り、画面下のリンクで前後のサイトに移動できます。

| # | パス | サイト | 主な演出 |
|---|---|---|---|
| 1 | `/sites/nebula` | NEBULA VOYAGE（宇宙旅行） | 4万粒子の銀河をスクロールで進むカメラ、Bloom、ピン留めの横スクロール |
| 2 | `/sites/aura` | AURA SKIN（スキンケア） | セクションごとに位置と色が変わる液体状のオブジェ、単語単位で浮かぶコピー |
| 3 | `/sites/volt` | VOLT MOTORS（EVメーカー） | スクロール速度で加速する光のトンネル、カラーコンフィギュレーター |
| 4 | `/sites/monolith` | MONOLITH（建築設計事務所） | 波打つインスタンシングの都市、clip-path で広がるパネル、カーソル追従プレビュー |
| 5 | `/sites/pulse` | PULSE FEST（音楽フェス） | シェーダーの地形とグリッチ、速度で傾くマーキー、カウントダウン |
| 6 | `/sites/noir` | MAISON NOIR（ファッション） | 文字分割の見出し、クロームのオブジェ、ブレンドモードのカスタムカーソル |
| 7 | `/sites/synapse` | SYNAPSE AI（AIスタートアップ） | 球 → 結び目 → 波 と変形する点群、タイピングするターミナル |
| 8 | `/sites/kohi` | KŌHĪ ROASTERS（コーヒーロースター） | ティルトシフトの中を舞うコーヒー豆、スクロールで描かれる SVG |
| 9 | `/sites/prism` | PRISM FINANCE（フィンテック） | 光を屈折させるガラスのプリズム、ホログラムのチルトカード、チャート描画 |
| 10 | `/sites/neon` | NEON RIDER（ゲームスタジオ） | シンセウェイブのグリッドと夕日、スキャンライン、スクロールで増えるスコア |

## ディレクトリ構成

```
app/
  layout.tsx              フォント読み込み、グローバル CSS
  page.tsx                ホーム
  sites/<slug>/page.tsx   各サイトのルート（metadata を設定し Site を描画）
components/
  home/                   ホームの画面と 3D シーン
  SmoothScroll.tsx        Lenis と ScrollTrigger の連携
  FixedCanvas.tsx         画面全体に固定する R3F の Canvas
  SiteChrome.tsx          各サイト共通のナビ（ホームへ戻る・前後のサイト）
  Magnetic.tsx            カーソルに吸い寄せられるボタン
sites/<slug>/
  Site.tsx                ページの HTML と GSAP のスクロール演出
  Scene.tsx               3D シーン（next/dynamic の ssr: false で読み込み）
  site.module.css         サイト固有のスタイル
lib/
  sites.ts                サイト一覧のメタ情報（ホームのカードとナビが参照）
  scroll.ts               スクロール進捗・速度の共有オブジェクト
  anim.ts                 共通のスクロール演出（文字分割、カウントアップ、横スクロールなど）
```

### 仕組み

- `SmoothScroll` が Lenis のスクロールごとに `lib/scroll.ts` の `scrollState`（進捗と速度）を更新し、`ScrollTrigger.update()` を呼びます。
- 3D 側は `useFrame` の中で `scrollState` を読むので、スクロールに連動しても React の再レンダリングは起きません。
- 3D シーンはブラウザ専用なので、`next/dynamic` の `ssr: false` でクライアントだけで読み込みます。

## サイトを追加する

1. `lib/sites.ts` の `sites` にメタ情報を追加する（ホームのカードと前後ナビに反映されます）
2. `sites/<slug>/` に `Site.tsx`・`Scene.tsx`・`site.module.css` を作る
3. `app/sites/<slug>/page.tsx` を作り、`@/sites/<slug>/Site` を描画する

## 注意点

- drei の `<Environment preset="...">` は使っていません。外部 HDR の読み込みで WebGL コンテキストが落ちることがあったため、`<Lightformer>` で環境光を作っています。
- SplitText で分割する見出しには `background-clip: text` のグラデーションが効きません（分割後の要素に引き継がれないため）。単色にしています。
- 動作確認はデスクトップ幅（約1450px）の Chrome で行っています。スマートフォン幅は実機で確認していません。
- 3D とポストエフェクトを多用しているため、GPU の弱い端末では重くなることがあります。
