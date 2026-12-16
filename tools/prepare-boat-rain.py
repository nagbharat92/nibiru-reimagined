"""Conservative registered boat rain masks from existing artwork only.
R solid identity, G landing response, B wetness eligibility, A original coverage.
No moving normal buffer. Polygons are reviewed in the original camera frame.
"""
from pathlib import Path
from PIL import Image,ImageDraw
from scipy import ndimage
import numpy as np,json
root=Path(__file__).resolve().parents[1];p=root/'public/scenes/harbor/motion'
a=np.asarray(Image.open(p/'harbor-boat.png').convert('RGBA'))[:,:,3]
n=np.asarray(Image.open(root/'public/scenes/harbor/materials/harbor_normal_1344x756.png').convert('RGB')).astype(float)/127.5-1
shape=a.shape
def regions(polys):
 im=Image.new('L',(1344,756));d=ImageDraw.Draw(im)
 for poly in polys:d.polygon(poly,fill=255)
 return np.asarray(im)>0
# Exposed foredeck; avoid bucket, winch, supports, cabin and under-roof floor.
deck=regions([[(1091,629),(1113,619),(1141,625),(1150,635),(1126,642)],[(1148,627),(1174,620),(1235,630),(1230,643),(1187,649),(1148,642)],[(1045,638),(1060,632),(1083,637),(1074,643)]])
roof=regions([[(1210,458),(1250,451),(1292,455),(1343,462),(1343,475),(1292,465),(1250,461),(1213,469)]])
rails=regions([[(1039,623),(1045,619),(1058,625),(1065,631),(1058,634)],[(1261,640),(1292,633),(1343,620),(1343,624),(1294,638),(1263,644)]])
# Estimated normals are only a conservative veto, not certified geometry.
landing=(deck|roof|rails)&(a>250)&(n[:,:,1]>.32)&(n[:,:,2]>-.2)
# Equipment and vertical supports crossing the reviewed planes.
exclude=regions([[(1065,580),(1094,580),(1090,635),(1065,636)],[(1124,573),(1142,573),(1144,630),(1120,628)],[(1248,566),(1281,566),(1284,643),(1248,644)],[(1290,600),(1327,600),(1329,631),(1288,634)]])
landing &= ~exclude
D=ndimage.distance_transform_edt(landing);response=np.clip(D/1.5,0,1)
# Exposed vertical hull/cabin can be wet, independently from splash landing.
Y,X=np.indices(shape);exposure=(a>0).astype(float)*.72
shelter=regions([[(1208,480),(1343,480),(1343,600),(1220,600)],[(1094,562),(1210,558),(1238,615),(1100,617)]])
exposure[shelter]=.12;exposure[landing]=1
solid=np.zeros((*shape,4),dtype='uint8');solid[:,:,0]=255*(a>0);solid[:,:,1]=np.rint(response*255);solid[:,:,2]=np.rint(exposure*255);solid[:,:,3]=a
exp=np.zeros_like(solid);exp[:,:,:3]=np.rint(exposure[:,:,None]*255);exp[:,:,3]=a
Image.fromarray(solid).save(p/'harbor-boat-solid.png');Image.fromarray(exp).save(p/'harbor-boat-exposure.png')
meta={'dimensions':[1344,756],'landingPixels':int(landing.sum()),'roofPixels':int((landing&roof).sum()),'deckPixels':int((landing&deck).sum()),'railPixels':int((landing&rails).sum()),'semantics':{'R':'solid identity','G':'landing response','B':'wetness eligibility','A':'original boat alpha'},'source':'reviewed original photographic regions with estimated-normal veto; no generated assets'}
(p/'boat-rain-mask-metadata.json').write_text(json.dumps(meta,indent=2));print(json.dumps(meta))
# Review overlay uses original RGB and the masks without touching artwork.
im=np.asarray(Image.open(p/'harbor-boat.png').convert('RGBA')).copy();rgb=im[:,:,:3].astype(float);rgb[landing]=rgb[landing]*.35+np.array([50,220,160])*.65;im[:,:,:3]=rgb.astype('uint8')
Image.fromarray(im).save(root/'evidence/boat-rain-correction/landing-review.png')
