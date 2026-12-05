# Atelier | てらわたる

Phase 07a: 開発基盤の準備中。まだ本番サイトではありません。

## 開発
Node.js 22系（22.12以上）、npmを使用。最初のlockfile候補を生成・確認してコミットした後は `npm ci` で再現する。
```sh
npm ci
npx playwright install chromium
npm run qa
npm run dev
```
`npm run build:fixture` は検証専用。 `npm run build` は承認済み本番原稿・実装がないため意図的に失敗する。
Pagesのデプロイworkflowは存在しない。公開しないこと。

設計正本: [DESIGN](docs/DESIGN.md) / [ARCHITECTURE](docs/ARCHITECTURE.md) / [IMPLEMENTATION](docs/IMPLEMENTATION.md) / [QA](docs/QA.md)。
