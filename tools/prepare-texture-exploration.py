#!/usr/bin/env python3
"""Fetch content-addressed upstream maps and losslessly decode; never touch runtime assets."""
from pathlib import Path
import base64,hashlib,json,urllib.request,time
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
TREE=json.loads((ROOT/'references/characters/rocketbox-tree.json').read_text())
IDS=['Male_Adult_04','Male_Adult_01','Female_Adult_03']
for ident in IDS:
    dest=ROOT/'public/characters/textures'/ident/'original-source'
    dest.mkdir(parents=True,exist_ok=True)
    records=[]
    entries=[r for r in TREE['tree'] if r['path'].startswith('Assets/Avatars/Adults/'+ident+'/Textures/') and r['path'].endswith('.tga')]
    for r in entries:
        path=dest/Path(r['path']).name
        if path.exists():
            data=path.read_bytes()
        else:
            request=urllib.request.Request(r['url'],headers={'Accept':'application/vnd.github.raw+json','User-Agent':'NiBiRu-texture-inventory'})
            with urllib.request.urlopen(request,timeout=90) as response:
                data=response.read()
                if response.headers.get('Content-Type','').startswith('application/json') or data[:1]==b'{':
                    obj=json.loads(data);data=base64.b64decode(obj['content'])
        git_sha=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
        if git_sha!=r['sha'] or len(data)!=r['size']:raise RuntimeError('Upstream texture mismatch: '+r['path'])
        if not path.exists():path.write_bytes(data)
        png=path.with_suffix('.png')
        with Image.open(path) as im:
            im.load();im.save(png,format='PNG')
            with Image.open(png) as decoded:
                if im.mode!=decoded.mode or im.size!=decoded.size or im.tobytes()!=decoded.tobytes():raise RuntimeError('PNG decode mismatch')
            rec={'upstreamPath':r['path'],'blobURL':r['url'],'gitBlobSHA1':git_sha,'sha256':hashlib.sha256(data).hexdigest(),'sourceFile':path.name,'editablePNG':png.name,'width':im.width,'height':im.height,'mode':im.mode,'decodedPixelsSHA256':hashlib.sha256(im.tobytes()).hexdigest(),'pngSHA256':hashlib.sha256(png.read_bytes()).hexdigest(),'decodedPixelsExact':True}
            records.append(rec)
        print('VERIFIED upstream',ident,path.name,rec['width'],rec['height'],flush=True)
        time.sleep(.1)
    (dest/'source-manifest.json').write_text(json.dumps({'character':ident,'repository':'microsoft/Microsoft-Rocketbox','recordedTreeSHA':TREE['sha'],'license':'MIT, Microsoft 2020; see ../../../CREDITS.md and ../../../licenses/ROCKETBOX-MIT.txt','loadedByCharacterLab':False,'maps':records},indent=2)+'\n')
