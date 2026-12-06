# v1.1.0 / 03c — スマホ案内の会話ウィンドウ化
Status: COMPLETE / AUTOMATED QA PASS / SELF REVIEW PASS
- 03bの実レンダーに対する本人FB：文面の詰まりと次へボタンの圧迫感。スマホのみ通常のボタン外観を廃し、右下の▷と紙面全体のタップで次へ/終了。PC、スマホ原稿、展示側のCSS、アイコン中央、下部固定は維持。
- 同じネイティブbutton (#advance)を透明な全面操作面として使う。見えるラベルは▷、読み上げ名は次へ/展示へ。クリック/タップ/Enter/Spaceは単一の状態遷移。背景・アイコン・外側は進行しない。focusは紙面内側に描画し、タップ時は淡い押下反応。余白上下10px左右14px、行間1.65、案内高112px目標（自然に伸長）、右下の記号の領域を確保する。
- 旧03bの記録と04c.6原本は保全。比較参照の変更はスマホ案内のみ、1px/0.5%維持。全16画面×5で四隅/中央の操作面、ラベル・高さ・位置・スポットを検証、タッチ/キーボードとリサイズを追加。実機・支援技術・独立査読は未実施。main/公開/04は未変更。

## 最終判定
- [統合CI 47607829194](https://github.com/airship10may/profile-terawataru/actions/runs/47607829194) success / a053d3d。単体88/88、E2E32/32、視覚27/27、隔離本番ビルドPASS、実原稿112/112、案内80/80、互換性9/9、dist17件1,918,256 bytes。
- [追加監査 47607829206](https://github.com/airship10may/profile-terawataru/actions/runs/47607829206) success: axe違反0、文字拡大56/56、Lighthouse mobile 95/100/100 median100、desktop100/100/100 median100、CLS0。accessibility 15970595135、performance15970355336。390x844/390x660実レンダー自己査読済。実機・支援技術・独立レビューは06へ。03c COMPLETE / 04 READY。
