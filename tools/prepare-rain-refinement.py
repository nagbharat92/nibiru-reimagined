"""Correct the supplied walking-surface identity; never alter source assets."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,hashlib,shutil
from scipy import ndimage
root=Path(__file__).resolve().parents[1];assets=root/'public/scenes/harbor';out=root/'evidence/rain/refinement';out.mkdir(parents=True,exist_ok=True)
source=(Path.home()/'Downloads'/'harbor_solid_surface_mask.jpg');master=Image.open(assets/'master.jpg').convert('RGB');assert Image.open(source).size==master.size==(1344,756)
shutil.copyfile(source,assets/source.name)
raw=np.asarray(Image.open(source).convert('L'))>=180
water=np.asarray(Image.open(root.parent/'harbor_water_mask.jpg').convert('L'))>80
puddle=np.asarray(Image.open(assets/'harbor_puddle_mask.jpg').convert('L'))>80
valid=raw & ~ndimage.binary_dilation(water|puddle,iterations=1)
# False white openings and diagonal structural members below the deck.
exclude=Image.new('L',master.size);d=ImageDraw.Draw(exclude)
d.polygon([(451,646),(767,667),(1100,532),(1344,530),(1344,756),(451,756)],fill=255)
valid &= np.asarray(exclude)==0
# Reviewed native cap-top edge: the generated mask also included the
# vertical pale stone face. Retain the horizontal ledge above that edge.
y,x=np.indices(valid.shape);cap_edge=np.interp(x,[0,90,198,253,455],[608,614,625,628,610])
valid &= ~((x<455)&(y>=cap_edge))
labels,n=ndimage.label(valid);sizes=np.bincount(labels.ravel());valid &= sizes[labels]>=6
# One-pixel inward guard protects photographic antialiasing on railing bars,
# lamp bases, dock posts and tread boundaries. No dilation onto objects.
valid=ndimage.distance_transform_edt(valid)>1
boundary=ndimage.distance_transform_edt(valid)
exposure=np.asarray(Image.open(assets/'rain-exposure.png')).copy()
# Reviewed exposed pale pavement and horizontal quay cap behind the railing.
# Correct exposure only inside the validated walking surface, never its bars.
foreground=Image.new('L',master.size);ImageDraw.Draw(foreground).polygon([(0,506),(395,508),(450,616),(185,660),(0,636)],fill=255)
corrected=valid & (np.asarray(foreground)>0)
exposure[:,:,0][corrected]=255
Image.fromarray(exposure).save(assets/'rain-exposure.png')
t=np.clip((boundary-.5)/1.5,0,1);fade=t*t*(3-2*t)
eligible=valid*exposure[:,:,0]/255
packed=np.stack([valid*255,np.round(eligible*fade*255),np.floor(np.minimum(boundary,16)/16*255),np.full(valid.shape,255)],axis=2).astype('uint8')
Image.fromarray(packed).save(assets/'solid-surfaces.png')
# RGB data channels must survive Canvas/image alpha premultiplication.
rain=np.asarray(Image.open(assets/'rain-surfaces.png')).copy();rain[:,:,3]=255
Image.fromarray(rain).save(assets/'rain-surfaces.png')
meta={'dimensions':list(master.size),'source':source.name,'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'rawPixels':int(raw.sum()),'correctedSolidPixels':int(valid.sum()),'eligiblePixels':int((packed[:,:,1]>0).sum()),'foregroundExposureCorrectedPixels':int(corrected.sum()),'channels':{'R':'safe solid walking-surface identity','G':'exposure-weighted inward eligible spatter/wetness','B':'distance to excluded geometry /16','A':'opaque'},'corrections':['subtract original water/puddle identities, dilated one native pixel','remove reviewed under-deck openings and diagonal supports','exclude reviewed vertical foreground stone cap face','remove isolated specks','one-pixel inward object guard','correct foreground pavement exposure only inside solid identity'],'sourceAssets':'unchanged'}
(assets/'solid-mask-metadata.json').write_text(json.dumps(meta,indent=2))
for name,mask in [('solid',valid),('eligible',packed[:,:,1]>0)]:
 a=np.asarray(master).copy();a[mask]=np.uint8(a[mask]*.5+np.array([30,190,215])*.5);Image.fromarray(a).save(out/(name+'-overlay.png'))
print(json.dumps(meta,indent=2))
