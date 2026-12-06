# SET02-3 — CLI・構成分離PoC
Status: POC attempts 1–2 partial PASS / preview FAIL (root cause identified) / attempt 3 submitted
Date: 2026-12-06 JST
- 02-2のAccess設定readback成功、本人認証・未認証実HTTP・Static Assetsの保護は未検証。実原稿の配信不可。
- 作業コンテナでNode22.16.0/npm10.9.2、cf未導入、npm view cf version EAI_AGAIN、staging curl DNS失敗を再実測。CLIはGitHub Actionsで実行する。
- cf 1.0.0-rc.7（公式npm）、Vite plugin 2.0.0-rc.3（公式npmで公開確認）、既存lockのVite 8.4.1。cf/Vite pluginはRC、PoCであり製品依存をまだ変更しない。Node22の最新minorをCI使用、実バージョンはログから確定。
- infra/pocに無害なHTML/静的テキスト/Worker API、明示mode guard（staging/prod、無指定やproduction/developmentを拒否）、両環境の別名（atelier-poc-*）、workersDev=false、previewUrls=false、API worker-first/静的asset-firstを用意。実Worker名/アカウントID/DB ID/認証情報なし。DB作成やbindingの実権限試験は未実施。
- branch限定push workflow .github/workflows/cloudflare-poc.yml。contents readのみ、secret/tokenを渡さず、cf build --mode、build outputのmode/target検査、vite previewのローカル疎通、404を検査。cf deployはhelpのみ、prebuiltの実配信は04で別途承認・検証。lockfileは初回CIで生成しartifactに保存する。製品への採用時は固定lockfile必須。既存CI/Pages workflowは変更しない。
- 02-2未完了事項: 本人の認証確認、匿名HTTP/preview/実Static Assets検査。CIサービス認証・個別Worker scoped token/DB binding分離は実証されていない。恒久credentialを開発repoに置かず、信頼済み実行経路を使う制約維持。次の本番ドメイン設定は本人判断、購入なし。
- 公式: https://developers.cloudflare.com/cf/projects/ ; https://developers.cloudflare.com/cf/projects/cloudflare-config/ ; https://developers.cloudflare.com/workers/vite-plugin/v2-beta/ ; https://www.npmjs.com/package/cf ; https://www.npmjs.com/package/@cloudflare/vite-plugin?activeTab=versions

## Attempt 1 (2026-12-06)
Run 47632305079 / job 146027407779 / SHA c92ab24c90d3d931e4b84fefba2bcd715a436178。Node22.23.5/npm10.9.9、cf1.0.0-rc.7、plugin2.0.0-rc.3、Vite8.4.1インストール成功。cf build/deploy help取得（--prebuilt、--provisionの既定true、--force既定false）、target guard PASS、staging build PASS、build output mode/target検証PASS（10 entries）。vite previewのrootがHTTP500、production未実施。artifact 15979584144（15,052 bytes、ZIP digest f7a018c4ce173f6f8141c6e7ec67b8bc58a521396cd121fc4a3eefc6215c3d73）。原因候補: previewで--mode未指定、厳格mode guardとの不整合。詳細previewログはartifact内、今回未読。修正: preview --mode明示、Node実測バージョン固定、失敗時のpreviewログとHTTP本文をCIへ出す。原因確定まではFAILのまま。再試験はdeploy権限なし。実環境分離試験/Access疎通/課金確認は未実施。

## Attempt 2 (2026-12-06)
Run 47632716793 / job 146028701750 / SHA 3f9e042309a845ba5a9399cab56b8c9fe8f77ef7。インストール、target guard、staging buildまで成功。preview --mode指定後もHTTP500。詳細ログで MiniflareCoreError ERR_RUNTIME_FAILURE、workerdがcompatibility date 2026-12-06を要求されたが対応上限は2026-11-26と明示。根因は互換性日付とローカルruntimeの不整合。前回のmode未指定は修正維持するが、単独では解決しなかった。artifact 15980104313 (15976 bytes, digest 8bee1a5bbeb500450ea9cdd3951be7cc447070bb76c6c899cd1b46d6c6a3cee4)。PoCのcompatibilityDateを2026-11-26へ固定。テスト条件・期待値の緩和なし。production mode・両環境の実HTTPルーティングの再試験が必要。Cloudflare実リソースの変更なし。現行CIの完了は別途確認。
