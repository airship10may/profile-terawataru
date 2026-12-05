# Atelier | てらわたる

Phase 08技術査読・改善完了: 修正後の統合CI・axe・文字拡大・Lighthouse検証済み。独立レビュー・公開承認待ち、未公開。

Node.jsは `.nvmrc`、依存は `package-lock.json` で固定。

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm run qa:release
npm run preview:public
```

`npm run dev` は検証用fixture。 `npm run build` は承認済み本番原稿・画像を検査してビルドする。公開は [リリース手順](docs/RELEASE_RUNBOOK.md) に従い、Phase 08/09の承認後のみ手動実行する。通常CIでは公開しない。

設計正本: [DESIGN](docs/DESIGN.md) / [ARCHITECTURE](docs/ARCHITECTURE.md) / [IMPLEMENTATION](docs/IMPLEMENTATION.md) / [QA](docs/QA.md)。
進捗: [Phase 07f](docs/PROGRESS_07F.md) / [カード修正](docs/CAPTION_REFINEMENT.md) / [Phase 08査読](docs/REVIEW.md) / [Phase 08引継ぎ](docs/REVIEW_HANDOFF_08.md)。原稿: [テンプレート](docs/ATELIER_CONTENT_TEMPLATE.md) / [受入手順](docs/CONTENT_INTAKE.md)。
