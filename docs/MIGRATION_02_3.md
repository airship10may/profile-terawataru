# SET02-3 — CLI・構成分離PoC
Status: POC SUBMITTED / results pending
Date: 2026-12-06 JST
- 02-2のAccess設定readback成功、本人認証・未認証実HTTP・Static Assetsの保護は未検証。実原稿の配信不可。
- 作業コンテナでNode22.16.0/npm10.9.2、cf未導入、npm view cf version EAI_AGAIN、staging curl DNS失敗を再実測。CLIはGitHub Actionsで実行する。
- cf 1.0.0-rc.7（公式npm）、Vite plugin 2.0.0-rc.3（公式npmで公開確認）、既存lockのVite 8.4.1。cf/Vite pluginはRC、PoCであり製品依存をまだ変更しない。Node22の最新minorをCI使用、実バージョンはログから確定。
- infra/pocに無害なHTML/静的テキスト/Worker API、明示mode guard（staging/prod、無指定やproduction/developmentを拒否）、両環境の別名（atelier-poc-*）、workersDev=false、previewUrls=false、API worker-first/静的asset-firstを用意。実Worker名/アカウントID/DB ID/認証情報なし。DB作成やbindingの実権限試験は未実施。
- branch限定push workflow .github/workflows/cloudflare-poc.yml。contents readのみ、secret/tokenを渡さず、cf build --mode、build outputのmode/target検査、vite previewのローカル疎通、404を検査。cf deployはhelpのみ、prebuiltの実配信は04で別途承認・検証。lockfileは初回CIで生成しartifactに保存する。製品への採用時は固定lockfile必須。既存CI/Pages workflowは変更しない。
- 02-2未完了事項: 本人の認証確認、匿名HTTP/preview/実Static Assets検査。CIサービス認証・個別Worker scoped token/DB binding分離は実証されていない。恒久credentialを開発repoに置かず、信頼済み実行経路を使う制約維持。次の本番ドメイン設定は本人判断、購入なし。
- 公式: https://developers.cloudflare.com/cf/projects/ ; https://developers.cloudflare.com/cf/projects/cloudflare-config/ ; https://developers.cloudflare.com/workers/vite-plugin/v2-beta/ ; https://www.npmjs.com/package/cf ; https://www.npmjs.com/package/@cloudflare/vite-plugin?activeTab=versions
