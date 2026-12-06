# Atelier — Phase 09 初回公開記録
- Date: 2026-12-05
- Status: DEPLOYED / v1.0 baseline
- 公開URL: https://airship10may.github.io/profile-terawataru/
- 技術検証済み候補SHA: 023d12876f54de7ab8621b827930aa0d2ee4afab
- [通常CI](https://github.com/airship10may/profile-terawataru/actions/runs/47532579178) / [追加検査](https://github.com/airship10may/profile-terawataru/actions/runs/47532579233): 成功。
- [Phase 08査読](REVIEW.md): 観測されたP1修正済み。独立査読・実機/支援技術・全コントラスト・外部リンク全件疎通は未実施/部分確認。正式な独立査読の完了とは扱わない。
- 本人からPhase 09への移行指示を受領。最終main SHAの承認はリポジトリ変数と手動実行入力で確認する。通常CIの公開不可・承認ゲートを維持する。

## 初回公開手順
[RELEASE_RUNBOOK.md](RELEASE_RUNBOOK.md) を正本とする。PR #1統合、main CI成功、最終SHA一致、Pages Source = GitHub Actions、github-pages環境、Repository Variables、手動workflow_dispatch、公開後確認の順。
GitHub接続はPages設定・Actions変数の編集・workflow_dispatchを提供していないため、これらはリポジトリ管理者の操作が必要。承認条件は変更しない。
- [Pages設定](https://github.com/airship10may/profile-terawataru/settings/pages)
- [Actions変数](https://github.com/airship10may/profile-terawataru/settings/variables/actions)
- [公開ワークフロー](https://github.com/airship10may/profile-terawataru/actions/workflows/pages.yml)

## 初回公開結果（保守00にて追記）
- 承認済みmain SHA: f551e7b6336a705b525138f0720474b335930ec9、main CI 47534253441 success。
- [デプロイrun 47535279897](https://github.com/airship10may/profile-terawataru/actions/runs/47535279897) build/deploy success。2026-12-06 00:20 JST頃完了。実行ログの環境URLは上記と一致。
- 本人から公開成功とiOS Safari閲覧の報告を受領。実機の表示改善9件をv1.1.0へ、カウンターとCloudflare移行をv2.0.0（仮）へ移管。
- 公開後の全機能・SNS・変数無効化の網羅確認は未実施。今回の追記は実行証跡と本人報告に基づくもので、未確認を合格とはしない。
- [保守開発計画](MAINTENANCE_V1_1_0.md)（保守ブランチ上の記録）。

## v1.1.0 公開準備（2026-12-06 JST）
- 本人より「一旦リリースしましょうか。承認します。」を受領。06の未検証事項を報告した状態で公開準備を承認。実機/支援技術/独立査読/外部リンクの実疎通は未実施のままであり、合格と扱わない。
- [06統合査読](MAINTENANCE_06.md) / 候補 fadc086fcd111bfdcd8a4cf9848b1f6864b98b24。package.jsonとlockfileの製品版を1.1.0に統一（依存更新なし）。製品ソース・公開ゲートは変更しない。
- PR統合前のCIと最終main CIを確認する。最終main SHAの承認は既存の管理変数・手動入力で行う。GitHub接続には変数変更/手動workflow起動の機能がないため本人操作が必要。公開後の結果・時刻・run IDは別途実績として記録する。

## v1.1.0 公開結果（v2.0.0 SET00で記録）
- main SHA c5b5ed1410c82ceca4e81a45822999c582022f91 / tree 0d5151af579b503d4a33fe57004a4af78897027e。PR #3 merged、main CI 47610264676 success。
- [公開run 47611101889](https://github.com/airship10may/profile-terawataru/actions/runs/47611101889) build/deploy success、2026-12-06 14:07 JST頃完了。本人より修正全箇所の反映確認・公開成功の報告を受領。
- 公開artifact 15971327542とmain CI候補15971261425の実ファイル17件、全SHA-256・バイト長を照合し完全一致、総1,919,207 bytes。原稿digest 30bb259426dcd6cee3c765fce916c7cf37e0fde4941d8b26818b74425be47bf2。
- 既存公開URL変更なし。公開変数の無効化・独立査読・支援技術・外部リンク全件疎通・全実機は別途未確認。v2.0.0移行前基準をMIGRATION_00.mdに固定。
