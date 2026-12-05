// 承認済み原稿と本番実装が未整備の間は本番ビルドを拒否する。
// 07e〜07fで実データ検査と承認SHA照合を実装する。fixtureの公開は禁止。
console.error('RELEASE BLOCKED: Phase 07a; approved content and production implementation are not ready.');
process.exitCode = 1;
