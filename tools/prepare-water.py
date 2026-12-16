"""Conservative derived-mask cleanup; master/depth/supplied JPEG are read-only."""
from pathlib import Path
from PIL import Image
from scipy import ndimage
import numpy as np,json,hashlib
root=Path(__file__).resolve().parents[1];source=root.parent/'harbor_water_mask.jpg';out=root/'public/scenes/harbor'
master=Image.open(out/'master.jpg').convert('RGB');mask=Image.open(source).convert('L')
assert mask.size==master.size==(1344,756),'Mask must be registered to original source pixels'
raw=np.asarray(mask)>=180;labels,n=ndimage.label(raw);sizes=np.bincount(labels.ravel());boxes=ndimage.find_objects(labels);valid=raw.copy();removed=[]
for i,box in enumerate(boxes,1):
    if not box:continue
    # Reviewed false positives are the thin quay/stone cap strips above true
    # far water. Keep all the meaningful islands behind the boat and pier.
    quay_false_positive=box[0].start<499 and box[0].stop<=501
    if quay_false_positive or sizes[i]<8:
        valid[labels==i]=False;removed.append({'pixels':int(sizes[i]),'box':[box[1].start,box[0].start,box[1].stop,box[0].stop],'reason':'quay-cap false positive' if quay_false_positive else 'isolated subpixel-size speck'})
# One native pixel inside the verified segmentation protects thin ropes and
# photographic antialiasing at object boundaries. Never expand onto land.
valid=ndimage.distance_transform_edt(valid)>1.0
distance=ndimage.distance_transform_edt(np.pad(valid,1,constant_values=False))[1:-1,1:-1]
t=np.clip((distance-1.5)/4.5,0,1);fade=t*t*(3-2*t)
packed=np.zeros((*valid.shape,4),dtype=np.uint8);packed[:,:,0]=valid*255;packed[:,:,1]=np.round(fade*255).astype('uint8');packed[:,:,2]=np.floor(np.minimum(distance,16)/16*255).astype('uint8');packed[:,:,3]=255
Image.fromarray(packed,'RGBA').save(out/'water-mask.png')
meta={'source':source.name,'sourceSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'width':1344,'height':756,'sourceWhitePixels':int(raw.sum()),'safeCoveragePixels':int(valid.sum()),'activePixels':int((fade>0).sum()),'removedComponents':removed,'boundaryGuardSourcePixels':1,'fadeDistanceSourcePixels':[1.5,6],'distanceEncodingSourcePixels':16,'channels':{'R':'corrected safe binary water coverage','G':'inward-only smooth animation weight','B':'distance to nearest excluded pixel / 16, rounded down','A':'opaque'},'imageChanges':'No source image, depth or supplied JPEG modified'}
(out/'water-mask-metadata.json').write_text(json.dumps(meta,indent=2));print(json.dumps(meta,indent=2))
evidence=root/'evidence/water';evidence.mkdir(parents=True,exist_ok=True);rgb=np.asarray(master).copy();rgb[valid]=(rgb[valid]*.55+np.array([40,180,220])*.45).astype('uint8');Image.fromarray(rgb).save(evidence/'prepared-overlay.png');Image.fromarray(np.uint8(valid)*255).save(evidence/'safe-coverage.png')
