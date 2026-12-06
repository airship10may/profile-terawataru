# SET01-1 — 全体アーキテクチャ・技術選定
Status: APPROVED (2026-12-06 JST)
## 採用
- FEは既存TypeScript+Vite。Workers Static Assetsで静的配信、WorkersのTypeScript REST APIを同一originの/api/*に限定。D1 (SQLite)はBindingで接続、SQL/DDLをGit管理、ORMなし。handler/service/repositoryの責務分離。必要最小限の抽象化。
- モノレポ: src/, worker/, migrations/, tests/, scripts/, docs/, .github/。API契約と型を共有可能にする。既存原稿・画像・案内localStorageは静的のまま。CMS/分析画面/認証基盤/R2/KV/DOは今回対象外。
- staging/prodはWorker・D1・rate limiter namespaceを分離。GitHub Actionsと既存ハーネスを継承し、本番は明示承認。構成管理・秘密・権限・デプロイ手段は01-4で詳細化。
- 初期予算は無料枠。2 Workers/2 D1を想定。公式の上限・アカウントプランを02で再確認。独自ドメイン費用や課金変更は別途承認。
## セキュリティ
- staging Worker全体（別名/previewを含む）をCloudflare Accessで保護、許可メール/メンバーに限定。CIのサービス認証は01-3/4。不要なURLは無効化し、認証なしの迂回経路がないことを実測。
- 本番は一般公開。APIを完全に隠すことはできない。相対URLを用い、フロントに秘密やDB認証情報を置かない。D1は公開HTTP経路を持たせない。CORS/Origin検証はブラウザ保護でありcurlや偽装を防ぐ認証ではない。
- APIのmethod/Content-Type/サイズ/許可ID/スキーマ検証、SQL prepared statement、冪等性、一意制約。分析・管理用公開APIなし。ログに生IP/秘密を保存しない。
- DDoS標準保護、独自ドメイン利用時はWAF/zone rate limitingを検討。Workers Rate Limiting BindingでDB前に制御。仮値 visitor register 10/min, count 30/min, events 60/min。匿名IDだけではリセット攻撃可能、IP等の補助キー・共有IP・誤検知を05/07で検証。Bindingは拠点単位かつ近似で、世界全体の厳密なquotaではない。超過429。静的資材はAPI障害/制限時も閲覧可能。無料枠上限・濫用対策の実効性は後続設計。
- ドメイン未確定。staging保護は https://developers.cloudflare.com/workers/configuration/cloudflare-access/ 、rate limiting https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ を参照。
## 保留
01-2 URL/旧URL/ドメイン、01-3環境詳細、01-4 CI/CD/IaC、01-5観測要件、01-6プライバシー/セキュリティ/費用、01-7移行/復旧、05 DB/API詳細。実装・環境変更なし。
