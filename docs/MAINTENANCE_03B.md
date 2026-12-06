# v1.1.0 / 03b — 案内配置再調整
Status: COMPLETE / AUTOMATED QA PASS / SELF REVIEW PASS
- 本人指定のスマホ文面5件を mobileMessage として追加。PC原稿・展示画像・展示領域のCSSは変更しない。承認digestの旧値を照合して更新: 30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2。
- PC（1000px以上かつ521px以上）左下、ナビとの重複を避ける幅上限。縦スマホ（480px以下）は下部固定、112px目標、44px操作面・アイコン、次へのみ。低い横向き（999px以下かつ高さ520px以下）は短文と次へのみを維持し上部へ退避。中間幅は従来の上部配置。アイコンの中心とカードの中心を揃える。最長文を基準とした寸法固定、拡大時の自然な伸長。
- 縦スマホは展示側の位置を変更しない。captionの部分重複を許容するが、案内時に上部40%以上・タイトル高さ50%以上を残す初期基準。navigationは完全露出。通常PCは全対象非重複。外側タップで閉じない。Escape・inert・再表示・保存キー維持。リサイズで文面と操作を切り替え、skipにフォーカスがあれば次へへ移す。
- 旧04c.6比較原本は保持する。実原稿・互換性・E2E・視覚回帰の対応と結果確認を完了するまで04は保留。main・公開環境・Cloudflareは未変更。

## QA差分
- 実原稿16画面×5ステップ、スマホ文面/スキップ・中央揃え・下端・高さ111〜136px・背面scroll不変、caption部分露出・nav全露出を確認。E2Eはリサイズ中のフォーカス・外側クリック非終了も追加。3ブラウザの文面/表示制御確認、参照モックは意図変更のみ正規化、既存閾値維持。結果未確定。

## 初回検証
- [統合CI 47606007785](https://github.com/airship10may/profile-terawataru/actions/runs/47606007785): 単体88/88、E2E30/31（画面5条件の安定配置/スポットは全合格）。リサイズでskipの非表示化後にfocus確認していたため移動に失敗。非表示前にfocusを移す修正。視覚/実原稿/互換性は初回CIでは未到達。閾値変更なし。
- [追加監査 47605894650](https://github.com/airship10may/profile-terawataru/actions/runs/47605894650)（d2f87c0、focus修正前）: axe違反0、文字拡大エラー0、Lighthouse mobile/desktop各中央値100、CLS0。修正後再確認が必要。

## 再検証 (6ede3ed)
- [統合CI 47606200386](https://github.com/airship10may/profile-terawataru/actions/runs/47606200386): 88/88単体、31/31 E2E（リサイズfocus修正確認）、27/27視覚（33比較状態、最大差0px/0.365%）。隔離本番ビルド試験が旧skipクリックでタイムアウトしたため、スマホ専用文言・skip非表示・次へによる終了を検証する正規操作に更新。実原稿と互換性は未到達。
- [追加監査 47606200436](https://github.com/airship10may/profile-terawataru/actions/runs/47606200436) success: axe 30状態違反0、incomplete 39 rule-state、文字拡大56/56、Lighthouse mobile 100/100/97 median100、desktop100/100/100 median100、CLS0。accessibility artifact 15969407478、performance 15969397279。
- 実画像1440x900・390x844・390x660のstep3/4（計6枚）を自己査読。PC左下と中央揃え、縦スマホ下部固定、390x844の解説板全体、390x660のタイトル/詳細導線/上部と矢印が視認可能。390x660ではリード下部に重複あり（承認された部分重複）。展示の絵画構図は維持。実機・独立査読は未実施。

## 最終判定
- [統合CI 47606532576](https://github.com/airship10may/profile-terawataru/actions/runs/47606532576) success / commit 875c2c405edbe6c04f18701cf7fd418d9e3aad33。単体88/88、E2E31/31、視覚27/27（33状態、最大差0px/0.365%）、隔離本番ビルドPASS、実原稿112/112、案内16画面×5=80/80、3ブラウザ×3条件=9/9、dist17件・1,917,795 bytes。QA artifact 15968999495、release-candidate 15969508339。
- guide-layout.json 読み戻し: 縦スマホ7画面×5のカード高112〜113.578125px、解説板の上部露出最小69.06%、タイトル全可視、navigation重複なし、背面scrollY=0。全80条件でアイコン垂直中心差最大0.0078125px、次へ高さ44px以上。PC4条件で下余白28px。受入条件充足。
- 公開原稿差分を照合：mobileMessage5件を除外すると03の全content JSONと完全一致。展示領域CSS・素材の変更なし。修正後追加監査(6ede3ed)から最終候補への差分は隔離本番テストと記録のみ。
- 200%文字拡大相当の実画像も確認：紙面の自然な伸長・操作の可読性を優先し、解説板の完全露出は保証しない。残存課題：実機iOS Safari、支援技術、独立査読、axe incomplete39手動判定は06以降。公開未実施。03b COMPLETE、04 READY。
