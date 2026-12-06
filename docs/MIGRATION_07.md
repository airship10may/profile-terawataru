# SET07 総合検証
Status: SET07-0 INVENTORY CHECKED / REMOTE GATES BLOCKED / SET07-1 LOCAL QA PENDING
User authorization: 2026-12-07 JST、07-4までの連続実行承認。本番切替・実収集開始・課金プラン変更は対象外。
## 07-0 現物照合
対象feature head2134f7b。06-5d専用run47672766325等成功、通常CI47672766345/47672924073は確認継続。Cloudflare MCP read-only: account1、Worker atelier-stagingのみ（bindingsなし、usage_model standard、compatibility2026-11-26）、D1 0。account-settings default_usage_model standardはFree/paidの証明ではない。subscriptions GETは403 billing:read不足。GraphQL account-scope workersInvocationsAdaptive sum requests取得成功（観測時点の値1、確定watermark・共有枠の厳密upper boundは未証明）。sourceは未接続を維持。費用・権限境界の確認前にremote書込みを行わない。料金/plan変更なし。
公式 [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)、[pricing](https://developers.cloudflare.com/d1/platform/pricing/)、[enforcement 2026-09-01](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)、[Workers limits](https://developers.cloudflare.com/workers/platform/limits/)、[Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) 確認。Free DB500MB、account5GB、read5M/day、write100k/day、Workers100k/day、D1 queries50/invocation、CPU10ms。quota超過時は失敗。公式値であり対象契約の確認ではない。
## 07-1 代表規模ローカル試験
専用CI追加。SQLite 2k/5k sessions×20 events+1 semantic alias/session、365日集計形状、0003/4最大state shape、daily/31day SQL timing/plan。Miniflare D1 1550sessions/31k events/1550aliases、日次50/31日1550 report、scheduler通常tick/日次tickのmeta、50/day負荷見積。actual edge CPU・account quota・実課金は別ゲート。公開環境変更なし。

## 07-2 環境分離・設定
既存stagingは静的（DB bindingなし）。新規DB/Worker/cron/token発行なし。実環境には権限確認とFree契約確認が必要。合成隔離試験はMiniflareの専用bindingに0001〜0004、公開release entryは不変更。07の統合fixtureはCloudflare adapterをworkerd内で使用し、synthetic cf metadata/rate bindingのみ注入（実edgeの証明ではない）。本番用configは未接続。region/usage source/法令/通知は別ゲート。管理者/collector権限の現物負試験未実施。
## 07-3 統合ローカル試験
既存ブラウザ→HTTP→D1に加え、実adapter・monitor/atomic guardを含む専用--set07モード、全7展示/13section/12link、keyboard/middle click、2tab・停止・再許可・unknown region・DB障害。実機・native bfcache・実edge metadata/分散rateは未実施。CI pending。
## 07-4 隔離復旧
公式 [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) は現DBの破壊的in-place restoreのみ、clone/fork不可。原則raw exportなし＋別DB隔離という現行方針では本番のTime Travel復旧を実行できない。合成SQLiteの別ファイルcopyによる復旧・期限再適用・alias cascade・counter/集計・source不変を試験。06-5d archive監査/lock/atomic publishは既存D1負試験も確認する。実Cloudflare復旧は代替方式の明示承認までNO-GO。
初回代表試験run47673578665 success（2k22,528,000B/5k56,303,616B、365d 207,966,891B、250MB余裕42,033,109B。31d local D1 daily94,352 reads、monthly1,007,992 reads、scheduler archive/raw26文94,659reads133writes、通常10文17reads3writes）。旧estimateのalias追加POST monitor read/guardを2文過少計上していたため+7に修正。追加365日保持（18,250session/365,000event/18,250alias）のbulk seedで実local D1集計/100件期限削除を測定。bulk seedは負荷用でAPI経路の証明ではない。browser run47673954772は全7/13/12 hook PASS後、最終展示でdisabled next操作を試行しtimeout（fixture手順不備）。prevで戻り、後続の停止試験を同条件で再実行する。
07-2追加棚卸し: 既存staging deployment507b76ba…・version738a92cb…100%不変、cronなし。GitHub public/mainを確認。GitHub secret/environment metadata endpointはconnectorが未対応で権限/旧credential失効の現物確認不可。認証済み資材hash、CLI通常upload、実権限負試験はremote gateのまま。

## 07-2 CLI offline dynamic candidate
infra/set07-isolatedに独立cf/config検証用projectを追加。固定の架空UUIDと検証用namespace7個、実adapter/schedulerのentrypoint、cronの設定形、OFFのtext binding、observability無効、route/preview/workers.devなし。mode限定、workerも永久OFF（実計測やmaintenanceの有効化不可）、公開用資材ではなくcf buildのみ、artifact非保存・output削除。実DB IDや本番credentialを設定しない。pinned cf rc7のbuild metadataを確認。実動的release guard/権限/配置はremote gateのまま。

初回offline build47674873515はcfのNode ESM config loaderがextensionless runtime module importを解決できず停止。configは正本JSONのreadFileSyncとscope→binding名の固定変換にし、Worker本体のimportはVite build側に限定。再試験。
