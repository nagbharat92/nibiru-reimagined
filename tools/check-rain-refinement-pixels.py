from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json
root=Path(__file__).resolve().parents[1];out=root/'evidence/rain/refinement'
water=np.asarray(Image.open(root/'public/scenes/harbor/water-mask.png'));puddle=np.asarray(Image.open(root/'public/scenes/harbor/rain-surfaces.png'));solid=np.asarray(Image.open(root/'public/scenes/harbor/solid-surfaces.png'));exposure=np.asarray(Image.open(root/'public/scenes/harbor/rain-exposure.png'))
base=np.asarray(Image.open(out/'isolated-reference.png').convert('RGB')).astype(int);results=[]
for name,region in [('harbor',water),('puddle',puddle),('spatter',solid)]:
 valid=region[:,:,0]>250;eligible=(region[:,:,1]>0)&(exposure[:,:,0]>3)
 changes=[]
 for file in sorted(out.glob(name+'-[0-9].png')):
  a=np.asarray(Image.open(file).convert('RGB')).astype(int);d=np.abs(a-base)
  assert d[~valid].max()==0,(name,file.name,'outside surface')
  assert d[~eligible].max()==0,(name,file.name,'sheltered/inactive')
  changed=int(np.count_nonzero(d.max(2)));changes.append(changed)
  results.append({'frame':file.name,'outsideSurfaceMax':0,'outsideEligibleMax':0,'changedPixels':changed,'maxChannelChange':int(d.max())})
 assert len(changes)==8 and min(changes)>100,(name,'inactive effect',changes)
 assert np.abs(np.asarray(Image.open(out/(name+'-0.png'))).astype(int)-np.asarray(Image.open(out/(name+'-7.png'))).astype(int)).max()>20,(name,'no travelling animation')
for name in ['harbor','puddle']:
 a=np.asarray(Image.open(out/(name+'-small.png'))).astype(int);b=np.asarray(Image.open(out/(name+'-large.png'))).astype(int);d=np.abs(a-b)
 assert np.count_nonzero(d.max(2))>100,(name,'size has no effect')
 results.append({'effect':name,'sizeChangedPixels':int(np.count_nonzero(d.max(2))),'maxSizeChange':int(d.max())})
a=np.asarray(Image.open(out/'wetness.png').convert('RGB')).astype(int);d=np.abs(a-base);eligible=solid[:,:,1]>0
assert d[~eligible].max()==0,'wetness changes excluded objects, water or puddles'
y,x=np.indices(eligible.shape);foreground=eligible&(x<410)&(y>510)&(y<635)
assert np.count_nonzero((d.max(2)>0)&foreground)>5000,'pale foreground wetness missing'
results.append({'effect':'wetness','excludedGeometryMax':0,'foregroundChangedPixels':int(np.count_nonzero((d.max(2)>0)&foreground))})
for name,box in [('harbor',(800,600,1060,756)),('puddle',(535,468,863,531)),('spatter',(280,478,690,652)),('fall-only',(310,370,495,490))]:
 files=[name+'-'+str(i)+'.png' for i in range(4)];tiles=[Image.open(out/f).convert('RGB').crop(box).resize(((box[2]-box[0])*4,(box[3]-box[1])*4)) for f in files];w,h=tiles[0].size
 c=Image.new('RGB',(w*2,(h+20)*2),'#24262a');draw=ImageDraw.Draw(c)
 for i,tile in enumerate(tiles):c.paste(tile,((i%2)*w,(i//2)*(h+20)+20));draw.text(((i%2)*w+4,(i//2)*(h+20)+3),files[i],fill='white')
 c.save(out/(name+'-review.png'))
(out/'pixel-verification.json').write_text(json.dumps(results,indent=2));print('PASS',len(results),'native comparisons: expressive live ripples/spatter, meaningful sizes, zero excluded/sheltered changes and foreground wetness')
