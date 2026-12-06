# SET07 総合検証
Status: SET07-0 INVENTORY CHECKED / REMOTE GATES BLOCKED / SET07-1 LOCAL QA PENDING
User authorization: 2026-12-07 JST、07-4までの連続実行承認。本番切替・実収集開始・課金プラン変更は対象外。
## 07-0 現物照合
対象feature head2134f7b。06-5d専用run47672766325等成功、通常CI47672766345/47672924073は確認継続。Cloudflare MCP read-only: account1、Worker atelier-stagingのみ（bindingsなし、usage_model standard、compatibility2026-11-26）、D1 0。account-settings default_usage_model standardはFree/paidの証明ではない。subscriptions GETは403 billing:read不足。GraphQL account-scope workersInvocationsAdaptive sum requests取得成功（観測時点の値1、確定watermark・共有枠の厳密upper boundは未証明）。sourceは未接続を維持。費用・権限境界の確認前にremote書込みを行わない。料金/plan変更なし。
公式 [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)、[pricing](https://developers.cloudflare.com/d1/platform/pricing/)、[enforcement 2026-09-01](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)、[Workers limits](https://developers.cloudflare.com/workers/platform/limits/)、[Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) 確認。Free DB500MB、account5GB、read5M/day、write100k/day、Workers100k/day、D1 queries50/invocation、CPU10ms。quota超過時は失敗。公式値であり対象契約の確認ではない。
## 07-1 代表規模ローカル試験
専用CI追加。SQLite 2k/5k sessions×20 events+1 semantic alias/session、365日集計形状、0003/4最大state shape、daily/31day SQL timing/plan。Miniflare D1 1550sessions/31k events/1550aliases、日次50/31日1550 report、scheduler通常tick/日次tickのmeta、50/day負荷見積。actual edge CPU・account quota・実課金は別ゲート。公開環境変更なし。
