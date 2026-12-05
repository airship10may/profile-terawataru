# Atelier | てらわたる

Phase 07e.2: 本番原稿・絵画を統合。公開前の検証段階。

Node.jsは `.nvmrc`、依存は `package-lock.json` で固定。

```sh
npm ci
npx playwright install chromium
npm run qa
npm run build
npm run test:public
npm run dev
```

`npm run build:fixture` は検証専用。`npm run build` は承認済み本番原稿と画像を検査してビルドする。Pagesのデプロイworkflowは存在しない。公開しないこと。

設計正本: [DESIGN](docs/DESIGN.md) / [ARCHITECTURE](docs/ARCHITECTURE.md) / [IMPLEMENTATION](docs/IMPLEMENTATION.md) / [QA](docs/QA.md)。
進捗: [Phase 07e](docs/PROGRESS_07E.md)。原稿提出: [テンプレート](docs/ATELIER_CONTENT_TEMPLATE.md) / [受入手順](docs/CONTENT_INTAKE.md)。
