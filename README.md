# Atelier | てらわたる

Phase 07a: 開発基盤。まだ本番サイトではありません。

Node.jsは `.nvmrc`、依存は `package-lock.json` で固定。

```sh
npm ci
npx playwright install chromium
npm run qa
npm run dev
```

`npm run build:fixture` は検証専用。`npm run build` は承認済み本番原稿・実装がないため意図的に失敗する。Pagesのデプロイworkflowは存在しない。公開しないこと。

設計正本: [DESIGN](docs/DESIGN.md) / [ARCHITECTURE](docs/ARCHITECTURE.md) / [IMPLEMENTATION](docs/IMPLEMENTATION.md) / [QA](docs/QA.md)。
進捗: [Phase 07a](docs/PROGRESS_07A.md)。
