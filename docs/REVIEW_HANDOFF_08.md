# Atelier — Phase 08 独立レビュー引継ぎ
- Date: 2026-12-05
- Status: TECHNICAL REVIEW COMPLETE / INDEPENDENT REVIEW PENDING / NOT RELEASE APPROVED
- Candidate SHA: 023d12876f54de7ab8621b827930aa0d2ee4afab
- CI: https://github.com/airship10may/profile-terawataru/actions/runs/47532579178
- Phase 08 audit: https://github.com/airship10may/profile-terawataru/actions/runs/47532579233
- Branch: feature/atelier-implementation
- Candidate artifact: 15938226683 (release-candidate)
- QA artifact: 15937458354 (qa-evidence)

## レビュー対象・原則
実装役とは別のセッションまたは担当者が、上記の固定候補SHAからソースとCI証跡を取得する。結果記録の文書追記だけが候補後の差分であることを照合する。設計正本は REQUIREMENTS.md / UX_DESIGN.md / DESIGN.md v1.1 / ARCHITECTURE.md / COMPONENTS.md / IMPLEMENTATION.md / QA.md、外観の基準は04c.6。本人の提出原稿、変換・補完は CONTENT_REVIEW_07E2.md。元ZIPは公開リポジトリに置かず、本人提供分を別途照合する。07f後の本人指示によるリード文7件と狭小画面の題名組版の変更は CAPTION_REFINEMENT.md を参照し、元原稿との差分を意図した変更として査読する。旧候補5dfbb701255bb7dddaafd99a0e7aa09ff9c7b90dは本候補で置換済み。
既存ハーネスの合格は独立レビューの合格ではない。仕様・テストの妥当性、境界・異常系、実際の表示と内容、未検証を独立して検討する。自動スナップショットの一括承認や既存基準の緩和で通さない。

## 現在の証跡と残存確認
| QA | 07fまでの検証 | Phase 08/09で残る検証 |
| --- | --- | --- |
| T01–T08 | CI合格、実原稿・3エンジンで主要操作 | 実機、独立確認 |
| T09 | 提出12URLのDOM出力一致、外部停止時の操作を確認 | 直接取得4件、検索一致3件、未確認5件。全件の現時点疎通、X連絡導線の可否 |
| T10 | 原稿・画像・仮値・危険URL・構造検査、取得失敗 | 内容の正確性・公開可否の独立確認 |
| T11 | 13画面×7展示=91/91、リード3行・同一幅カード高さ差0px、長文、主要2画面×3エンジン | 200%拡大、safe area、実機、異なるフォント環境。3行は検証条件のみであり、拡大時は省略せず自然に伸びることを確認 |
| T12 | フォーカス・キーボード・動き軽減・タッチ等の自動検査 | axe、WCAG 2.2 AA手動確認、読み上げ、実背景コントラスト |
| T13 | 04c.6の視覚回帰と実原稿の表示証跡 | VQ01–08 / Q01–12の独立評価、V2/V3判定 |
| T14 | F01–F07対応表を記録 | 初見30秒程度の人物理解、原稿・業務情報公開可否 |
| T15 | 静的OGP・画像ハッシュ・絶対URL | 本番オリジン・実SNS表示 |
| T16 | 配信物1.91MB、外部通信なし、画像取得遅延時の操作 | Lighthouse mobile/desktop各3回、低速ネットワーク・LCP/CLS/TBT・通常演出を計測 |
| T17 | 13部品の依存方向・素材・型検査 | ソースの責務、循環依存の全体確認、コメント・将来変更影響 |
| T18 | 13件の公開ゲート単体検査、6件の配信物検査、CI非公開、手動公開workflow・runbook | Actions上の手動ゲート結合確認、Pages/承認変数の設定確認、main承認SHA、実公開・復旧手順 |

## 現行候補の証跡
- 原稿SHA-256: cf286eb7f1315d47b1c680004bb27e8898172aea2039a213ef8652fad05056e4。
- 配信物17ファイル、1,910,446 bytes。取得済みZIPの17/17ハッシュ照合合格。ZIP SHA-256: 5cee9ab4bdf3d78c4acf863ffd4406226bf3d69e8297c5ff1fadcc75bef3470e。
- 単体78/78、E2E24/24、視覚27/27（最大差分0.243%、旧閾値0.5%）、実原稿91/91、互換性6/6。

## 出力
REVIEW.mdに候補SHA、実施環境、ケースID、観測、証跡、PASS/FAIL/NOT RUN/N/A/BLOCKED、P0〜P3、修正・再検証の要否を記録。P0/P1未解消では公開不可。P2/P3および未実施は本人判断を明記。V2以上を受入目標、V3は表現目標とする。Lighthouse 90以上が目標で、未達時の免除は本人承認が必要。
独立レビュー後に変更した場合、再CIと差分レビューを行い、最終main SHAを明示承認する。Phase 09の公開は [RELEASE_RUNBOOK.md](RELEASE_RUNBOOK.md) に従う。

## Phase 08 技術査読の実績
[REVIEW.md](REVIEW.md) を参照。旧候補 be6fc9d60c55496340e247add87b0e837ad6ac7e を修正済み候補 023d12876f54de7ab8621b827930aa0d2ee4afab に置換。R08-01/02修正、R08-03代表コントラスト補正、通常CI、axe 12状態0違反、拡大30条件、Lighthouse mobile/desktop中央値100/100、配信物17/17照合済み。自己査読としてV2相当・V3の表現要素を確認。独立レビュー、実機・支援技術、全コントラスト、外部リンク疎通の残課題は未完了。公開は別途承認が必要。
