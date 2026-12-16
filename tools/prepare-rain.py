"""Registered, inward-only rain surfaces. Source JPEGs are preserved."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage
import hashlib,json,shutil
root=Path(__file__).resolve().parents[1];out=root/'public/scenes/harbor';evidence=root/'evidence/rain';evidence.mkdir(parents=True,exist_ok=True)
sources=[(Path.home()/'Downloads'/'harbor_puddle_mask.jpg'),(Path.home()/'Downloads'/'harbor_rain_exposure.jpg')]
master=Image.open(out/'master.jpg').convert('RGB');w,h=master.size
for src in sources:
 assert Image.open(src).size==(w,h)
 shutil.copyfile(src,out/src.name)
puddle=np.asarray(Image.open(sources[0]).convert('L'))>=180
puddle=ndimage.distance_transform_edt(puddle)>1
pd=ndimage.distance_transform_edt(puddle);t=np.clip((pd-1)/2.5,0,1);fade=t*t*(3-2*t)
exposure=np.asarray(Image.open(sources[1]).convert('L')).copy()
# Reviewed right-hand side of the dock: the supplied map erroneously blacks
# out all harbor water. Restrict the correction to existing water identity.
water=np.asarray(Image.open(out/'water-mask.png'))[:,:,0]>128
open_plane=Image.new('L',(w,h));ImageDraw.Draw(open_plane).polygon([(770,756),(810,702),(906,636),(1030,574),(1120,520),(1344,520),(1344,756)],fill=255)
exposed=water & (np.asarray(open_plane)>0)
# The distant strip beyond the pier/boat is open sky, not dock underside.
y,x=np.indices((h,w));exposed |= water & (y<550) & (x>1065)
exposure[exposed]=255
exposure[exposure<32]=0;exposure[exposure>247]=255
# Black sky permits airborne rain; black interiors/covered surfaces do not.
black=exposure<8;seed=np.zeros_like(black);seed[0,:]=black[0,:]
sky=ndimage.binary_propagation(seed,mask=black)
exposure_packed=np.stack([exposure,sky*255,np.zeros_like(exposure),np.full_like(exposure,255)],axis=2).astype('uint8')
Image.fromarray(exposure_packed).save(out/'rain-exposure.png')
# Conservative material response: only reviewed courtyard and deck planes.
# Exposure is not treated as reflectivity/material identity.
support=Image.new('L',(w,h));draw=ImageDraw.Draw(support)
draw.polygon([(366,498),(580,459),(751,465),(990,491),(445,638),(366,604)],fill=255)
draw.polygon([(466,626),(986,500),(1070,541),(768,634),(739,657)],fill=200)
wet=np.asarray(support,dtype=float)/255
wet=ndimage.gaussian_filter(wet,2)*np.asarray(Image.open(sources[1]).convert('L'))/255
wet[puddle|water]=0
packed=np.stack([puddle*255,np.round(fade*255),np.floor(np.minimum(pd,16)/16*255),np.round(wet*255)],axis=2).astype('uint8')
Image.fromarray(packed).save(out/'rain-surfaces.png')
meta={'dimensions':[w,h],'sources':[{ 'name':s.name,'sha256':hashlib.sha256(s.read_bytes()).hexdigest()} for s in sources],'puddlePixels':int(puddle.sum()),'correctedOpenWaterPixels':int(exposed.sum()),'channels':{'R':'inward-only puddle identity','G':'puddle fade','B':'puddle boundary distance /16','A':'conservative reviewed pavement/deck wetness support'},'exposure':'R direct rainfall; black sheltered, gray proportional. G top-connected black sky, for airborne rain only','correction':'Open-water wedge right of dock and distant water behind boat, intersected with approved water mask; underside unchanged'}
(out/'rain-mask-metadata.json').write_text(json.dumps(meta,indent=2))
a=np.asarray(master).copy();a[puddle]=np.uint8(a[puddle]*.45+np.array([35,175,220])*.55);Image.fromarray(a).save(evidence/'puddle-overlay.png')
a=np.asarray(master).copy();a[water]=np.uint8(a[water]*.45+np.stack([exposure[water],exposure[water],np.full(exposure[water].shape,255)],1)*.55);Image.fromarray(a).save(evidence/'corrected-exposure-water.png')
print(json.dumps(meta,indent=2))
