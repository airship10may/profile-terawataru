# SET02-5 — 基盤統合検証
Status: CONTROL PLANE + LOCAL POC + ANONYMOUS HTTP PASS / authenticated and static-asset gates pending
Date: 2026-12-06 JST
Base: 388f59d9248ef2b684259a2784102a5f34aaf722; main remains c5b5ed1410c82ceca4e81a45822999c582022f91.
## 実測
| 項目 | 判定 | 証跡 |
| --- | --- | --- |
| Staging Worker / Access | PASS (設定) | Worker 1件、対象UUIDにWorker-level Access、allow policy 1件・email条件1件、subdomain enabled=true/previews=false、custom domain 0件、D1 0件を再GET |
| Local CLI | PASS | run 47633008291 completed success、両mode build/route guard/HTML/static/API/404 |
| 既存回帰 | PASS | run 47633008281 completed success (PoC修正SHA 1a95faef...) |
| Domain | PASS | 10may.net registrar/zone active、Free Website、DNS 0件、prod未作成、02-4 |
| Anonymous real HTTP | BLOCKED | コンテナ curl 6/28 DNS未解決、web閲覧でも対象3path HTTP取得不可。設定確認とは区別 |
| Authenticated real HTTP | NOT RUN | 本人確認なし |
| Static Assets real HTTP | NOT RUN | 現在のprobe SVGはWorker応答。無害な実Static Assetsに対するAccess検証が03配信前に必要 |
| CI Service Auth | NOT RUN | service token未作成、保管経路と権限境界を04で確定 |
| Worker/DB権限境界 | NOT RUN | D1未作成、prod未作成、05で実資源分離を検証。CIに常設deploy credentialを持たせない |
| Prebuilt remote deploy | NOT RUN | CLI help・local buildのみ実証、04で実証 |
| Workers/Zero Trust契約 | UNVERIFIED | Billing scope不足。Zone Freeだけでは両契約を証明しない |
## 外部HTTP検査経路
- 実hostnameをpublic Gitに埋め込まない方針を維持。GitHub Actions secret ATELIER_STAGING_ORIGINに既存Staging HTTPS originのみ登録（API tokenや認証情報ではない）。CLIの外部通信はActionsで実証済み。接続ツールからrepo secret登録・workflow dispatch不可。
- .github/workflows/staging-access-probe.yml をbranch限定pushで起動。infra/poc/check-access.mjsは厳格な対象origin、匿名GET3 path、redirect手動・追従なし、12秒上限、Access login redirect又はAccess固有の拒否を要求、probe露出・未知応答・ネットワーク障害をFAIL、secret未登録をBLOCKEDとしexit 2。ログにはorigin/Location/本文/secretを出さず、path/status/判定のみ。外部認証情報なし、contents readのみ、deployなし。設定済みの場合は実行結果で判定、未設定なら本人登録後のrerun。HTTP検査は今回のprobeだけでありStatic Assets実証ではない。
- 本人はAccessにログインして「Atelier staging probe」を確認し、プライベートブラウズでログイン要求を確認。メールやOTPをチャットへ貼らない。別ユーザーの否定試験は03で確認。
## 移行ゲート
02-5は統合記録作成まで。02全体をPASSとはしない。03-1のソース・ビルド・ローカルQA準備は許可、実原稿・実画像のStaging配置は匿名拒否と認証許可および無害Static Assetsでの保護実測後。04でprebuilt/CI/安全な保管経路、05でDB binding・権限分離、07で再検証、08承認までprod公開禁止。ドメイン購入済みだがDNS変更なし。365日保持は提案のまま。今回Cloudflare GETのみ、main/Pages不変。

## 追加実測
本人がRepository secret ATELIER_STAGING_ORIGINを登録。run 47635654702 attempt1はsecret未設定でexit2、attempt2 job146039268532 completed success。ログで /, /probe.svg, /api/health 全件 HTTP302 Access login redirect / probeExposed=false / PASS。認証後閲覧、未許可ユーザー、実Static Assets、CI Service Auth、DB権限境界は未実施。03-1のローカル静的移行を開始、実原稿のStaging配信禁止を維持。
