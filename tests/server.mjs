/* Small static server for the tests. */
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.woff2':'font/woff2'};
http.createServer(async(q,s)=>{
 const u=decodeURIComponent(new URL(q.url,'http://x').pathname),f=path.join(ROOT,u.endsWith('/')?u+'index.html':u);
 if(!f.startsWith(ROOT)){s.writeHead(403).end();return;}
 try{const b=await readFile(f);s.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'}).end(b);}
 catch(e){s.writeHead(404).end('Not found');}
}).listen(4173,()=>console.log('http://localhost:4173'));
