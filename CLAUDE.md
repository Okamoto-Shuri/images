# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

このリポジトリには現時点でアプリケーションコードはなく、短いプロンプトからアプリを作るための3エージェント構成（プランナー → ジェネレーター → エバリュエーター）だけがある。ビルド・テスト・起動コマンドは、ジェネレーターがスプリント1で技術スタックを選んだ後に `.harness/run.md` に書かれる。コードができたら、このファイルにもコマンドを追記すること。

## エージェント構成（`.claude/agents/`）

- **planner**: 1〜4行の要望を `.harness/spec.md`（機能一覧、受け入れ基準、1スプリント＝1機能の計画）に展開する。仕様書には「何を作るか」だけを書き、技術的な実装方法（DBスキーマ、API設計、ライブラリなど）は書かない。誤った技術指定が下流に伝播するのを防ぐため。
- **generator**: 指定されたスプリントの機能だけを実装する。技術判断は `.harness/decisions.md` に記録し、起動手順は `.harness/run.md` に最新の状態で保つ。自己評価は `.harness/sprints/sprint-N.md` に書く。
- **evaluator**: Playwright MCP（`.mcp.json` の `playwright` サーバー、ツール名 `mcp__playwright__*`）で実際にアプリを操作し、API とデータの状態も検証する。5基準（機能完成度7、仕様適合7、堅牢性6、UI/UX品質6、コード品質5）で採点し、1つでも閾値を下回れば不合格。結果は `.harness/evaluations/sprint-N.md` に書く。アプリのコードは修正しない。

## ワークフロー

エージェント間の受け渡しは `.harness/` 以下のファイルだけで行う。ループは自動では回らないので、メインのセッションが順に呼び出す。

1. planner で仕様書を作る
2. スプリントごとに generator → evaluator を呼ぶ
3. 不合格なら、評価レポートのパスを渡して generator を修正モードで呼び、再評価する。合格するまで繰り返してから次のスプリントに進む

## ダイナミックWebサイトのショーケース（Next.js）

リポジトリ直下に、架空ブランドのデモサイト集がある（Next.js 16 App Router + TypeScript）。

- `npm run dev` — 開発サーバー
- `npm run build` — 本番ビルド（型チェック込み）
- `npm run typecheck` — 型チェックのみ

構成:
- `app/page.tsx` → `components/home/` がホーム（全サイトへのカード一覧）
- `app/sites/<slug>/page.tsx` → `sites/<slug>/Site.tsx`（HTML と GSAP）+ `Scene.tsx`（R3F、`next/dynamic` の `ssr: false` で読み込む）
- サイト一覧のメタ情報は `lib/sites.ts`。サイトを足すときはここに追加する
- `components/SmoothScroll.tsx` が Lenis と ScrollTrigger をつなぎ、`lib/scroll.ts` の `scrollState` にスクロール進捗・速度を書く。3D 側は `useFrame` でこれを読む
- `lib/anim.ts` に共通のスクロール演出（文字分割、カウントアップ、横スクロールのピン留めなど）
- `components/Accordion.tsx` は FAQ などの開閉リスト。見た目は各サイトがクラスで渡す
- 文言は日本語が基本（対象は日本で働く人）。英語はブランド名や短いラベル程度にとどめる
- 3D の見た目を特定のセクションに合わせたいときは、`scrollState.progress` ではなく Site 側の ScrollTrigger から値を渡す（例: `sites/synapse/state.ts`）。セクションを足すと progress の位置がずれるため
- スタイルは Tailwind CSS v4 のユーティリティクラスだけで書く（CSS Modules は使わない）。フォント（`font-syne` など）と `@keyframes`（`animate-*`）は `app/globals.css` の `@theme` に定義する。GSAP のセレクタには `data-*` 属性を使う

注意:
- drei の `<Environment preset="...">` は使わない。外部 HDR の読み込みで WebGL コンテキストが落ちることがあったため、`<Lightformer>` で環境光を組む
- SplitText で分割する見出しに `background-clip: text` のグラデーションは効かない（分割後の要素に引き継がれない）。単色にする
- drei の `<Text>`（troika）を `<RenderTexture>` の中で使うと WebGL コンテキストが落ちた（`sites/ban`）。3D に文字を刷るときは 2D Canvas で描いて `CanvasTexture` にする（日本語も出せる）
- drei の `<Html>` は `portal` に固定の DOM 要素を渡す（`sites/orbital`）。渡さないと、差し込み先が変わったときに React のルートの破棄がぶつかってエラーになる
- `lib/scroll.ts` の `lenisRef.current` で Lenis を操作できる（`scrollTo` など）。ページ内リンク（`href="#..."`）は Lenis の `anchors` でなめらかに動く
- 物理演算は `@react-three/rapier`（`sites/tsumiki`）。GSAP の Flip / Observer / MotionPath / DrawSVG / ScrambleText も使える（gsap 3.13 以降は無料）
- `<shaderMaterial uniforms={u}>` の `u` は R3F が複製して持つ。毎フレーム変える値は `useMemo` した `u` ではなく、ref 経由の `mat.current.uniforms.xxx.value` に書き込む（`u` を書き換えても GPU に届かない）
- シェーダーで `pow()` に負の値を渡すと NaN になり、Bloom で画面全体が一瞬黒くなる。補間された uv などは `clamp` してから渡す
- `data-intro` 属性は `app/globals.css` で `visibility: hidden` になる（SplitText の見出し用）。ほかの目的の data 属性に同じ名前を使わない
- scrub するタイムラインの進み具合で 3D や UI を動かすときは、ScrollTrigger の `onUpdate` ではなくタイムライン自身の `onUpdate` で読む（`sites/morino`）。ScrollTrigger の `onUpdate` はスクロールした瞬間にしか呼ばれず、scrub の遅れのぶん古い値のまま止まる
- 同じ SVG を1ページに何枚も描くとき（`sites/shiomi` の紙面）は、`<pattern>` などの id を `useId` で分ける。同じ id が複数あると最初の要素が参照され、それが非表示の要素の中にあると模様が消える
- 3D を特定の節だけ別の見せ方にする（星図・模型・分光など）ときは、`sticky` の節を置き、ScrollTrigger の progress から 0〜1 の値（例: `nebulaState.chart`）を作って Scene で視点や動きを補間する（`sites/nebula`・`monolith`・`prism`）
- 音は WebAudio でその場で合成する（`sites/volt`・`pulse`・`kohi`）。`AudioContext` はクリックなどのユーザー操作の中で作り、アンマウント時に `close()` する
- SVG の座標を三角関数で計算してサーバーでも描くときは、小数第2位くらいで丸める（`sites/atlas/DayClock.tsx`）。サーバーとブラウザで末尾の桁が食い違い、ハイドレーションの警告が出る
- 3D を含むページを headless ブラウザで確かめるときは `--use-angle=metal` を付ける。SwiftShader だと数 fps になり、GSAP の lagSmoothing でアニメーションが止まって見える

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
