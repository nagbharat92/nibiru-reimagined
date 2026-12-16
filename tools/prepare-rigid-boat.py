"""05A: localized deterministic preparation from the three approved Flow exports.
No generative imagery, outpainting, extended assets or original map modifications.
"""
from pathlib import Path
from PIL import Image, ImageDraw
from scipy import ndimage
import numpy as np, json, hashlib, shutil
root=Path(__file__).resolve().parents[1]; scene=root/'public/scenes/harbor'; out=scene/'motion'; out.mkdir(exist_ok=True)
names=['harbor_day_boat.png','harbor_day_boat_removed.png','harbor_day_reassembled.png']
sources=[(Path.home()/'Downloads')/name for name in names]
master=np.asarray(Image.open(scene/'master.jpg').convert('RGB')); h,w=master.shape[:2]
boat=Image.open(sources[0]).convert('RGBA'); removed=Image.open(sources[1]).convert('RGB'); reassembled=Image.open(sources[2]).convert('RGB')
assert boat.size==removed.size==reassembled.size==(1200,675)
assert (w,h)==(1344,756)
# Uniform resizing; measured boat-only translation below, no perspective warp.
raw=np.asarray(boat.resize((w,h),Image.Resampling.LANCZOS));
# Boat-only registration against the original: measured opaque-RGB error minimum
# is (-11,-14) native pixels. The background reference remains globally fixed.
# Edge replication covers only existing clipped MASTER pixels, not outpainting.
Y0,X0=np.indices((h,w));flow=raw[np.clip(Y0+14,0,h-1),np.clip(X0+11,0,w-1)]; a=flow[:,:,3]/255.; ref=np.asarray(removed.resize((w,h),Image.Resampling.LANCZOS)).astype(float)
occupied=a>0; support=ndimage.binary_dilation(occupied,iterations=2)
ring=ndimage.binary_dilation(occupied,iterations=8)&~ndimage.binary_dilation(occupied,iterations=2)
correction=np.clip(np.median((master.astype(float)-ref)[ring],axis=0),-20,20)
ref=np.clip(ref+correction,0,255)
# No broad feather: fully replace occupied pixels and a two-source-pixel guard.
# Fractional-alpha boat edges use extracted foreground RGB, not contaminated master.
background=master.copy(); background[support]=np.rint(ref[support]).astype('uint8')
interior=np.clip((a-.94)/.055,0,1)[:,:,None]
foreground=np.rint(flow[:,:,:3]*(1-interior)+master*interior).astype('uint8')
layer=np.dstack([foreground,flow[:,:,3]])
Image.fromarray(background).save(out/'harbor-background.png')
Image.fromarray(layer).save(out/'harbor-boat.png')
Image.fromarray(np.uint8(support)*255).save(out/'harbor-affected.png')
# The original boat is no longer an occluder. Use nearest unaffected relative
# depth as an approximate revealed-background depth, never calibrated metres.
depth=np.asarray(Image.open(scene/'depth.jpg').convert('RGB')).copy()
depth_support=ndimage.binary_dilation(occupied,iterations=3)
indices=ndimage.distance_transform_edt(depth_support,return_distances=False,return_indices=True)
reconstructed_depth=depth[indices[0],indices[1]]
depth[depth_support]=reconstructed_depth[depth_support]
Image.fromarray(depth).save(out/'harbor-background-depth.png')
# Local water identity behind the clipped hull, excluding the diagonal dock.
water=np.asarray(Image.open(scene/'water-mask.png').convert('RGBA')).copy(); valid=water[:,:,0]>250
Y,X=np.indices((h,w)); water_side=(Y>510)&((X>1170)|(Y>650-.58*(X-930)))
new_water=support&water_side
valid|=new_water
D=ndimage.distance_transform_edt(np.pad(valid,1,constant_values=False))[1:-1,1:-1]
t=np.clip((D-1.5)/4.5,0,1); fade=t*t*(3-2*t)
packed=np.dstack([valid*255,np.rint(fade*255),np.floor(np.minimum(D,16)/16*255),np.full((h,w),255)]).astype('uint8')
local=ndimage.binary_dilation(new_water,iterations=17); water[local]=packed[local]
Image.fromarray(water).save(out/'harbor-background-water.png')
# Surface response should not retain the old boat silhouette. Only localized
# reconstructed water loses solid/puddle identity; dynamic impacts are 05B.
for filename in ['solid-surfaces.png','rain-surfaces.png']:
 data=np.asarray(Image.open(scene/filename).convert('RGBA')).copy();data[new_water,:3]=0
 Image.fromarray(data).save(out/('harbor-background-'+filename))
meta={'sources':[{'name':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}for p in sources],
 'preservedSources':{name:hashlib.sha256((scene/name).read_bytes()).hexdigest()for name in ['master.jpg','depth.jpg','water-mask.png','solid-surfaces.png','rain-surfaces.png','rain-exposure.png']},
 'scale':1.12,'boatTranslationNativePixels':[-11,-14],'backgroundTranslation':[0,0],'dimensions':[w,h],'affectedPixels':int(support.sum()),'guardPixels':2,
 'outsideAffectedMaximumRGBChange':int(np.abs(background.astype(int)-master.astype(int))[~support].max()),
 'backgroundColorOffset':correction.tolist(),'partialAlphaPixels':int(((a>0)&(a<1)).sum()),
 'originalMasterOpaquePixels':int((interior[:,:,0]>=1).sum()),'newWaterPixels':int(new_water.sum()),
 'waterCorrectionPixels':int(local.sum()),'alphaBounds':[int(np.where(occupied)[1].min()),int(np.where(occupied)[0].min()),w-1,h-1],
 'objectDepthEstimate':float(1-np.median(np.asarray(Image.open(scene/'depth.jpg').convert('L'))[(a>.99)&(Y>620)])/255),
 'reassembledUse':'inspection only; never a runtime environment','preparation':'original RGB in opaque boat; extracted RGB in fractional edges; localized removed-reference repair; originals untouched'}
(out/'metadata.json').write_text(json.dumps(meta,indent=2));print(json.dumps(meta,indent=2))
