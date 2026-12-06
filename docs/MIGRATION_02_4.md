# SET02-4 — 独自ドメイン取得判断
Status: COMPLETE (registration verified / DNS plan fixed) / SET02-5 READY (remaining gates pending)
Date: 2026-12-06 JST
- 01-2合意: 共通.comドメインを取得し、Atelierは atelier.<共通ドメイン> で公開。Stagingは既存workers.dev+Accessを維持。本人が名称検討中、取得タイミングで通知する約束。
- 02-3ローカルPoC成功。ドメイン取得判断は実環境検証と独立して開始可能。Access実HTTP/権限境界/契約実確認は未完了。02-5/03配信/08公開の各gateを維持する。
- 本人が希望する.com名称を提示後に空き状況・初年度/更新額・通貨/税・登録条件を確認。前回年約1,700円は概算で現在価格を保証しない。本人が正確な名称と費用を承認後に取得。支払情報は本人がCloudflare Registrar画面で入力、チャット/Gitに記載しない。勝手に代替名を購入しない。
- 取得後、zoneと所有/有効状態、既存DNSの有無を読み取り確認。設定はatelierサブドメインのみ、他のサブドメインを変更しない。production Workerは未公開、公開承認前に一般閲覧可能なCustom Domainを有効化しない。02ではDNS/HTTPS準備と適用計画を確定し、公開route有効化は08の本人承認後。Stagingには影響なし。
- 本工程は名称・契約・取得の判断前まで。ドメイン購入・DNS変更・prod Worker作成/公開・Pages停止なし。保持期間365日案も引き続き未確定。

## 本人決定・取得照会 (2026-12-06 JST)
- 10may.comはregistrar/domain-checkでdomain_unavailable。10mayというセットの語を維持するため本人が10may.netを選択し、取得進行を承認。
- 正本: 共通 10may.net、本番 https://atelier.10may.net/、将来アプリ別サブドメイン、stagingは既存workers.dev + Access。以前の.com前提は本決定で置換。
- 取得直前の権威あるregistry照会: registrable=true, tier=standard, USD registration_cost=11.86, renewal_cost=11.86。1年・WHOIS redaction・自動更新false（未承認の継続課金を行わない）を提案条件とした。税・為替・更新時の価格変動は別。登録APIリクエストはMCPの金銭操作制限で送信されなかった。購入・予約・課金・DNS変更なし。再試行/迂回しない。
- 本人がDashboardのDomain Registrationで10may.netを1年取得。最終支払額、WHOIS保護、自動更新の選択、連絡先・支払情報・契約同意は本人操作。取得連携後、GET registrations/10may.net、zone確認を行い、公開前のDNS計画を確定。08承認前に公開routeを有効化しない。

## 取得確認・DNS計画 (2026-12-06 JST)
本人購入完了の連携後にGETで実測:
- Registrar registration: 10may.net, status active, expires_at 2027-12-06T09:47:45Z (2027-12-06 18:47:45 JST), auto_renew true, privacy_mode redaction。取得確認PASS。請求書/決済金額はBilling Read不足のため未確認（USD11.86は取得前の照会値）。
- Zone 10may.net: active、Free Website。DNS record一覧0件、Worker custom domain一覧0件。atelier.10may.netへの既存レコード/Worker紐付けなし。対象アカウントのWorker 1件(atelier-staging)、prodなし、D1 0件。Staging subdomain enabled=true / previews_enabled=false。アカウント/zone/Worker IDは公開repoに保存しない。
- 本番の正本URL https://atelier.10may.net/。共通ドメインのapex/www、他アプリのサブドメインは触らない。SET03でbase=/、canonical/OGP/画像URL/QA期待値を変更。04で候補の設定にproduction hostnameと不要別名無効化を組み込むが公開しない。08の本人公開承認後、対象WorkerへのCustom Domain紐付けでCloudflareが必要なDNS/証明書を管理する方式を採用、事前に最新仕様/既存record/対象Worker IDを再確認。DNS/HTTPS疎通、WAF/API rate制限、別名無効化、rollbackを検証。実DNS record作成/route有効化は08までしない。
- Staging匿名curl 3 path (/, /probe.svg, /api/health) を再試行。いずれも作業コンテナのDNS解決不能(curl 6, HTTP 000)、Access拒否成功とはみなさない。SET02-5で外部実HTTPの検証経路、本人認証、static assets保護、権限境界の残gateを整理/検証する。03の実資材配置は許可されていない。
- 今回はCloudflare GETのみ。購入・自動更新変更・DNS変更・本番Worker作成/公開・旧Pages停止なし。main不変。ドメイン取得の工程は完了。SET02-5へ。
