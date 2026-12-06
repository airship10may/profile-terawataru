# SET01-6 — セキュリティ・プライバシー・費用
Status: DESIGNED / SET01-7 READY (2026-12-06 JST)
Basis: 01-1〜5（合意済みの計測要件・UI別工程）、公式資料を2026-12-06確認。今回の追加値は初期案で、05/06/07の具体設計・試験で確定。法的適合の断定はしない。
## 1. 信頼境界・脅威
公開FE/公開APIは信頼しない。内部WorkerロジックとD1は公開HTTP経路なし、管理・分析はCloudflare管理者だけ。stagingはAccess（01-3）、CI/prod資格情報は01-4で分離。外部から公開APIを完全に隠すことは不可能。主な脅威はbot/大量ID生成・イベント捏造、再送、SQLi、XSS、過大payload、DB/Worker無料枠消費、誤環境接続・秘密漏洩。匿名IDは認証情報とは扱わない。攻撃対策は完全性や世界全体の厳密な上限を保証しない。
## 2. 多層防御
- Cloudflare標準DDoS、独自ドメインではFree Managed Ruleset、WAF rate limiting 1 ruleをAPI共通pathに優先配分（Freeの対応フィールド/周期は02で確認、他アプリとzone共有）。通常の画像/静的閲覧を巻き込まない。bot対策の一律challengeはUXを害するため初期不採用。濫用が観測されたら個別対策を合意。
- Workerは同一originの相対API、公開route/method allowlist、更新はJSON POST、Origin/Fetch Metadata検証・CORS外部不許可（CSRF補助であり直接HTTPクライアントの偽装を防げない）。Cookieを使うならSecure/適切なSameSite、必要ならHttpOnly、05で決定。GETは読み取りだけ、API応答はno-store、汎用エラー、stack/SQL/内部情報非返却。
- リクエストbody実バイト上限16KiB、イベントbatch最大20件を仮置き（Content-Lengthだけを信用しない、読み込み途中で上限を適用）。JSON schema厳格検証、未知項目・不正なID/型/件数/長さ/時間を拒否。展示/節/link/source整合は許可リスト。SQLはprepared statement、IDとevent_id一意性・原子的書込、重複再送で増分なし。エラー時に別ID再送しない。
- DB前のWorker Rate Limiting Binding: register 10/min、count 30/min、events 60/min（01-1）。識別子だけでなくCFが提供する送信元IP等を補助キーにしてID回転濫用も抑制。IPはアプリ永続化/ログ出力なし。共有IP/IPv6/分散bot/拠点単位の近似性、batchでの書込増幅を考慮、05でイベント件数単位の制約、07で誤検知・負荷・429を検証。独立したnamespace、制限超過429、DB前で停止。グローバルな厳密quotaとはしない。
- セキュリティヘッダー: CSP（既存SVG/動的style/画像を実測しscript-src/connect-srcは自origin優先、unsafe-evalなし、過剰緩和を避ける）、frame-ancestors none、X-Content-Type-Options nosniff、Referrer-Policy no-referrer等、HTTPS。外部リンクnoopener noreferrer継承。03/07で表示・アクセシビリティ回帰。APIは明示routeのみ。静的資材はWorkerを経由せず、API専用経路だけ実行。存在しない静的URL等がWorker実行に流れる場合を02/03で確認。
- 計測停止スイッチ: server側の計測有効フラグをdefault offにし、障害・濫用・予算超過懸念で書込を停止。クライアントもretry上限、backoff、失敗時非ブロッキング。停止時も静的サイトを閲覧可能。具体的な変更手段/復旧は04/09で設計、DB/API停止時にも静的配信を通すことを実地試験。公開APIを叩くこと自体によるWorker実行は停止フラグだけでは防げない。
## 3. データ保護とUI
- 計測目的は累計登録ブラウザ数・展示/解説/リンク等への関心。自サイト内だけで利用、広告/他サイト横断追跡/個人特定/第三者への分析データ販売提供なし。Cloudflareはホスティング/処理事業者。Cookie等の識別子・閲覧履歴は個人関連情報に該当し得る（個人情報保護委員会Q8-1/通則編）。匿名IDという呼称は法的な匿名加工情報を意味しない。法適用・外部送信規律、Cloudflare処理条件/データ所在地、国外利用者への対応は08公開前に確認。適用不明なら計測開始を保留。
- 保守的な初期方針として明示opt-in（拒否と同等に選択可能、入室を遮断しない）を提案。計測同意前/拒否時はvisitor/session ID生成保存・登録・イベント送信なし。welcomeフラグ等の表示用storageと分離。同意設定だけの保存は必要最小限。通知に目的、項目、保存期間、処理先、拒否・変更/削除方法、問い合わせ先を明示。後から同意撤回可能、以後計測停止・ID/queue削除。DB既存履歴削除の仕組み/本人確認方法は05で設計（ランダムIDを知るだけで他者削除できないよう適切な証明。管理者経由を優先し、公開管理APIを新設しない）。削除と同意撤回は別の操作として説明する。外部リンク遷移は待たせない。
- カウンターは同意された登録のみ計上し、拒否時は従来合意通り非表示を初期案とする。初回の選択タイミングにより足跡演出中に取得できない場合も表示を遅らせて入室を止めない。UIは06-0で本人確認。計測同意と閲覧の自由を優先、バナー強制/ダークパターンなし。拒否・storage不可・ID削除/別ブラウザでの再計上を明示し実人数と称さない。拒否者の閲覧も完全に可能。
- 保存しない: 生IP、UA/指紋、自由入力、外部URL/referrer/query、秘密、個人を特定する情報。サーバログはroute/status/error code/latency/request correlation/rows read/write等の最小限。payload/visitor_id/cookie/auth headerをconsole出力しない。Workersの自動invocation log/traceがURL等を含む可能性を確認し不要なら無効化、samplingと保持を調整。Cloudflare基盤がネットワーク情報を処理することと当アプリDB/ログへの保存を区別する。
## 4. データ保持（初期案）
| 対象 | 保持 |
| --- | --- |
| 生イベント/セッション | 90日 |
| visitor識別子 | 最終来訪から365日 |
| 日次集計 | 個人IDとの対応をなくし、長期（年次見直し） |
| 運用ログ | 原則7日以内、製品プラン制約に従う |
| バックアップ | D1 Free Time Travel 7日、追加exportは必要性/暗号化/保持期限/削除を09で決定 |
- 期限超過データは日次集計確定後に定期削除。05でFK/削除順/時刻/失敗時再試行/少量batch/cronの採否。削除前後の整合試験、復元時に削除済みデータの復活を防止する手順を09で定義。日次ユニーク値は単純加算して期間ユニーク数とはしない。
- 累計カウンターは「過去の登録件数累計」案（ID削除後の再登録を新規とみなすため生涯ユニークではない）。個人との対応のない累計値を保持、保持期限後も人数を減算しない案。本人削除/データ訂正/不正登録を含む集計修正と表示名称は05/06-0で合意。長期のID保持による厳密重複排除より最小化を優先。
## 5. コスト・容量
- Workers Free: 実行100,000 req/day、Static Assets直接配信無料・無制限。D1 Free: 5,000,000 rows read/day、100,000 rows written/day、1DB 500MB、総5GB、Time Travel 7日。アカウント単位共有。index更新もwrite数に加算。COUNT全走査の多用を避け、05で集計/索引と実row countを計測。料金/上限は02で再確認。GitHub Actions private費用は01-4。
- 容量試算（実績ではない）: 1sessionあたり20events、1eventあたり4 written rows（本体+index等）、登録・session更新10rows、API計6requests（登録/取得2+batch4）。100 sessions/day = 600 requests / 9,000 writes、500 = 3,000 /45,000、1,000 = 6,000 /90,000。DB読み取り、retry、拒否、保守、他アプリ分は別、書込が先に制約となる可能性。07でD1 meta実測に置換。負荷試験はlocal優先、cloud上は少量・stagingのみ。
- 運用閾値の初期案: account quota利用50%で注意、80%で計測停止/縮退を判断。自動監視や厳密な制限は未確定（ダッシュボード/APIで取得できる粒度を02/09で確認）。日次row read/write/req、DBサイズ、429/5xx、CPU・p95 latencyを観測。無料枠超過でAPI/DBエラーとなり得るので失敗時非表示・非ブロック。自動有料化なし。ドメイン.comは年約1,700円前回概算、取得時に実額確認・本人承認。
## 6. QA・受入条件
S01 staging拒否/許可と全別名経路、prod不要別名無効化。S02 malformed/SQLi/巨大body/未知ID/他origin/重複、DB書込なし。S03 rate超過429/共有IP誤検知/分散制約を記録。S04 未同意/拒否/撤回/storage拒否で計測なし、閲覧・リンク・演出に影響なし。S05 許可データのみ保存・payload/secret/log漏洩なし。S06 期限削除/集計維持/復元後再削除。S07 API/DB/quotas停止・kill switchでも静的配信可。S08 D1計測・予算/容量確認、prod負荷試験なし。S09 privacy noticeと公開承認、独立査読未実施なら明示。テスト実施は02/05/06/07/09、今回NOT RUN。
## 7. 公式資料
https://developers.cloudflare.com/waf/
https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
https://developers.cloudflare.com/workers/platform/pricing/
https://developers.cloudflare.com/d1/platform/pricing/
https://developers.cloudflare.com/d1/platform/limits/
https://developers.cloudflare.com/d1/reference/time-travel/
https://developers.cloudflare.com/workers/observability/logs/workers-logs/
https://www.ppc.go.jp/all_faq_index/faq1-q8-1/
https://www.ppc.go.jp/personalinfo/legal/guidelines_tsusoku/
## 8. 残課題
opt-inと保持期間、累計定義、payload上限、閾値は設計者の初期案で本人の確定指示ではない。05/06-0で確認、法的適合・Cloudflareの設定/権限・実際の容量と価格は未検証。公開前に確定し、未確定の計測は無効。SET01-7へ進める。main/Cloudflare/公開環境変更なし。
