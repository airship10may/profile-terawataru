# SET03-1 — 静的配信移行: ビルド対象分離
Status: PASS
Date: 2026-12-06 JST
- SET02-5 anonymous real HTTP PASS (run47635654702 attempt2)。認証済み閲覧と実Static Assets保護は未検証、実資材配信禁止。
- Pagesの既存base/canonical/OGP/fixture QAを維持するため、cloudflare-static modeだけroot baseとhttps://atelier.10may.net/を採用。既存production/fixture/development維持、未知mode拒否。metadataを対象siteUrlで切替。公開原稿・画像・UIコード変更なし。既存Pages workflow未変更。
- 専用CIでnpm ci、unit、原稿承認、Vite cloudflare-static build（dist-cloudflare）、既存inspectDistによる全画像・ファイル種別・fixture除外検証、root JS/CSS/canonical/OGP検査、候補artifact保存。内容17filesを基準とする。実行結果未確定。
- 03-2: 既存public/compat/visual QAをCloudflare root配下にも適用、baseline manifestと画像/原稿・差分検査。03-3: 無害Static Assets probeをAccessで保護して実環境試験、本人認証・匿名拒否確認。03-4: 既存と同等静的候補を保護済みStagingへ配信・QA。04で本番prebuilt/credential分離を確定。公開は08のみ。
- main/Pages/Cloudflare設定変更なし。今回cf CLIでの実配信は行わず、独立した静的候補を生成する。出力artifactに秘密を含めない。CI完了まで03-1 PASSとはしない。

## 実測
run47636264062 success、job146040032980、96/96 unit、root build/manifest PASS、artifact15981942232 (1883570 bytes, sha256:1b8db7661ac33be3ecfad104f0b80ba73d7df0cddba668eda3bbc1a9d7746218)。既存CI run47636263981 success、job146040032757、96 unit/37 E2E/27 visual/112 actual/9 compat/17files 1919207bytes。ログを取得。実環境配信は未実施。03-2へ。
