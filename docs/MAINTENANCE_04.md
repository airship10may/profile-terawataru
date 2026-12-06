# v1.1.0 / 04 — 入室フェード遷移
Status: COMPLETE / AUTOMATED QA PASS
- M09: 承認済み10歩のデータ・SVG・消失時刻・非ループ・入室ボタン外観を不変。最後の消失完了（名目6.68秒）から550ms ease-in-outで入口を透明化し、初回は案内、再訪は展示へ。総名目7.23秒。歩行とフェードを別測定。
- 部品内 idle/walking/fading/finished でイベントを一度だけ処理する。歩行イベント欠落時7.6秒、フェードイベント欠落時750msの別フォールバック。入口ボタン・Escapeはフェード前/中とも即時終了。初期reduced-motionは100ms静止、途中ONは即時完了。終了時リスナー・タイマー解除。
- フェード中は画面state=entrance、入口最前面、roomと初回案内はinert、focusは入口。初回案内は描画のみ準備し保存しない。完了時にinert解除/フォーカス移譲、既存保存・再案内の契約を維持する。展示側CSS・案内原稿/配置は不変。
- E2E: 実時間の最終消失/フェード終了、早期消失の無視、途中の透明度・スクリーンショット、初回/再訪、背景inert、連打/スキップ、欠落、reduced-motion途中変更。旧静止画比較は変更なし。最終検証結果はCI後追記。06・main・公開・Cloudflareは未変更。

## 最終判定
- [統合CI 47608480778](https://github.com/airship10may/profile-terawataru/actions/runs/47608480778) success / 8cdb9de。単体89/89、E2E37/37、視覚27/27、隔離本番ビルドPASS、実原稿112/112、案内80/80、互換性9/9、dist17件1,919,207 bytes。実時間計測（Chromium）lastOut=6806.8ms、fade=586.3ms、total=7393.1ms。初回/再訪、skip、fallback、reduced-motionの途中切替全合格。artifact 15970457010 / 15970172911。
- [追加監査 47608480781](https://github.com/airship10may/profile-terawataru/actions/runs/47608480781) success、axe違反0、文字拡大56/56、Lighthouse mobile92/100/97 median97、desktop100/100/100 median100、CLS0。artifact 15970720671 / 15970686244。04 COMPLETE。
