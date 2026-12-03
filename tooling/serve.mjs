import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const within = (root, file) => file === root || file.startsWith(root + path.sep);
const types = {'.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.json':'application/json'};

// A static preview/test server only: never render templates or accept answer data.
export function createPreviewServer({base = '/', output = '_site'} = {}) {
  if (!/^\/(?:[a-zA-Z0-9_.-]+\/)*$/.test(base) || base.split('/').some(part => part === '.' || part === '..')) throw Error('Invalid preview base path');
  const root = path.resolve(output);
  return http.createServer((req,res) => {
    const finish = status => { res.writeHead(status); res.end(); };
    if (!['GET','HEAD'].includes(req.method)) { res.setHeader('Allow','GET, HEAD'); finish(405); return; }
    let pathname;
    try {
      const raw = (req.url || '').split(/[?#]/,1)[0];
      if (!raw.startsWith('/') || raw.startsWith('//')) { finish(400); return; }
      pathname = decodeURIComponent(raw);
      if (/[\\\u0000-\u001f\u007f]/.test(pathname)) { finish(400); return; }
    } catch { finish(400); return; }
    if (pathname.split('/').some(part => part === '..' || part === '.')) { finish(403); return; }
    if (pathname === '/' && base !== '/') { res.end('Ready'); return; }
    if (!pathname.startsWith(base)) { finish(404); return; }
    let file = path.resolve(root,pathname.slice(base.length));
    if (!within(root,file)) { finish(403); return; }
    try {
      if (fs.statSync(file).isDirectory()) file = path.join(file,'index.html');
      // Lexical containment alone does not prevent symlinks escaping the output.
      if (!within(fs.realpathSync(root),fs.realpathSync(file))) { finish(403); return; }
      const content = fs.readFileSync(file);
      res.setHeader('Content-Type',types[path.extname(file)] || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Cache-Control','max-age=600');
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch { finish(404); }
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createPreviewServer({base:process.env.BASE_PATH || '/',output:process.env.TEST_OUTPUT || (process.argv.includes('--encrypted') ? '_encrypted' : '_site')})
    .listen(Number(process.env.TEST_PORT || 8080),'localhost');
}
