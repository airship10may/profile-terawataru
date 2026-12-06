# SET02-4 — 独自ドメイン取得判断
Status: OWNER DECISION REQUIRED / no purchase or DNS changes
Date: 2026-12-06 JST
- 01-2合意: 共通.comドメインを取得し、Atelierは atelier.<共通ドメイン> で公開。Stagingは既存workers.dev+Accessを維持。本人が名称検討中、取得タイミングで通知する約束。
- 02-3ローカルPoC成功。ドメイン取得判断は実環境検証と独立して開始可能。Access実HTTP/権限境界/契約実確認は未完了。02-5/03配信/08公開の各gateを維持する。
- 本人が希望する.com名称を提示後に空き状況・初年度/更新額・通貨/税・登録条件を確認。前回年約1,700円は概算で現在価格を保証しない。本人が正確な名称と費用を承認後に取得。支払情報は本人がCloudflare Registrar画面で入力、チャット/Gitに記載しない。勝手に代替名を購入しない。
- 取得後、zoneと所有/有効状態、既存DNSの有無を読み取り確認。設定はatelierサブドメインのみ、他のサブドメインを変更しない。production Workerは未公開、公開承認前に一般閲覧可能なCustom Domainを有効化しない。02ではDNS/HTTPS準備と適用計画を確定し、公開route有効化は08の本人承認後。Stagingには影響なし。
- 本工程は名称・契約・取得の判断前まで。ドメイン購入・DNS変更・prod Worker作成/公開・Pages停止なし。保持期間365日案も引き続き未確定。
