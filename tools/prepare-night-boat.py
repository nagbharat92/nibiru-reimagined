"""05B deterministic local night preparation. No generated assets or source writes."""
from pathlib import Path
from PIL import Image
from scipy import ndimage
import numpy as np,json,hashlib
root=Path(__file__).resolve().parents[1];scene=root/'public/scenes/harbor';out=scene/'motion'
alpha=np.asarray(Image.open(out/'harbor-boat.png').convert('RGBA'))[:,:,3];a=alpha.astype(float)/255
support=np.asarray(Image.open(out/'harbor-affected.png').convert('L'))>0
ring=ndimage.binary_dilation(support,iterations=8)&~support
rgb=[];backgrounds=[];records=[]
for state in ['off','on']:
 source=scene/f'harbor_night_all_{state}.jpg';plate=(Path.home()/'Downloads')/f'harbor_night_boat_removed_all_{state}.jpg'
 master=np.asarray(Image.open(source).convert('RGB'));clean=np.asarray(Image.open(plate).convert('RGB'))
 assert master.shape==clean.shape==(756,1344,3)
 correction=np.clip(np.median(master.astype(float)[ring]-clean.astype(float)[ring],axis=0),-12,12)
 clean=np.clip(clean.astype(float)+correction,0,255);background=master.copy();background[support]=np.rint(clean[support]).astype('uint8')
 # Matting inversion removes photographed background from semi-transparent rigging.
 # Keep original opaque interior exactly; use scaled day foreground for tiny alpha.
 day=np.asarray(Image.open(out/'harbor-boat.png').convert('RGBA'))[:,:,:3].astype(float)
 daymaster=np.asarray(Image.open(scene/'master.jpg').convert('RGB')).astype(float)
 ratio=np.clip((master.astype(float)+3)/(daymaster+3),.03,1.4)
 fallback=day*ratio
 unmatte=np.clip((master.astype(float)-(1-a[:,:,None])*clean)/np.maximum(a[:,:,None],.01),0,255)
 blend=np.clip((a-.1)/.5,0,1)[:,:,None];foreground=np.rint(fallback*(1-blend)+unmatte*blend).astype('uint8');foreground[a>=.995]=master[a>=.995]
 layer=np.dstack([foreground,alpha]);rgb.append(foreground);backgrounds.append(background)
 Image.fromarray(layer).save(out/f'harbor-boat-night-{state}.png');Image.fromarray(background).save(out/f'harbor-background-night-{state}.png')
 records.append({'state':state,'dimensions':[1344,756],'translation':[0,0],'colorCorrection':correction.tolist(),'sourceSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'plateSHA256':hashlib.sha256(plate.read_bytes()).hexdigest(),'outsideAffectedMaximumRGBChange':int(np.abs(background.astype(int)-master.astype(int))[~support].max()),'opaqueInteriorMaximumRGBChange':int(np.abs(foreground.astype(int)-master.astype(int))[a>=.995].max())})
def linear(v):
 v=v/255.;return np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)
def encode(v):return np.rint(np.clip(np.where(v<=.0031308,v*12.92,1.055*np.maximum(v,0)**(1/2.4)-.055),0,1)*255).astype('uint8')
def delta(off,on):
 v=linear(on.astype(float))-linear(off.astype(float));positive=np.maximum(v,0);weights=np.array([.2126,.7152,.0722]);validity=np.clip((v*weights).sum(2)/np.maximum(1e-9,(positive*weights).sum(2)),0,1);return encode(positive*validity[:,:,None])
Image.fromarray(np.concatenate([np.dstack([rgb[0],alpha]),np.dstack([delta(*rgb),alpha])],axis=1)).save(out/'harbor-boat-night-atlas.png')
Image.fromarray(np.concatenate([backgrounds[0],delta(*backgrounds)],axis=1)).save(out/'harbor-background-night-atlas.png')
meta={'sources':records,'alpha':'existing registered daytime boat alpha, no night shift required by silhouette inspection','affectedPixels':int(support.sum()),'preparation':'local clean-plate repair; original opaque boat pixels; fractional-alpha unmatting; positive linear-light contribution with signed validity'}
(out/'night-metadata.json').write_text(json.dumps(meta,indent=2));print(json.dumps(meta,indent=2))

# Remove every stationary boat material imprint, not only its waterline.
indices=ndimage.distance_transform_edt(support,return_distances=False,return_indices=True)
water=np.asarray(Image.open(out/'harbor-background-water.png').convert('RGBA'))
for name in ['solid-surfaces','rain-surfaces','rain-exposure']:
 original=np.asarray(Image.open(scene/(name+'.png')).convert('RGBA')).copy();corrected=original.copy();nearest=original[indices[0],indices[1]];corrected[support]=nearest[support]
 if name!='rain-exposure':corrected[support&(water[:,:,0]>250),:3]=0
 Image.fromarray(corrected).save(out/('harbor-background-'+name+'-integrated.png'))

# Keep the reviewed landing/exposure semantics when rebuilding local night assets.
import runpy
runpy.run_path(str(root/'tools/prepare-boat-rain.py'),run_name='__main__')
