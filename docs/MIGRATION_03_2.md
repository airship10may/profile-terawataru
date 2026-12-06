# SET03-2 — 静的資材・回帰検証
Status: PASS
Date: 2026-12-06 JST
- SET03-1 PASS（run47636264062、既存CI run47636263981）。今回のsrc/public/原稿/画像変更なし。main/Pages/Cloudflare実設定変更なし。
- 既存公開テスト（16viewport×7展示、案内・モーダル・caption・画像・リンク・再訪等）と互換性（3engine×3viewport）を明示 --cloudflare-static で新distのroot配下に適用。デフォルトはPagesの既存条件、出力QA別dir。既存fixture E2E/visualは従来CIで維持。新rootの実画像・画面スクリーンショットを採取するが、pixel単位の同一性検証とは区別する。
- check-cloudflare-static: 基準content digestと全13画像のpath/size/sha一致。check-static-parity: 旧dist全17filesが凍結manifestに完全一致、新旧の論理file一覧・content digest・画像バイト同一、HTML/JS/CSSは既知のbase・siteURL・生成code名のみ正規化し残りの全文一致を要求。差分許可の範囲を広げず、未知差分はFAIL。QAの対象mode誤りは拒否。
- 専用CIは両build、unit、manifest/parity、root browser checksを実行、candidateとQA evidence保存。実行結果未確定。deployなし。03-3はAccess保護された無害Static Assets、本人認証、未認証拒否の実測、03-4は合格後の実原稿配置。権限境界等の残gateを継承。

## 実測
run47636919978/job146042143817 completed success。unit101/101、静的parity 17 logical files / 13 exact / 4 allowed normalized changes、content digest一致、112/112実展示viewport、9/9 engine/viewport。candidate artifact15982267847 (1883571 bytes, sha256:6877786e935b8c78504950e5a115eba85267a93db3f2a80637799714283fcfd6)、QA artifact15982696264 (33235541 bytes, sha256:a6c371002d6712e3e20fd8cd2e9bdee18de99e74937c152728153889943be0bd)。既存CI run47636919989 completed success。artifact metadata/log確認、03-3へ。
