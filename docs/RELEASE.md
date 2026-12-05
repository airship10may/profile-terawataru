# Atelier — Phase 09 初回公開記録
- Date: 2026-12-05
- Status: RELEASE PREPARATION / NOT DEPLOYED
- 公開予定URL: https://airship10may.github.io/profile-terawataru/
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

## 公開結果（未実施）
デプロイrun ID、承認済みmain SHA、公開日時、HTTPS、HTTP、画像/OGP、初回/再訪、全展示/LINK、実機・SNS表示、公開後変数無効化は実際の結果を確認後に記録する。公開成功を推定しない。
