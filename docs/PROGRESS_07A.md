# Phase 07a — 開発基盤・基準モック
- Status: COMPLETE / fixture QA passed
- Branch: feature/atelier-implementation
- Date: 2026-12-05

## 実施
- 基準blob a5b21b4bff3f110016295de6e5852dea30a98a98 と手元の04c.6の一致を確認。
- 比較メニューを除去した状態でChromium 144.0.7559.96、DPR1、6画面サイズ×5状態の30枚を直接HTMLレンダー。横溢れ・画像破損・JSページエラーなし。入口は3秒時点で静止。HTTP配信の検証ではない。
- Vite/TypeScript/Vitest/Playwright、検証用起点、unit/E2E smoke、基準レンダー用テスト、CI骨格を配置。
- [初回CI](https://github.com/airship10may/profile-terawataru/actions/runs/47500237141) にて npm install --package-lock-only、npm ci、型検査、Vitest 8/8、Vite fixture build、通常HTTP E2E 1/1、基準レンダー6/6（30状態）成功。未登録lockfileのガードのみ意図どおり失敗。
- 初回CI artifact 15923819923の実lockfileを回収し、JSON・依存契約・元ファイルのGit blob SHAを照合して登録。Node 22.23.5、Vite 8.4.1、TypeScript 5.9.3、Vitest 5.1.2、Playwright 1.65.2（依存はlockfile固定）。一時的な依存解決ステップを廃止。ブラウザはPlaywright管理のChromium 159.0.8154.6。
- 本番ビルドを意図的に拒否。公開workflowなし。CIに本番ビルド拒否検査を追加。
- 入口の即時スキップ、消失完了による遷移、非反復をDESIGN/UX/QA/IMPLEMENTATIONへ反映。実装は07c。

## 制約・後続
- 手元のnpm registry DNSとブラウザlocalhost遷移は制限。通常HTTP検証はGitHub Actions側で実施。
- lockfile固定後の [CI run 2](https://github.com/airship10may/profile-terawataru/actions/runs/47500557061) は全ステップ成功。検証済みcommit: ea8b47ce8b44e5227909c81327bcbde33c607ff0。初回runの意図的失敗は履歴に保持。
- 07aは基盤用fixture。製品UI、実原稿・絵画、コンテンツ検証、依存方向検査、製品視覚差分、axe、Lighthouse、WebKit/Firefox、独立レビュー、公開ゲートの最終実装は後続工程。未承認コンテンツは登録しない。
- 参考: https://vite.dev/guide/ , https://vitest.dev/guide/ , https://playwright.dev/docs/intro
