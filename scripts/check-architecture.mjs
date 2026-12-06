import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// UIの依存方向を検査する。組み立て役roomのみ子部品に依存可能。個別部品は共通DOM補助と型だけを利用する。
const src = fileURLToPath(new URL('../src/', import.meta.url));
const files = readdirSync(join(src, 'components')).filter(n => n.endsWith('.ts'));
for (const name of files) {
  const path = join(src, 'components', name);
  const code = readFileSync(path,'utf8');
  for (const [, spec] of code.matchAll(/\b(?:from\s*|import\s*\()\s*['"]([^'"]+)['"]/g)) {
    const target = relative(src, resolve(dirname(path),spec)).replaceAll('\\','/');
    const allowed = target === 'content/types' || (name === 'entrance.ts' && target === 'content/walking') || target === 'components/dom' || (name === 'rich-text.ts' && target === 'content/links') || (['exhibit-detail.ts','external-links.ts','privacy.ts'].includes(name) && ['components/dialog','components/rich-text'].includes(target)) || (name === 'room.ts' && target.startsWith('components/') && target !== 'components/room');
    if (!allowed) throw new Error(`Forbidden component dependency: ${name} -> ${spec}`);
  }
  if (/\b(localStorage|sessionStorage|innerHTML|outerHTML|insertAdjacentHTML)\b/.test(code)) throw new Error(`Forbidden state/HTML access: ${name}`);
}
console.log(`Component boundaries: ${files.length}/${files.length}`);
