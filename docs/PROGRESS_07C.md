# Phase 07c — 状態管理・Entrance・Welcome
- Status: COMPLETE / fixture QA passed
- Date: 2026-12-05
- Branch: feature/atelier-implementation

## 実装
- 純粋な状態遷移（entrance/welcome/room、展示index・案内step）、controller、storage adapterを分離。詳細/LINKは07dで実装する。
- 04c.6の10歩、座標、左右反転、間隔を独立データに移植。初めから画面下部に入室ボタンを表示し、最後の消失animationendで自動入室。繰返しなし。通常約6.68秒、予備タイマー7.6秒、動き軽減100ms。終了時にタイマー・イベントを解除し重複遷移を防ぐ。
- 初回案内、次へ・完了・スキップ、再訪の省略、案内再表示、保存失敗時の継続。専用キー profile-terawataru:welcome:v1 に完了フラグのみ保存。途中離脱では保存しない。
- 背景inert、スクロール抑止、フォーカス循環・復帰、Escapeを共通制御へ分離。案内の台詞はfixtureから入力。既存展示UIを保持。
- 状態・storage・歩行データの単体検査、通常入室・即時入室・実origin保存・再訪・保存不可・動き軽減・フォールバック・連打のE2Eを追加。基準レンダーと07bの比較条件を維持し、実際に入室してから比較する。入口・案内の各6画面条件の比較も追加。

## 判定
[CI run 8](https://github.com/airship10may/profile-terawataru/actions/runs/47502729115) 全ステップ成功。検証済みcommit ffd2cf508eca2c3f7d3c0a359c9ae96617661589。型検査、素材5/5、部品境界9/9、単体22/22、HTTP E2E10/10、視覚21/21、公開拒否が合格。入口6条件は差分0%、案内6条件は差分0〜0.127%、展示9条件は0.065〜0.244%。位置寸法は全比較で差0px。許容値0.5%・1pxは維持。証跡artifact 15925217023。Run 7ではanimationendのcapture中のmicrotaskによる早すぎる観測で1件失敗。bubble終了側で直接観測するよう修正し、最終消失イベントでの同期遷移を再検証した。製品詳細/LINK、実原稿、実機、WebKit/Firefox、最終アクセシビリティ・性能・公開検証は後続。公開ビルドの拒否は維持。
