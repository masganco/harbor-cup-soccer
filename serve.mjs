import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, resolve, normalize, extname, sep } from 'node:path';
const root = resolve('./game');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(root, normalize(p)));
  if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try { const st = statSync(file); if (!st.isFile()) throw 0; res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }); createReadStream(file).pipe(res); }
  catch { res.writeHead(404).end(); }
}).listen(8123, '127.0.0.1', () => console.log('serving on 8123'));
