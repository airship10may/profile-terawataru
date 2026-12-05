# Atelier — リリース・運用手順 (07f)
- 本書は準備済み手順であり、Phase 09の公開許可ではない。
- 正本: DESIGN.md v1.1 / ARCHITECTURE.md / IMPLEMENTATION.md / QA.md
- 公開先想定: https://airship10may.github.io/profile-terawataru/

## 開発・検査
Nodeは.nvmrc、依存はpackage-lock.jsonで固定。
```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm run qa:release
```
qa:release = 既存fixtureの型・素材・部品境界・単体/E2E/視覚/隔離本番試験 + 実原稿ビルド + 実HTTP全展示試験 + 3エンジン互換性 + dist厳格棚卸し。CIは同じコマンドを使用する。public-qa/dist-manifest.json にcommit、原稿SHA、全配信ファイルのSHA-256とサイズを記録。CI artifactのrelease-candidateは検査済みdistと棚卸しを含む。公開用artifactとは別。
検査用fixtureはnpm run dev。実原稿のローカル確認はnpm run build / npm run preview:public（/profile-terawataru/）。原稿変更はCONTENT_INTAKE.mdに従い、承認・ハッシュを更新する。秘密・未承認原稿は公開repoやCIに置かない。

## Phase 08への引継ぎ
feature branchのPRとCI成功commit SHAをレビュー対象に固定。独立レビュー、実機、WCAG/axe、Lighthouse（性能90目標、mobile/desktop各3回）、V2/V3、外部リンクの未確認分はQA.mdに従い別途判定。P0/P1や未承認の例外が残る間は公開しない。レビュー後にコード変更があれば再CI・再レビュー。実装者の自己レビューを独立レビューと扱わない。

## Phase 09：初回公開（今は実行しない）
1. 本人が公開許可。Phase 08の結果と未実施・例外を確認。PRをmainへ統合し、mainのCIが成功することを確認。マージでSHAが変わる場合は差分・tree一致を照合し、最終main SHAについて明示承認を得る。
2. Repository Settings → Pages → Build and deployment → Source を GitHub Actions に設定。Environment github-pages を作成/確認し、対象ブランチをmainに制限。利用可能なら承認保護を設定。設定状態は07fでは変更しない。
3. Settings → Secrets and variables → Actions → Variables (Repository variables) に ATELIER_APPROVED_SHA = 承認済みmainの40桁SHA、ATELIER_RELEASE_ENABLED = true を本人または権限者が設定。初期値は未設定/falseを前提とし、07fでは設定しない。接続権限の制約で現在値の読取りはできていないため、初回設定時に確認する。これらは秘密ではないが変更権限を管理する。
4. Actions → Atelier Pages (manual release) → Run workflow → main を選び、approved_shaに同じSHAを入力。自動公開トリガーなし。main、手動イベント、enabled、入力・承認SHA・実行SHA・現在mainの一致を必須とする。ビルドジョブで全QAを実行し、そのdistをPages artifactへ渡す。deployはbuild成功時のみ、github-pages環境で実行。deploy直前もmainのSHAを確認する。
5. 成功後URL、HTTPS、HTTP status、画像/OGP、初回と再訪、全展示、LINK、スマートフォン実機、SNS共有を確認しRELEASE.mdへ承認SHA・実行ID・日時・結果・未実施を記録。ATELIER_RELEASE_ENABLEDをfalseに戻し、不要な承認SHAも消去する。失敗時も無効化。

## 障害・復旧
公開前: CI失敗ならマージ・デプロイを行わず、修正して再検査。
公開後: ATELIER_RELEASE_ENABLED=falseにして追加公開を停止（既存サイトや既に進行中のrunは自動停止しないため、必要時はActionsでrunをキャンセルする）。前の合格済み資材へ戻すrevertをmainに適用し、CI/必要レビュー・新しいmain SHA承認を経て同じ手順で再公開。古いSHAの強制push・承認ゲートの迂回はしない。初回公開で戻す版がなければ本人判断でSettings→PagesからUnpublish。既存公開の停止は別途承認。
参考: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
