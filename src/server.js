import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { handle } from './core.js';

// Oracle/Docker: file-backed store on a persistent volume (DATA_DIR, default ./data).
const dir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const file = path.join(dir, 'store.json');
await fs.mkdir(dir, { recursive: true });
let data = {};
try { data = JSON.parse(await fs.readFile(file, 'utf8')); } catch {}
let queue = Promise.resolve();
const persist = () => queue = queue.then(async () => {
  const tmp = file + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(data));
  await fs.rename(tmp, file);
});
const store = {
  get: async k => data[k] ?? null,
  set: async (k, v) => { data[k] = v; await persist(); }
};
const port = +(process.env.PORT || 8080);
http.createServer(async (req, res) => {
  try {
    const r = await handle(new Request(`http://${req.headers.host || 'localhost'}${req.url}`, { method: req.method }), process.env, store);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { res.writeHead(500); res.end('Internal error'); console.error(e); }
}).listen(port, () => console.log(`github-cards-app listening on :${port}, data=${file}`));
