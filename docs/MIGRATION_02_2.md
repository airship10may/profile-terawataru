# SET02-2 — Staging初期構築とAccess
Status: CONFIGURED / HTTP and authenticated access verification pending
Date: 2026-12-06 JST
Basis: 02-1、本人初期設定完了連携。対象はatelier-stagingのみ。Cloudflareの設定readbackと実HTTP受入を区別。
## 実測
- GET workers/subdomain success、workers.dev作成済み。GET access/organizations success、Zero Trust有効化確認。Access apps 0件、IdP type cloudflare 1件、workers 0件を構築前に確認。subscriptions GETは403/code10000 billing scope不足のまま。契約・課金状況は本人UI確認待ち。
- PUT workers/scripts/atelier-staging: 検証用ES moduleを作成成功。DB/secret/bindingなし、HTML・SVG・JSONの無害な固定応答のみ。404は固定。Cache-Control no-store、X-Robots-Tag noindex,nofollow、nosniff。実原稿・画像・ユーザーデータなし。作成直後にPOST subdomain enabled=false, previews_enabled=false成功。Worker script upload権限の実証（この接続についてのみ）。CLI実行ではない。
- GET workers/workersでWorkerのUUIDを取得し、POST access/appsで名前Atelier Staging、type=self_hosted、destinations=[{type:worker,worker_id:対象UUID}]、allow policyを1件作成成功。メールはCloudflare接続whoamiのメールに完全一致（本人アカウントの想定、実際にログインできるか本人確認）。全アカウント/全Workerに対する設定は行わない。24h session、App Launcher非表示を指定。
- GET access/appsおよびapp policiesにより、対象Worker UUID一致、overrideなし、allow 1件、メール完全一致、include 1件を確認。POST worker subdomain enabled=true, previews_enabled=false成功、GET readbackもenabled=true, previews_enabled=false。管理プレーン設定はPASS。メール/UUID/account ID/実ホスト名は公開repoに記載しない。
## 実HTTP検査
- 作業コンテナから対象ホストの /, /probe.svg, /api/health にcurl（匿名・redirect追従なし）を実行したが、いずれもDNS解決不能（curl 6）。Web閲覧経路も3件ともアクセス不能、HTTP status/Location未取得。この結果はAccess拒否成功を意味しない。
- 認証後のHTML/画像/JSON閲覧、未認証の全path拒否、未許可ユーザー拒否、preview実URLの拒否、Static Assets直配信の保護、CI Service Authは未確認。SVGはWorker生成の検証応答でありStatic Assetsの実証ではない。
- 本人はチャットに案内したstaging URLへアクセスし、Access認証後に「Atelier staging probe」の表示を確認。ログアウト状態/プライベートブラウズで認証要求が出ることも確認する。メール/OTP/secretはチャットに貼らない。03の実原稿配信前に匿名全path・preview・Static Assetsの負の検査が必須。02-3/04の信頼済みCIでHTTP検査を組み込む。CI service tokenは保護された保管先/権限境界が確定してから作成、未発行。
## 作業範囲
atelier-staging Worker 1件、Worker-level Access app 1件とallow policy 1件の作成、および対象Workerのsubdomain設定のみ。D1、prod Worker、独自ドメイン、課金設定、既存Pages、main変更なし。契約/課金の実確認は未済。02-2構成作成完了、E01/E02の実HTTP部分は未完了。02-3のローカル/CLI・権限試験準備は可能、実資材配置は保護の検証完了まで禁止。
## 根拠
https://developers.cloudflare.com/workers/configuration/cloudflare-access/
https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
https://developers.cloudflare.com/api/resources/zero_trust/subresources/access/subresources/applications/methods/create/
