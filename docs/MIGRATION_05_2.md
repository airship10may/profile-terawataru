# SET05-2 — API・イベント計測契約
Status: CONTRACT BASELINE / LOCAL CONTRACT TEST PASS
Date: 2026-12-06 JST
Basis: 01-5/01-6/05-1, controller.ts, exhibit-detail.ts, rich-text.ts, external-links.ts, public-site.json。05-1通常CI run47645110235、04-4通常CI run47644580904 success確認。
## 1. 境界・公開API
静的配信優先、/api/v1/*だけWorkerへ。同一origin相対URL、cookieなし、IDはJSON POST bodyのみ。URL/queryに識別子なし。既存/api/healthは合成疎通用（計測機能とは独立、実装時は固定応答のみ）。認証機能/公開履歴/管理SQL/削除APIなし。
| method/path | request | success | D1 |
| --- | --- | --- | --- |
| GET /api/v1/eligibility | queryなし、識別子なし | 200 {eligible:boolean} | なし |
| POST /api/v1/sessions | {visitorId,requestId,createdAtMs,releaseId} | 200 {sessionId,totalRegistrations} | 登録/再訪、正本E01 |
| POST /api/v1/events | {visitorId,sessionId,releaseId,events:[...]} | 200 {accepted,duplicates} | E02〜07 atomic batch |
全応答 no-store/nosniff、JSON UTF8、未知path404、method405、JSON content type以外415、16KiB超413、schema/ID不正400、disabled/origin403、expired/conflict409、limit429、D1不達503。error body {error:固定コード} のみ（入力/SQL/stackなし）。GET eligibilityは国等を返さず、サーバの承認済み適用条件とkill switchを評価、初期false。地域推定だけで法適用を確定しない。POSTも毎回再評価（クライアントbooleanを信用しない）。必要な事前同意地域への収集は別設計までOFF。本人opt-outはFEで送信停止、サーバは認証/本人の設定を証明できないことを明示。Origin完全一致とFetch Metadataが存在する場合 same-origin を要求（GETは同一originブラウザfetch、Originなし可、外部CORS付与なし）。直接HTTP偽装は防げない。POST body stream実bytesを制限、parse前にUTF8検証、未知key/null/型変換拒否、JSON duplicate key拒否を実装課題とする。URL queryなし、redirectなし。
## 2. ID・release・セッション
- visitorId/pageId/requestId/sessionId/eventId/viewId/detailIdはcanonical lowercase UUIDv4。IDは認証・個人証明ではない。FEのvisitorIdは同一origin内で、許可確認後にIndexedDB transactionでget-or-create。localStorageのread-modify-writeだけで競合防止を主張しない。storage利用不可時は計測なし。ID生成はcrypto.randomUUID。opt-out設定とIDを同一transactionで読み、タブ間通知はBroadcastChannel等＋送信前に再読込。in-flightは取消を試みるがサーバ到達済みの送信を取り消せない。
- session canonicalization: サーバの受信時刻で同一visitorの最新sessionを確認。last_activityから30分未満は同じ、以上なら新規。server clock逆行はmaxで既存時刻を後退させない。requestIdを再送固定し、createdAtMsは再送期限判定だけ（分析時刻には用いない）。受信時に過去120秒/未来30秒の範囲外は拒否。時計ずれは静的閲覧優先で収集を見送る。request receiptを短期5分以上保持し、同一requestIdのretryは元sessionIdと現在の累計を返し、activity延長なし。別visitor/createdAt/releaseとの衝突は409。receipt期限後の古いretryを新規扱いしない。改変されたclient時刻による悪意replayは認証なしでは完全防止不可。
- 05-1を補足: session_open_receipts(request_id PK, visitor_key FK, session_id FK, request_digest, received_at_ms) を短期冪等表として追加候補。visitors.first_session_id を初回session判定の固定属性として持つ（session FKにしない、履歴削除後もfirst/returningを誤判定しない）。同一D1 batch内でreceiptの整合確認、存在しないreceiptのみvisitor insert (trigger +1)、canonical session選択/insert、activity/last_seen更新、receipt insert、session/counter返却。先行SELECT→別リクエスト更新禁止。候補session IDはWorker生成UUIDv4、first_session_idは初回候補。衝突時はtransaction全体abort。D1で実現する条件付きSQL/制約/triggerは05-3。Python referenceはSQLiteのBEGIN IMMEDIATEにより論理を検証するだけで、D1の手動BEGINを実装に採用しない。
- 新規イベント受理時だけsession activity更新（durationのみのbatchは更新しない、duplicateも更新しない）。30分以上idleのsessionは通常イベントを409で拒否、古いeventを新sessionに付け替えない。E07のみ終了送信の猶予2分（session期限から120秒以内、activity延長なし）。expiry後は新しい実操作/表示再開時にsessionを再確立。session開始時刻をE01正本、visit_kindは初回固定。明示的なactivity以外のheartbeatは設けない。FEは送信失敗で古いsessionへ無限再送せず停止/次操作で再確立。receipt削除順/時間・FKは05-3/4。
- releaseIdは40hex build SHA。release→content registryの許可対応をbuild manifestで固定する。現行content hashに対するregistryはdocs/design/telemetry-registry.json、7展示・9通常節+4関連リンク節・12リンク導線。実原稿との一致をCI検証。ID自体はlabel/title/URL/配列順から都度生成しない。現在の台帳の照合キーは文言であり、改題時は同一IDを明示維持して台帳を更新・再査読する。退役ID再利用禁止。旧release許容は現行＋直前の承認済み版、最大24h grace案、未知版拒否。変更済み原稿を誤計測しないよう生成時registry照合、fixtureはno-op。
## 3. E02〜E07契約
共通 eventId,type,pageId。sessionId/visitorId/releaseIdはenvelope。DBはvisitor_keyをイベントに重複保存しない。server received_at_ms、canonical payload digestはsession/release/全event属性を含め（受信時刻除外）、eventId一致・digest一致ならduplicate。eventId同一かつ内容相違は409、全batch rollback。意味上の一意キーはE02=(session,page), E03/E07=(session,view,type)。異なるeventIdで意味キー重複かつ意味payload一致ならduplicate、内容相違は409。E04/E05/E06は実操作ごとの新ID。順不同受理、親イベントの欠損を許容、SQLで関連・orphanを分ける。実装時は同一session/page/exhibitの対応を照合できる範囲で拒否し、後着矛盾は集計から除外。exact/semantic duplicateの分類とactivity更新をatomic SQLにする。
| event | 必須追加項目 | 発火条件 |
| --- | --- | --- |
| enter | なし | entrance終了、skip/reduced motion含む、ページ一回 |
| exhibit_view | exhibitId,viewId,displayOrigin | 最初の案内終了/再訪入室auto、実移動selected、idle後再開resume |
| detail_open | exhibitId,viewId,detailId | room→detailの確定遷移、開封ごとdetailId |
| section_open | exhibitId,viewId,detailId,sectionId | 現在のdetailでユーザーによる閉→開、関連リンク節含む |
| link_click | linkId,source | common/related/inline。下記条件 |
| exhibit_duration | exhibitId,viewId,durationMs,capped | view終了、一view一件 |
link_click: commonはexhibitId optional（直前展示）、view/detail/section禁止。related/inlineはexhibitId,viewId,detailId必須、sectionIdはregistryと一致（relatedは関連リンク節、inlineは配置節、本文直下は省略）。すべて許可registry。URL/ラベル任意payloadなし。実際のanchor click（左/キーボード）/auxclick（中ボタン）のみ、重複発火を防ぐ、context menu経由は観測対象外、preventDefault/awaitで遷移を遅らせない。detailId追加は節開封の対応精度を改善。displayOrigin resumeは実移動ではなくsession再開の文脈を明示する設計補足。enterなしのresume sessionは入室率の分母分子を05-4で区別し、偽enterを生成しない。
## 4. FE状態・送信
controller確定遷移後に独立telemetry observer、表示/フォーカス処理をブロックせず例外隔離。案内の背面表示/再renderは計測なし。detailを閉じてroom復帰は同一view、共通LINK/案内/非表示タブはduration pause、戻ると同一view resume。展示移動・destroy/pagehide/新session境界で旧viewを閉じる。performance.nowで可視時間を積算、上限30分、上限到達capped=true、未送信と0を区別。pagehide persisted（bfcache）は旧viewを確定し、pageshowで新しいviewをresume（実移動と区別）。計測許可/登録成功前の行動は遡及送信しない。許可/登録後、表示中のroom/detailは現在の露出としてresume viewを開始、過去のenter/detail_openを捏造しない（集計で区別）。登録前の演出をブロックしない。counterはsessions応答の値のみ、別count APIは設けず01-6のcount limitは廃止候補。表示タイミングまでに成功しない場合非表示（06-0）。
- queueはメモリのみ最大40件、20件/16KiB以下で2秒ごと又は満杯flush。新規イベント優先で古い未送信を破棄（送信中batch不変）。1ページ1in-flight、timeout3秒、retry最大2回（初回+2）、backoff/jitter、429はRetry-After最大30秒まで尊重、timeout/429/503のみ、全て120秒以内。requestId/eventId不変。validation/conflict/disabledは再送なし。keepalive fetchは小さい最後のbatchのみ、未達許容、sendBeaconで形式/Origin検証を迂回しない。opt-out/eligible falseでqueue・retry・abort・timer停止、他タブ反映、後から過去イベントを復元しない。06-0 UI合意まで表示変更なし。
## 5. abuse・費用
WorkerはDB前でroute、Origin、eligibility、IPベース近似rate、schema、visitor別rateを検査。IPはCF-Connecting-IPを一時的に使用、永続化/ログ出力なし（欠損時は書込拒否）、namespaceを環境分離。register 10 req/min/IP+visitor、events 60 req/min/IP+visitor（01-6初期値）に加えイベント件数120/min/visitor・240/min/IPを上限候補（各event単位のlimiter消費、部分消費後の拒否許容、batch全部をDB前拒否）。eligibility 30/min/IPをcountの代替初期値。limiterは拠点単位近似で厳密な全世界上限ではない。逐次呼出コスト/CPU/共有IP・誤検知を07で実測、上限値は暫定。event 20×3分割でD1 query数/変数上限を検証しFree 50 query/invocation内で処理できる構造を05-3で選定。batch中に一部書込成功を返さない。prepared SQL、内部error非公開。DB停止でも静的配信継続。ログにID/body/IP/URL/認証情報なし。
## 6. 検証と引渡し
docs/design/telemetry-contract.json は機械可読な設計台帳（OpenAPI最終版ではない）、tests/design/test_telemetry_contract.py はregistry網羅・型別shape・セッション境界/receipt/同時登録のローカル設計スパイク。05-3で実DDL、D1 batch/制約/物理index、05-4で保持/分析SQL/削除、05-5で統合査読。保持365日・累計削除後維持・閾値は提案。生データなし。main、Cloudflare、既存UI/原稿/Worker変更なし。

## 実測結果
run47645918065/job146070697411 success。05-1の8件＋05-2の12件、計20/20 PASS。registry実原稿7展示・13節（通常9/関連4）・12導線の網羅、event shape/不正属性/サイズ/UUID/release形式、idle30分境界、同一request再送・異なるpayload衝突・期限後retry拒否、時計逆行、24並行tab/同一requestを確認。ローカル参照実装の試験であり、実HTTP handler/FE動作/D1 batch/イベントのatomic duplicate検知・release allowlist/limiter/opt-outは未実装・未実証。05-3で物理化、06/07で実装/統合試験。長期保持/削除の判断、rate閾値、旧release grace、resumeの集計は提案として引継ぐ。resume時にdetail_openを遡及生成しない場合はsection/linkのdetail文脈を新規IDで対応し、実開封と区別してorphan集計へ（05-4で集計規則を具体化）。通常CI run47645918158は別途確認。Cloudflare/main/UI変更なし。

## SET05-5 整合追記
semantic keyはdetailIdも対象。親照合にreleaseIdを加える（同一pageのbuild SHAは不変）。counter singleton異常は既存visitor/receipt replayもDB batchをabort、503。機械可読limits/semanticIdentity/policiesを更新。[MIGRATION_05_5.md](MIGRATION_05_5.md)の削除credential案は承認前、現API/DDLに未追加。06-1開始前に反映判断。

## 06-1a 応答契約の変更候補
同一requestの成功時snapshotをreceiptに保持し、totalRegistrationsとnewRegistrationを固定して返す。現在値を再取得しない。成功値は1以上safe integer。詳細・承認範囲は[MIGRATION_06_1.md](MIGRATION_06_1.md)。
