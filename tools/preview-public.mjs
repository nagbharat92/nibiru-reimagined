import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const base='/nibiru-reimagined/';
const mime={'.ico':'image/x-icon','.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm','.ttf':'font/ttf','.txt':'text/plain','.md':'text/plain'};
const port=Number(process.env.PORT||5197);
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/nibiru-reimagined'){res.writeHead(301,{Location:base});res.end();return;}
 if(!url.pathname.startsWith(base))throw Error('Outside Pages base');
 const relative=decodeURIComponent(url.pathname.slice(base.length))||'index.html';
 const file=path.resolve(root,relative);
 if(!file.startsWith(root))throw Error('Invalid path');
 const data=await fs.readFile(file);res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(data);
 }catch{res.writeHead(404);res.end('Not found');}});
server.on('error',error=>{console.error(error.message);process.exit(1);});
server.listen(port,'127.0.0.1',()=>console.log(`Pages preview: http://127.0.0.1:${port}${base}`));
