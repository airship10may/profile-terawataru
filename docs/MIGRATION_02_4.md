# SET02-4 — 独自ドメイン取得判断
Status: DOMAIN APPROVED / OWNER PURCHASE REQUIRED / no DNS changes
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
