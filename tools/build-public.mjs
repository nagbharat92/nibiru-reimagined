import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

// The application is native ESM served by Node. Keep that tooling and transform
// only generated files, so localhost's existing absolute URLs remain unchanged.
const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.join(root,'dist');
export const base='/nibiru-reimagined/';
const files=[];
const excluded=p=>p.split('/').some(n=>n.startsWith('.'))||
 /^(public\/characters\/textures|public\/cursors\/source|public\/scenes\/harbor\/layered)(\/|$)/.test(p);
const relocate=text=>text.replace(/(["'`(])\/(public\/|src\/|references\/|node_modules\/|THIRD_PARTY_NOTICES\.md)/g,(_,quote,prefix)=>quote+base+(prefix==='node_modules/'?'vendor/':prefix));
async function copy(relative,destination=relative){
 const source=path.join(root,relative),stat=await fs.lstat(source);
 if(stat.isSymbolicLink())throw Error('Build does not follow symlinks: '+relative);
 if(stat.isDirectory()){
  for(const entry of (await fs.readdir(source)).sort()){
   const next=relative+'/'+entry;
   if(!excluded(next))await copy(next,destination+'/'+entry);
  }
  return;
 }
 const raw=await fs.readFile(source);
 const data=/\.(js|css|html|json)$/.test(relative)?Buffer.from(relocate(raw.toString())):raw;
 const target=path.join(output,destination);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,data);
 files.push({path:destination,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
}
// Only this tool's generated output is replaced. Source and local assets are untouched.
await fs.rm(output,{recursive:true,force:true});await fs.mkdir(output,{recursive:true});
await copy('public-ui.html','index.html');
await copy('src');
await copy('public');
await copy('THIRD_PARTY_NOTICES.md');
await copy('references/spatial-licenses');
// Retain package directory structure for relative ESM imports; no test runners,
// generators, node_modules tree, experimental HTML entry points or weights ship.
for(const [source,dest]of [
 ...['build/three.module.js','build/three.core.js','examples/jsm/controls/OrbitControls.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/libs/meshopt_decoder.module.js','examples/jsm/utils/BufferGeometryUtils.js','examples/jsm/utils/SkeletonUtils.js'].map(file=>['node_modules/three/'+file,'vendor/three/'+file]),
 ['node_modules/@recast-navigation/wasm/dist','vendor/@recast-navigation/wasm/dist'],
 ['node_modules/three-procedural-locomotion/dist','vendor/three-procedural-locomotion/dist'],
 ['node_modules/three/LICENSE','vendor/three/LICENSE'],
 ['node_modules/@recast-navigation/core/LICENSE','vendor/@recast-navigation/core/LICENSE'],
 ['node_modules/@recast-navigation/wasm/LICENSE','vendor/@recast-navigation/wasm/LICENSE'],
 ['node_modules/three-procedural-locomotion/LICENSE','vendor/three-procedural-locomotion/LICENSE']
])await copy(source,dest);
// Developer-only modules may be transitively imported by the shared renderer,
// but there is exactly one public HTML entry point.
await fs.writeFile(path.join(output,'.nojekyll'),'');
await fs.writeFile(path.join(output,'build-manifest.json'),JSON.stringify({base,entry:'index.html',files},null,2)+'\n');
console.log(`Built ${files.length} files, ${(files.reduce((n,f)=>n+f.bytes,0)/1024/1024).toFixed(1)} MiB for ${base}`);
