# Atelier v2.0.0 — SET00 移行前基準固定
Status: COMPLETE / SET01 READY
Date: 2026-12-06 JST
Branch: feature/atelier-v2.0.0
Tracking: [Issue #4](https://github.com/airship10may/profile-terawataru/issues/4)
## 1. 公開済み基準
- main: c5b5ed1410c82ceca4e81a45822999c582022f91
- tree: 0d5151af579b503d4a33fe57004a4af78897027e
- 公開URL: https://airship10may.github.io/profile-terawataru/
- v1.1.0 / package.json, lockfile 1.1.0。Repository public、default main、Pages有効。
- main CI [47610264676](https://github.com/airship10may/profile-terawataru/actions/runs/47610264676) success、公開 [47611101889](https://github.com/airship10may/profile-terawataru/actions/runs/47611101889) build/deploy success。本人が修正全箇所の反映を確認済み。
- 公開artifact 15971327542、main候補15971261425、公開証跡15971432303、main QA証跡15971131772。いずれも00時点で未期限切れ。ZIP取得・内部tar読出し・全ファイル再ハッシュを実施。
- Pages ZIP SHA-256 7eb334c3562d6decae80ea00d2217c25b0a7638c4d1c6b4b88bcac03d77fdac5
- main候補ZIP SHA-256 c40bfb19e1964fa56b425ef3c8e71bc0fddcc1414705bd172edb9ddf7a57beaf
- 公開tarと候補dist、manifestのパス集合・実バイト・SHA-256完全一致。17 files / 1,919,207 bytes。原稿digest 30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2。
- artifactは永続保管とはみなさない。manifestは[BASELINE_V1_1_0_MANIFEST.json](BASELINE_V1_1_0_MANIFEST.json)としてGitに保存（SHA-256 21914a13e32828492b858244121bf05f595326b583e91781d652f985967d64c0）、旧main SHAを復元元とする。公開済み画像・原稿を変更しない。
## 2. 品質・移行制約
- 06合格基準: 89単体、37 E2E、27視覚/33比較状態、112実原稿、80案内、21再案内、9互換、56文字拡大、axe48状態違反0。追加監査47609908411、LH mobile/desktop中央値100/100。視覚の既存閾値1px/0.5%維持。
- 実機は本人確認の範囲のみ。独立レビュー/支援技術/全状態対比/外部リンク全件実疎通は未完。公開ゲート変数の現在値は接続から確認不能。
- 現行はTypeScript/Vite静的構成。案内フラグlocalStorage profile-terawataru:welcome:v1。GitHub Pagesのサブパス、canonical/OGP、検証用HTTP URL、dist棚卸しに移行影響。新originではlocalStorageが分離される。
- Pages公開workflowは手動＋承認SHA。新基盤も検証済み資材のみ公開、同等の承認・ロールバック境界を設計。CI自動実行と本番公開を区別。
## 3. Cloudflare事前棚卸し（GETのみ）
- 接続アカウント1件。Workers scripts一覧0件、D1一覧0件。workers.dev subdomain GETは404/code10007（未設定とAPIが明示）。初期化はSET02で扱う。アカウントID等は公開repoに書かない。
- Workers/D1の読み取りは成功。書き込み権限、契約プラン、課金設定、ドメイン・GitHub連携設定は未確認。新規リソース、トークン、課金設定、公開、DNS変更なし。
## 4. 00完了条件
- 公開SHA/tree/run、配信物の実バイト一致、品質ベースライン、基盤棚卸し、専用branch/Issue、[移行計画](MIGRATION_V2_0_0.md)を固定。製品ソース・main・Pages・Cloudflare設定に変更なし。SET01へ進行可能。
