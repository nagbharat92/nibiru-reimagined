from pathlib import Path
from PIL import Image
import numpy as np, cv2, json, hashlib
from scipy.optimize import least_squares
root=Path('public/cursors');source=root/'source';out=root/'runtime';out.mkdir(parents=True,exist_ok=True)
images=[];audit={}
for name in ['walkable','non_walkable']:
 path=source/f'cursor_{name}.png';a=np.array(Image.open(path).convert('RGBA'))
 count,labels,stats,_=cv2.connectedComponentsWithStats((a[:,:,3]>0).astype(np.uint8),8)
 largest=1+int(np.argmax(stats[1:,cv2.CC_STAT_AREA]));keep=labels==largest
 removed=int(((a[:,:,3]>0)&~keep).sum());a[~keep]=0
 m=(a[:,:,3]>=64).astype(np.uint8);contours,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);contour=max(contours,key=cv2.contourArea)[:,0,:].astype(float)
 total=contour.sum(axis=1);tip=contour[total<=total.min()+1].mean(axis=0)
 # Fit the existing outer compass rim, excluding arrowhead and handle sectors.
 center0=np.array([1024.,1038.]);delta=contour-center0;distance=np.linalg.norm(delta,axis=1);angle=np.degrees(np.arctan2(delta[:,1],delta[:,0]));pts=contour[(distance>590)&(distance<740)&~((angle<-80)&(angle>-180))&~((angle>15)&(angle<80))]
 fit=least_squares(lambda v:np.linalg.norm(pts-v[:2],axis=1)-v[2],[1024,1038,670],loss='soft_l1',f_scale=2).x
 images.append({'name':name,'rgba':a,'tip':tip,'center':fit[:2],'radius':fit[2]})
 audit[name]={'sourceSHA256':hashlib.sha256(path.read_bytes()).hexdigest(),'removedDisconnectedPixels':removed,'tipSource':tip.tolist(),'rimCenterSource':fit[:2].tolist(),'rimRadiusSource':float(fit[2]),'greenFringePixels':int(((a[:,:,1].astype(int)-np.maximum(a[:,:,0],a[:,:,2])>25)&(a[:,:,3]>0)&(a[:,:,3]<255)).sum())}
reference=images[0];v0=reference['center']-reference['tip'];transformedBounds=[]
for im in images:
 v=im['center']-im['tip'];scale=np.linalg.norm(v0)/np.linalg.norm(v);rotation=np.arctan2(v0[1],v0[0])-np.arctan2(v[1],v[0]);c,s=np.cos(rotation),np.sin(rotation);linear=scale*np.array([[c,-s],[s,c]]);translation=reference['tip']-linear@im['tip'];im['linear']=linear;im['translation']=translation
 ys,xs=np.nonzero(im['rgba'][:,:,3]>0);points=np.stack([xs,ys],axis=1)@linear.T+translation;transformedBounds.append([points.min(axis=0),points.max(axis=0)])
 audit[im['name']].update({'scaleToReference':float(scale),'rotationDegrees':float(np.degrees(rotation)),'registeredTip':(linear@im['tip']+translation).tolist(),'registeredCenter':(linear@im['center']+translation).tolist()})
low=np.min(np.array([b[0] for b in transformedBounds]),axis=0);high=np.max(np.array([b[1] for b in transformedBounds]),axis=0);size=160;padding=8;factor=(size-padding*2)/max(high-low);offset=np.array([padding,padding])+(max(high-low)-(high-low))*factor*.5-low*factor
hotspot=reference['tip']*factor+offset
for im in images:
 a=im['rgba'].astype(np.float32)/255;alpha=a[:,:,3:4];premultiplied=np.concatenate([a[:,:,:3]*alpha,alpha],axis=2)
 matrix=np.column_stack([im['linear']*factor,im['translation']*factor+offset]).astype(np.float32)
 warped=cv2.warpAffine(premultiplied,matrix,(size,size),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
 alpha=np.clip(warped[:,:,3:4],0,1);rgb=np.clip(warped[:,:,:3],0,alpha)/np.maximum(alpha,1e-7);rgba=np.concatenate([rgb,alpha],axis=2);rgba=np.round(rgba*255).astype(np.uint8);rgba[rgba[:,:,3]==0]=0
 Image.fromarray(rgba).save(out/f'cursor_{im["name"]}.png',optimize=True)
 audit[im['name']]['runtimeRimCenter']=(reference['center']*factor+offset).tolist()
audit['runtime']={'canvasSize':size,'hotspot':hotspot.tolist(),'hotspotAt40CSSPixels':[round(float(v)*40/size) for v in hotspot],'commonBounds':[low.tolist(),high.tolist()],'alphaProcessing':'Largest connected alpha component; original antialiasing retained; premultiplied similarity resampling'}
Path('evidence/feedback-corrections/cursor-preparation.json').write_text(json.dumps(audit,indent=2));Path('src/public-cursor-assets.js').write_text('// Registered runtime versions of the supplied approved exports. Source PNGs remain untouched.\nexport const cursorAssets='+json.dumps({'walkable':'/public/cursors/runtime/cursor_walkable.png','nonWalkable':'/public/cursors/runtime/cursor_non_walkable.png','canvasSize':size,'hotspot':hotspot.tolist()})+';\n')
print(json.dumps(audit,indent=2))
