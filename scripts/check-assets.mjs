import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// 画像の再生成や無断加工を防ぎ、承認されたモックからの抽出バイトと一致させる。
const manifest = JSON.parse(readFileSync(new URL('../docs/ASSET_MANIFEST.json', import.meta.url), 'utf8'));
for (const item of manifest) {
  const file = readFileSync(new URL('../' + item.path, import.meta.url));
  if (file.length !== item.bytes || createHash('sha256').update(file).digest('hex') !== item.sha256) throw new Error('Asset mismatch: '+item.path);
}
console.log(`Asset integrity: ${manifest.length}/${manifest.length}`);
