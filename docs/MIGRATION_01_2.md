# SET01-2 — 公開URL・ドメイン設計
Status: DRAFT / user decision pending (2026-12-06 JST)
## 選択肢
A: workers.devを本番にも使用（ドメイン費用0、即時利用、zone WAF設定に制約、将来独自ドメインに移す際に再URL変更）。
B: 個人開発共通の独自ドメインを取得/既存ドメイン活用（年次更新費用、Cloudflare zoneのWAF・rate limiting、アプリ別サブドメイン、ホスティングを変えてもURLを維持しやすい）。Cloudflare公式は本番にcustom domain/routeを推奨。
推奨B、費用優先の場合Aで開始も可。特定ドメイン名・価格・取得可否は未確認、購入/契約変更はしない。例は架空: atelier.example.com（本番）、atelier-staging.<account>.workers.dev（Access保護）。独自ドメイン採用時もstagingはworkers.devでよい。本番workers.dev/preview等の不要別名を無効化、保護迂回を検証。Free zoneのWAF rate limiting rulesは1ルール、Workers Bindingの経路別制限を併用する。
## URL変更の影響
- 現行 https://airship10may.github.io/profile-terawataru/ → 新originのroot。Vite base/asset、canonical/og:url/og:image、preview/test scripts、manifest等を03で変更。外部リンク/案内済みlocalStorageは別扱い。別originのlocalStorageは原則移行不可。案内再表示、カウンターは新規計測開始（旧数を推測しない）。
- GitHub Freeで既存repoをPrivate化するとPagesは自動unpublish。旧github.ioは当方のDNS管理外、Cloudflareだけではリダイレクトできない。
- 旧URL対応候補: (1) 新サイトの検証後、note/SNS等の本人管理リンクを更新して旧URLを終了（最小運用、外部共有済リンクは切れる） (2) 公開repoを移転案内専用にして製品ソースを別private repoへ移す（元repoをprivateにする要件とは異なる、既公開履歴は残る） (3) user-siteの公開repo airship10may.github.io の /profile-terawataru/ に静的移転案内を置く方法を調査・検証する（既存project siteとの優先順位と切替時の疎通を実証してから採否、repo GETは404で存在未確認）。静的移転案内はHTTP 301を保証しない。GitHub Pro等の有料プラン利用は今回の原則無料と異なるため別判断。
- 推奨はB+旧URL対応(1)を基本、外部流入が多ければ(3)を検証。旧URL廃止、Private化、ドメイン取得は別途本人の承認。旧サイトを先に停止しない。
## 参考
https://developers.cloudflare.com/workers/configuration/routing/
https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
https://developers.cloudflare.com/workers/configuration/cloudflare-access/
https://developers.cloudflare.com/waf/
https://developers.cloudflare.com/registrar/faq/
https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
https://docs.github.com/en/pages/quickstart
## 終了条件
本番URL種別、ドメイン費用許容、staging保護、旧URLの扱いを合意後に01-3へ進む。00基準とmainを維持。今回の変更は設計文書のみ。
