"""Local deterministic photographic preset extraction; supplied sources never modified."""
from pathlib import Path
from PIL import Image
from scipy import ndimage
import numpy as np, json, hashlib, shutil
root=Path(__file__).resolve().parents[1]; scene=root/'public/scenes/harbor'; out=scene/'time-presets'; out.mkdir(exist_ok=True)
original=np.asarray(Image.open(scene/'master.jpg').convert('RGB'))
day=np.asarray(Image.open(scene/'motion/harbor-boat.png').convert('RGBA')); alpha=day[:,:,3]; a=alpha.astype(float)/255
support=np.asarray(Image.open(scene/'motion/harbor-affected.png').convert('L'))>0
ring=ndimage.binary_dilation(support,iterations=8)&~support
# Structural edge registration in fixed architecture patches, excluding sky, water and boat.
patches=[(100,160,440,480),(490,210,940,490),(220,430,700,590)]
def edges(rgb):
 g=np.mean(rgb.astype(float),axis=2); return np.hypot(ndimage.sobel(g,axis=0),ndimage.sobel(g,axis=1))
def alignment(reference,target):
 e,f=edges(reference),edges(target); records=[]
 for x0,y0,x1,y1 in patches:
  p=e[y0:y1,x0:x1]; results=[]
  for dy in range(-3,4):
   for dx in range(-3,4):
    q=f[y0+dy:y1+dy,x0+dx:x1+dx]; c=float(np.corrcoef(p.ravel(),q.ravel())[0,1]);results.append((c,dx,dy))
  c,dx,dy=max(results);records.append({'patch':[x0,y0,x1,y1],'bestOffset':[dx,dy],'edgeCorrelation':round(c,5)})
 return records
records=[]
for name in ['sunny','golden_hour']:
 paths=[(Path.home()/'Downloads')/f'harbor_{name}_{suffix}.jpg' for suffix in ['master','boat_removed']]
 for p in paths: shutil.copy2(p,out/p.name)
 master,clean=[np.asarray(Image.open(p).convert('RGB')) for p in paths]
 assert master.shape==clean.shape==original.shape==(756,1344,3)
 correction=np.clip(np.median(master.astype(float)[ring]-clean.astype(float)[ring],axis=0),-12,12)
 clean=np.clip(clean.astype(float)+correction,0,255)
 background=master.copy();background[support]=np.rint(clean[support]).astype('uint8')
 ratio=np.clip((master.astype(float)+3)/(original.astype(float)+3),.03,2)
 fallback=day[:,:,:3].astype(float)*ratio
 unmatte=np.clip((master.astype(float)-(1-a[:,:,None])*clean)/np.maximum(a[:,:,None],.01),0,255)
 blend=np.clip((a-.1)/.5,0,1)[:,:,None]
 foreground=np.rint(fallback*(1-blend)+unmatte*blend).astype('uint8');foreground[a>=.995]=master[a>=.995]
 Image.fromarray(background).save(out/f'{name}-background.png');Image.fromarray(np.dstack([foreground,alpha])).save(out/f'{name}-boat.png')
 reconstructed=np.rint(foreground*a[:,:,None]+background*(1-a[:,:,None])).astype('uint8')
 partial=(a>.1)&(a<.995)
 record={'preset':name,'dimensions':[1344,756],'sourceHashes':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in paths},'masterAlignment':alignment(original,master),'plateAlignment':alignment(master,np.asarray(Image.open(paths[1]).convert('RGB'))),'localColorCorrection':correction.tolist(),'outsideSupportMaximumChange':int(np.abs(background.astype(int)-master.astype(int))[~support].max()),'opaqueBoatMaximumChange':int(np.abs(foreground.astype(int)-master.astype(int))[a>=.995].max()),'partialAlphaMeanRecompositionError':float(np.abs(reconstructed.astype(int)-master.astype(int))[partial].mean()),'alphaCorrection':'none: shared registered silhouette retained','guardPixels':2}
 records.append(record)
(out/'metadata.json').write_text(json.dumps(records,indent=2));print(json.dumps(records,indent=2))
