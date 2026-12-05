import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// 比較対象を固定し、変更されたモックを正本として採用しない。
const html = readFileSync(new URL('../prototypes/atelier-04c6.html', import.meta.url));
const hash = createHash('sha1').update('blob ' + html.length + '\0').update(html).digest('hex');
if (hash !== 'a5b21b4bff3f110016295de6e5852dea30a98a98') throw new Error('Baseline blob mismatch');
createServer((request, response) => {
  if (request.url !== '/baseline/atelier-04c6.html') { response.writeHead(404).end(); return; }
  response.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(html);
}).listen(4174, '127.0.0.1');
