from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json
root=Path(__file__).resolve().parents[1];out=root/'evidence/rain'
water=np.asarray(Image.open(root/'public/scenes/harbor/water-mask.png'))
puddle=np.asarray(Image.open(root/'public/scenes/harbor/rain-surfaces.png'))
exposure=np.asarray(Image.open(root/'public/scenes/harbor/rain-exposure.png'))
ref=np.asarray(Image.open(out/'impact-reference.png').convert('RGB')).astype(int)
results=[]
for name,region in [('harbor',water),('puddle',puddle)]:
 valid=region[:,:,0]>128;active=region[:,:,1]>0;shelter=exposure[:,:,0]==0
 for file in sorted(out.glob(name+'-only-*.png')):
  image=np.asarray(Image.open(file).convert('RGB')).astype(int);diff=np.abs(image-ref)
  assert diff[~valid].max()==0,(name,file,'outside identity')
  assert diff[~active].max()==0,(name,file,'boundary fade')
  assert diff[shelter].max()==0,(name,file,'direct impacts in shelter')
  results.append({'frame':file.name,'outsideIdentityMax':0,'inactiveBoundaryMax':0,'shelteredMax':0,'changedPixels':int((diff.max(2)>0).sum())})
 assert max(r['changedPixels'] for r in results if r['frame'].startswith(name))>20,name+' impacts must be visible'
# Top-connected sky may receive airborne rain. Sheltered geometry cannot.
sheltered=(exposure[:,:,0]==0)&(exposure[:,:,1]==0)
for name in ['light','moderate','heavy']:
 a=np.asarray(Image.open(out/(name+'-0.png')).convert('RGB')).astype(int)
 b=np.asarray(Image.open(out/(name+'-5.png')).convert('RGB')).astype(int)
 diff=np.abs(a-b)
 assert diff[sheltered].max()==0,(name,'rain in sheltered geometry')
 assert (diff.max(2)>0).sum()>100,(name,'no live rain')
 results.append({'sequence':name,'shelteredTemporalChange':0,'changedPixels':int((diff.max(2)>0).sum())})
# Native temporal crops enlarged for optical and propagation review.
for name,box in [('water',(800,600,1060,756)),('puddle',(540,474,858,525)),('rain',(310,245,710,580))]:
 files=[('heavy-'+str(i)+'.png') for i in range(4)] if name=='rain' else [(('harbor' if name=='water' else 'puddle')+'-only-'+str(i)+'.png') for i in range(4)]
 tiles=[Image.open(out/f).convert('RGB').crop(box).resize(((box[2]-box[0])*3,(box[3]-box[1])*3)) for f in files];w,h=tiles[0].size
 canvas=Image.new('RGB',(w*2,(h+20)*2),'#24262a');draw=ImageDraw.Draw(canvas)
 for i,tile in enumerate(tiles):
  canvas.paste(tile,((i%2)*w,(i//2)*(h+20)+20));draw.text(((i%2)*w+4,(i//2)*(h+20)+3),files[i],fill='white')
 canvas.save(out/(name+'-review.png'))
(out/'pixel-verification.json').write_text(json.dumps(results,indent=2))
print('PASS',len(results),'native pixel comparisons: no mask/boundary leakage, no sheltered direct impacts, live rainfall and both surface systems')
