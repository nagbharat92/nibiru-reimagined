from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json
p=Path(__file__).resolve().parents[1]/'evidence/water';root=p.parents[1]
packed=np.asarray(Image.open(root/'public/scenes/harbor/water-mask.png'));valid=packed[:,:,0]>128;active=packed[:,:,1]>0
original=np.asarray(Image.open(p/'verify-original.png').convert('RGB')).astype(int);fog=np.asarray(Image.open(p/'verify-fog-only.png').convert('RGB')).astype(int);assert original.shape==packed[:,:,:3].shape
results=[]
for name,base in [('verify-no-fog-',original),('verify-with-fog-',fog),('verify-stress-',original),('verify-strong-',original)]:
    for file in sorted(p.glob(name+'*.png')):
        if file.name.endswith('-preview.png'):continue
        a=np.asarray(Image.open(file).convert('RGB')).astype(int);delta=np.abs(a-base).mean(2)
        max_out=int(np.abs(a-base)[~valid].max());max_guard=int(np.abs(a-base)[~active].max())
        assert max_out==0,(file.name,'non-water changed',max_out)
        assert max_guard==0,(file.name,'inactive boundary changed',max_guard)
        results.append({'frame':file.name,'maximumNonWaterChange':max_out,'maximumInactiveBoundaryChange':max_guard,'meanWaterChangeRGB':float(delta[valid].mean()),'p95WaterChangeRGB':float(np.percentile(delta[valid],95))})
# Compare temporal states, not only source fidelity. The still texture must
# actually change in water while ropes, hull, supports and land remain exact.
for prefix in ['verify-no-fog-','verify-with-fog-','verify-stress-']:
    files=sorted(p.glob(prefix+'*.png'));a=np.asarray(Image.open(files[0]).convert('RGB')).astype(int);b=np.asarray(Image.open(files[-1]).convert('RGB')).astype(int);delta=np.abs(a-b).mean(2)
    assert delta[active].mean()>.1,prefix
    assert np.abs(a-b)[~valid].max()==0,prefix
    results.append({'sequence':prefix,'meanTemporalWaterChangeRGB':float(delta[valid].mean()),'nonWaterTemporalChange':0})
# Native browser frames, enlarged for foam and boundary review.
for name,box in {'foam-ropes':(820,630,1070,756),'under-pier':(475,635,850,756),'distant-water':(1120,485,1220,555)}.items():
    files=['verify-original.png','verify-no-fog-0.png','verify-no-fog-1.3.png','verify-no-fog-3.9.png'];tiles=[Image.open(p/f).convert('RGB').crop(box).resize(((box[2]-box[0])*3,(box[3]-box[1])*3)) for f in files];w,h=tiles[0].size
    canvas=Image.new('RGB',(w*4,h+24),'#24262a');draw=ImageDraw.Draw(canvas)
    for i,(im,label) in enumerate(zip(tiles,['Original','t = 0','t = 2 seconds','t = 6 seconds'])):canvas.paste(im,(w*i,24));draw.text((w*i+8,5),label,fill='white')
    canvas.save(p/('final-'+name+'-review.png'))
(p/'pixel-verification.json').write_text(json.dumps(results,indent=2));print('PASS',len(results),'pixel comparisons: zero non-water and inactive boundary changes, with real temporal water variation')
