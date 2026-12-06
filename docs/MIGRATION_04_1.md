# SET04-1 — CI/CD移行・固定化
Status: PASS
Date: 2026-12-06 JST
Basis: MIGRATION_01_4.md, MIGRATION_02_3.md, MIGRATION_03_4.md.
## 受入・境界
SET03完了。Staging active version 4be141a1-d838-47f2-8b7f-674b1f739df1。03-4 direct upload workflow実証、実資材の匿名・preview 40/40 PASS、本人表示確認受領。main c5b5ed1410c82ceca4e81a45822999c582022f91 / Pages / DNS / Cloudflare設定は変更しない。prod未作成。
## SET04分割
| SET | 内容 | 完了条件 |
| --- | --- | --- |
| 04-1 | 一回限りのデプロイ経路の退役、CLI依存固定 | 自動deploy trigger除去、実測lockをコミット、npm ci、ローカル再検証 |
| 04-2 | 検証済み資材のprebuilt package化 | 実資材/Worker/設定、環境分離、manifest、改変/誤target負試験 |
| 04-3 | 安全なStaging昇格・認証済み検証 | 明示対象SHA・短期資格情報・Access・配信照合、rollback実測 |
| 04-4 | Production昇格runbook・品質ゲート | 開発repoにprod tokenを置かず承認済みartifactを昇格する手順、Private化後制約・費用・残gateを記録 |
## 04-1実装
- 03-4 one-shot workflowを退役し、push triggerとdeploy job/secret参照を削除。旧runのrerun可能性は残るため本人によるtoken失効/secret削除が必要。現時点で失効確認は未取得。過去の成功versionは保持。
- 02-3 PoCの依存はcf1.0.0-rc.7 / plugin2.0.0-rc.3 / Vite8.4.1 / Node22.23.5。RCを採用する場合は明示的リスク、更新・互換性を04-2で検証。既存アプリlockfileは変更しない。
- PoC lockの内容を専用CIで取得。公開npm依存lockのみをbase64 chunk/hashで記録、認証情報なし。出力schema/registry URL/integrityを確認してGitに固定し、生成工程をnpm ciのみに置き換える。現時点では未コミット、CI未確定。prebuilt outputもPoC証跡に追加（合成資材、実deploy対象外）。
- C01〜C07を継承。03-4でC04の静的資材同一性/直接API uploadは実証済み、cf prebuilt実配信・権限の負試験・CI service auth・rollback・Private後の継続は未実証。D1権限/bindingは05以降。04ではDBを作成しない。恒久staging tokenは置かない。

## lock取得実測
run47641294906/job146056076185 success。両modeローカル routing PASS。公開npm lockの23 chunksを復号、SHA256 94fb2a0ef3667ec5c28f413480a858f052824d4ca6add1bc765155aafa872be1 一致。全依存のresolvedをregistry.npmjs.orgに限定、integrity存在確認。118 package records。infra/poc/package-lock.jsonに固定、以後はsha256検査とnpm ciのみ、lock自動生成・ログ全文出力を廃止。固定lockによるCIの再現確認は次run。prod/DB/Pages/main変更なし。

## 固定lock再現検証
run47641421791/job146056468813 completed success。lock hash OK、npm ci、target guard、両modeローカルrouting PASS。artifact15984615372（16680 bytes, sha256:fcaea15c4884a357584d59092051a90fb131602060003aa46349e98439085fb5）取得・ZIP内のprod output v1 configを確認。CLI --prebuilt/--no-provision/dry-runのhelp確認。通常CI run47641421746は別途確認。04-2へ。
