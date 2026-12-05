# Phase 07a — 開発基盤・基準モック
- Status: IN PROGRESS / dependency verification pending
- Branch: feature/atelier-implementation
- Date: 2026-12-05

## 実施
- 基準blob a5b21b4bff3f110016295de6e5852dea30a98a98 と手元の04c.6の一致を確認。
- 比較メニューを除去した状態でChromium 144.0.7559.96、DPR1、6画面サイズ×5状態の30枚を直接HTMLレンダー。横溢れ・画像破損・JSページエラーなし。入口は3秒時点で静止。HTTP配信の検証ではない。
- Vite/TypeScript/Vitest/Playwright、検証用起点、unit/E2E smoke、基準レンダー用テスト、CI骨格を配置。
- 本番ビルドを意図的に拒否。公開workflowは導入しない。
- 入口仕様を本人の指示に合わせ変更管理。実装は07c。

## 未完了・制約
- 現環境では npm registry DNS (EAI_AGAIN) および Chromium のlocalhost遷移 (ERR_BLOCKED_BY_ADMINISTRATOR) が制限される。
- lockfileは実際のnpm解決結果が必要。CIで候補を生成しartifactとして回収、依存バージョンを確認してコミットする。候補が未コミットならCIは失敗する。偽のlockfileは作らない。
- npm ci、Vite fixture build、Vitest、Playwrightの実HTTPスモーク、CIの正式合格は未確認。CIで確認するまで07aを完了扱いにしない。
- 07b以降のUI、コンテンツ検証、依存方向検査、視覚差分、axe、Lighthouse、公開ゲートの実装は未着手。
- 参考: https://vite.dev/guide/ , https://vitest.dev/guide/ , https://playwright.dev/docs/intro
