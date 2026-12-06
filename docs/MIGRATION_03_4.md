# SET03-4 — Staging静的配信
Status: COMPLETE (owner acceptance / anonymous protection / static parity PASS)
Date: 2026-12-06 JST
- SET03-3 PASS (run47637974090, 5 primary 302 + 4 preview 404; 本人認証後閲覧確認受領)。現行staging probe version eace60bd-82ce-49ec-8fb6-93a395ffbb33 100%、prod未公開。
- Artifact run47636919978 id15982267847 downloaded, ZIP 1883571bytes sha256:6877786e935b8c78504950e5a115eba85267a93db3f2a80637799714283fcfd6 一致。実ZIP全18 entries（dist17＋manifest1）、manifest sha256:051af10bf1e8d69000f6b07ca8fa182b5fc5d38d2d4016e76ff9b04147b4b9ac。SHA f3f97a5638e56b7a0feb738892ef09723db2e85f、content digest 30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2。17files 1918902bytes、全ファイルsize/SHAを実測一致。
- MCPのartifact取得は成功、Cloudflare executeからそのファイルを直接取得する経路はHTTP403。制限回避しない。MCPにtoken出力させず、別の信頼済み実行経路を用いる。
- scripts/deploy-staging-static.mjs: pinned manifest digest＋commit＋全17バイト検査、未知path/extra file拒否。再ビルドなし、Worker名固定、prodへの分岐なし。stagingの現行versionとpreview無効をpreflight、asset upload session / scoped JWT / completion JWT / worker PUT。no-store/noindex/nosniff、asset-first/API worker-first、固定health/404、DBなし。PUT前再preflight、route設定変動時両方disable、version readback。APIアクセスを確認できない場合失敗。新規tokenや認証情報をログ/Gitに記載しない。
- .github/workflows/staging-static-deploy.yml はfeature branch限定、path限定、actions/contents read、verifyとdeployを分離、deploy environment atelier-staging-deploy。検証済みrunからartifact取得・manifest照合。env secret CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKENは本人が短期のIndividual Workers Editor (atelier-stagingのみ)を設定した場合だけ使用。本人設定前はBLOCKED。APIのindividual scope対応は未実証、拒否時は権限を広げない。恒久token禁止、実行後revoke/remove。Environmentの対象branch制限と本人承認（可能なら）を設定。実prod/DNS/Pages変更なし。
- 03-4の受入条件: active version/UUID/Access readback、全17assetの匿名拒否、preview新versionの否定試験、認証済みブラウザで作品・画面・外部リンク・再訪を確認。CI service authの安全な保管とprebuilt CLIの実配信/rollbackは04で別検証。今回はdirect upload API経路の準備のみで実配信未完。

## 実配信結果
- run47638467677 attempt1: verify PASS、deploy BLOCKED (credential absent)。本人設定完了後attempt2再実行、verify/job146054371656・deploy/job146054370495 success。ログでmanifest 17files/1918902bytes照合とversion 4be141a1-d838-47f2-8b7f-674b1f739df1 activeを確認。2026-12-06T10:52:41Z。再ビルドなし。
- Cloudflare GET readback: Worker count 1、Access worker destination一致、email allow policy 1件、workers.dev true、previews false、active version 4be141a1-d838-47f2-8b7f-674b1f739df1 100%、custom domains 0。実token権限policyの閲覧は接続scope不足で未確認。実API操作成功は権限境界の証明ではない。短期tokenを今後の常設CIに流用せず、本人がrevokeしEnvironment secretから削除。04で分離の負の試験を実施。
- 実資材の匿名検証: pinned manifestに基づく17paths + root + API + missing pathの20件を正規URLと現在version URLで検査するread-only workflowを追加。レスポンス実bytes digest・probe marker非露出、Access拒否/preview 4xxを要求。認証後の本人実サイト操作は確認待ち。03-4は両者確認まで完了扱いしない。prod/旧Pages/DNS/DB/mainは未変更。

- 追加実測: run47640944243/job146054953308 completed success、正規URL20/20 PASS、disabled version URL20/20 PASS、露出検知なし。artifact照合後の外部HTTP検証。本人の実サイトUI確認待ち。API tokenの失効・secret削除を依頼。

## 受入完了
本人からStaging表示に問題がない旨の確認を受領。本人確認の範囲は表示確認、全操作の独立手動試験までは主張しない。既存自動回帰、配信整合性、匿名/preview試験の証跡を合わせSET03完了。04へ。短期token失効・削除は本人操作の確認未了。
