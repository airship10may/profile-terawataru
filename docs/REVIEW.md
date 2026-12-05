# Atelier — Phase 08 公開前査読（進行中）
- 初回査読対象: be6fc9d60c55496340e247add87b0e837ad6ac7e
- CI: https://github.com/airship10may/profile-terawataru/actions/runs/47530186568
- 追加検査: https://github.com/airship10may/profile-terawataru/actions/runs/47531459783
- Status: IN PROGRESS / 修正後再検証待ち / 独立査読未実施
- 実装者と別担当を起動する機能がないため、今回の査読は同一実装者による固定SHAの追加査読。独立査読として承認しない。

## 初回追加検証
- 配信17ファイルのSHA-256再照合、原稿ハッシュ一致。提出原稿の4案内、7題名、12 URL、作品7点の原寸を照合。本文・表・折りたたみの構造化テキストは全57断片中56一致、残る1件は既記録の「組み込んだした」→「組み込んだ」修正。リード文の7件推敲は本人指示の変更として扱う。元原稿からの逆方向の完全網羅性は別途確認する。
- Lighthouse 13.7.0、Chrome 158.0.8127.88、各3回: mobile 82/98/97 (中央値97)、desktop 100/100/100。LCP中央値 mobile 2478.7ms、desktop 370.6ms、CLS全0、TBT中央値0ms。mobile初回TBT666ms。測定条件は証跡JSONに保存。N03目標を初回候補で達成。
- axe-core 4.14.1、PC/モバイルの6状態計12走査。R08-01: LINKの表示名とアクセシブル名が一致しない (serious、両画面)。R08-02: 200%文字サイズ相当ストレスで320px幅のヘッダー・カード・フッターが見切れ。roomのoverflow:hiddenによりdocument横幅の検査だけでは未検出。LINKストレスは非表示のdetail bodyを測っており修正が必要。R08-03: 画像/半透明背景のcolor-contrastはaxe incomplete、×のlabel-content-nameも手動判断が必要。×は記号、操作の読み上げ名は適切。
- R08-01/P1、R08-02/P1を修正。通常の表示基準は維持し、文字拡大時には3行より可読性を優先。R08-03は実背景の手動評価を残す。
- 証跡: accessibility artifact 15936559422 / performance artifact 15938125515。
- 修正後の通常CI・追加検査の成功まで公開不可。実機・外部疎通・独立査読・公開設定/デプロイは別途未実施。

## 修正1・再検証
- a2c5ae6a70f30cfcf24d5a4467932584d16cc612: [通常CI](https://github.com/airship10may/profile-terawataru/actions/runs/47532061935) success、[追加検査](https://github.com/airship10may/profile-terawataru/actions/runs/47532061825) success。axe 12走査で違反0件、200%文字拡大相当30条件で横見切れ・測定対象の欠落0件。320pxの拡大時に番号は複数行となるが文字を省略しない。
- Lighthouse再計測: mobile 100/97/100、desktop 100/100/100。LCP中央値 1656.3/373.6ms、CLS 0/0、TBT中央値8/0ms。性能目標を再達成。
- 実レンダーの390px画面でテキスト周囲の背景色をサンプル採取。14箇所の代表比率: 入口ラベル8.96、入室文字6.87、入口フォーカス1.88、ヘッダー12.37、展示位置5.06、案内再表示8.39、展示番号4.48、詳細5.92、題名9.06、リード6.41、案内名5.42、案内文10.17、スキップ5.80、次へ9.77。入口フォーカスと展示番号が基準未満/境界。R08-03/P2として文字・背景別のフォーカス色を微調整。全面の画素・状態を網羅した測定ではない。
- 変更後の通常CI・追加検査・代表コントラストを再確認する。
