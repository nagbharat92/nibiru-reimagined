#!/usr/bin/env python3
"""Offline registered photographic spatial preparation. No visible reconstruction.
Uses supplied material masks only as candidates, robust inverse-depth fitting,
gravity-aligned plane RANSAC and conservative mask-constrained support meshing.
All world dimensions are scene-relative; unsupported elevation links are rejected.
"""
import argparse, hashlib, json, math, resource, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1]

def prepare(scene, overrides=None):
 start=time.perf_counter();out=scene/'spatial';out.mkdir(exist_ok=True)
 master=Image.open(scene/'master.jpg').convert('RGB');rgb=np.asarray(master,dtype=np.float32)/255;W,H=master.size;aspect=W/H
 gray=np.asarray(Image.open(scene/'depth.jpg').convert('L'),dtype=np.float32)/255
 def mask(name):return np.asarray(Image.open(scene/name).convert('RGB'))[:,:,0]>127
 solid=mask('solid-surfaces.png');water=mask('water-mask.png');rain=mask('rain-surfaces.png')
 config={'fov':50.,'horizon':.55,'roll':0.,'height':1.};calibration=None
 calibration_path=ROOT/'evidence/spatial/camera-calibration.json'
 if scene.name=='harbor' and calibration_path.exists():
  calibration=json.loads(calibration_path.read_text());config.update(fov=calibration['camera']['vfov_deg'],horizon=calibration['horizon']['mean_rel'],roll=calibration['gravity']['roll_deg'])
 if overrides and 'camera' in overrides:
  calibration=overrides;config.update(fov=calibration['camera']['vfov_deg'],horizon=calibration['horizon']['mean_rel'],roll=calibration['gravity']['roll_deg'])
 else:config.update(overrides or {})
 if not calibration and not overrides:raise ValueError('Supply a calibrated camera JSON or explicit uncertain camera parameters for this scene.')
 fov=config['fov'];horizon=config['horizon'];height=config['height'];pitch=math.atan((.5-horizon)*2*math.tan(math.radians(fov)/2));roll=math.radians(config['roll']);t=2*math.tan(math.radians(fov)/2)
 yy,xx=np.indices((H,W),dtype=np.float32);u=(xx+.5)/W;v=(yy+.5)/H
 # Camera rays inverse-roll before inverse pitch.
 cx=(u-.5)*aspect*t;cy=(.5-v)*t;rx=math.cos(roll)*cx+math.sin(roll)*cy;ry=-math.sin(roll)*cx+math.cos(roll)*cy
 ray_y=math.cos(pitch)*ry-math.sin(pitch);ray_z=math.sin(pitch)*ry+math.cos(pitch)
 labels,count=ndimage.label(solid,np.ones((3,3)));candidates=[]
 for i in range(1,count+1):
  m=labels==i;y,x=np.where(m)
  if len(x)<800:continue
  if np.ptp(x)>=80 and np.ptp(y)>=24 and y.max()>H*.65:candidates.append((len(x),i))
 if not candidates:raise ValueError('No broad lower material region with positive ground evidence.')
 candidates.sort(reverse=True);anchor=labels==candidates[0][1]
 fitmask=anchor&(v>.65)&(v<.96)&~water
 ids=np.flatnonzero(fitmask)[::3];d=gray.ravel()[ids];target=(-ray_y/height).ravel()[ids]
 # Deterministic RANSAC of inverse-depth affine parameters against horizontal
 # support-ray constraints, not a hand-picked grayscale-to-meters mapping.
 rng=np.random.default_rng(606);best=None
 for _ in range(500):
  i,j=rng.choice(len(ids),2,replace=False)
  if abs(d[i]-d[j])<.04:continue
  a=(target[i]-target[j])/(d[i]-d[j]);b=target[i]-a*d[i]
  if a<=0 or a+b<=.001:continue
  err=abs(a*d+b-target);inliers=err<.012
  score=inliers.sum()
  if best is None or score>best[0]:best=(score,inliers,a,b)
 if best is None:raise ValueError('Existing inverse depth fails a positive support-plane fit.')
 inliers=best[1];a,b=np.linalg.lstsq(np.stack([d[inliers],np.ones(inliers.sum())],axis=1),target[inliers],rcond=None)[0]
 inv=a*gray+b;valid=inv>.001;depth=np.where(valid,1/np.maximum(inv,.001),0).astype(np.float32)
 world=np.stack([rx*depth,height+ray_y*depth,ray_z*depth],axis=-1)
 # Smoothed depth is used only for normals; photographic occlusion retains
 # nearest-sampled numerical depth and original discontinuities.
 smooth=ndimage.median_filter(depth,size=5);points=np.stack([rx*smooth,height+ray_y*smooth,ray_z*smooth],axis=-1)
 dx=np.gradient(points,axis=1);dy=np.gradient(points,axis=0);normal=np.cross(dx,dy);normal/=np.maximum(np.linalg.norm(normal,axis=-1,keepdims=True),1e-8)
 horizontal=abs(normal[:,:,1])>math.cos(math.radians(45))
 regions=[];accepted=np.zeros((H,W),bool);plane_masks=[];rejected=[]
 for _,i in candidates:
  m=(labels==i)&~water&valid;vals=world[:,:,1][m];sample=vals[::4];best_y=None
  # Gravity-aligned RANSAC plane: normal is constrained by calibrated gravity.
  for y0 in rng.choice(sample,min(250,len(sample)),replace=False):
   hit=abs(sample-y0)<.085;score=hit.sum()
   if best_y is None or score>best_y[0]:best_y=(score,y0)
  med=float(np.median(sample[abs(sample-best_y[1])<.085]));support=m&(abs(world[:,:,1]-med)<.10)&horizontal
  # Bridge at most tiny material-mask seams, never water, source boundaries,
  # or vertical occluders. No binary-fill-holes operation is allowed.
  support=ndimage.binary_closing(support,np.ones((3,3)))&m&(abs(world[:,:,1]-med)<.12)
  # Recover edge-adjacent plane inliers where depth normals are noisy, only
  # within the original positive material component and fitted height band.
  support=ndimage.binary_dilation(support,iterations=8)&m&(abs(world[:,:,1]-med)<.12)
  fraction=float(support.sum()/m.sum());y,x=np.where(support)
  if len(x)<500 or fraction<.25 or abs(med)>.35:
   rejected.append({'component':i,'reason':'insufficient horizontal plane evidence','fraction':fraction});continue
  plane_masks.append((i,support,med));accepted|=support
  regions.append({'id':f'support-{i}','componentIndex':i,'medianWorldY':med,'areaPixels':int(support.sum()),'inlierFraction':fraction,'depthMedianResidual':float(np.median(abs(world[:,:,1][support]-med))),'bbox':[int(x.min()),int(y.min()),int(x.max()),int(y.max())],'sourceEvidence':['solid material candidate','gravity-aligned numerical depth plane','local support normals','water rejection'],'connections':[]})
 # Plane estimates closer than their 0.085-unit RANSAC uncertainty are
 # one elevation cluster, not fabricated steps. Keep distinct clusters unlinked.
 clusters=[]
 for j,(i,m,med) in enumerate(plane_masks):
  cluster=next((c for c in clusters if abs(c['height']-med)<.085),None)
  if cluster is None:clusters.append({'height':med,'members':[j]})
  else:cluster['members'].append(j)
 for cluster in clusters:
  owner=max(cluster['members'],key=lambda j:plane_masks[j][1].sum());level=plane_masks[owner][2]
  for j in cluster['members']:
   i,m,med=plane_masks[j];plane_masks[j]=(i,m,level);regions[j]['estimatedHeightBeforeClustering']=med;regions[j]['medianWorldY']=level;regions[j]['elevationCluster']=clusters.index(cluster)
 # Separate vertical photographic occluders from their ground footprint.
 # Detect long high-inverse-depth shafts automatically, then require solid
 # receiving surfaces on BOTH sides. Only occluded support between those
 # same-height surfaces is recovered; the inferred base remains an obstacle.
 vertical=(gray[int(H*.2):int(H*.65)]>.9).mean(axis=0)>.65
 shafts,nshaft=ndimage.label(vertical);proxies=[];holdout=np.zeros((H,W),bool)
 for shaft in range(1,nshaft+1):
  cols=np.where(shafts==shaft)[0];lo,hi=int(cols.min()),int(cols.max())
  if not 5<=hi-lo<=45:continue
  left=max(0,lo-6);right=min(W-1,hi+6)
  rows=np.where(solid[:,left]&solid[:,right]&~water[:,left]&~water[:,right])[0]
  rows=rows[rows>H*.65]
  if len(rows)<8:continue
  base=int(rows.max());center=(lo+hi)//2
  owners=[j for j,(_,m,_) in enumerate(plane_masks) if m[:,max(0,lo-25):min(W,hi+26)].any()]
  if not owners:continue
  owner=max(owners,key=lambda j:plane_masks[j][1].sum());component,m,med=plane_masks[owner]
  base_z=(med-height)/ray_y[base,center]
  shaftmask=(gray>.9)&(xx>=lo-3)&(xx<=hi+3)&(yy<=base)
  # The timber base broadens below the narrow shaft. Warm timber chroma
  # plus the registered near-depth ridge supports conservative edge recovery.
  timber=((rgb[:,:,0]-rgb[:,:,1])>12/255)&((rgb[:,:,1]-rgb[:,:,2])>12/255)
  shaftmask|=timber&(gray>.9)&(xx>=lo-14)&(xx<=hi+24)&(yy>H*.65)&(yy<=base)
  holdout|=shaftmask
  recovered=0
  for row in range(int(H*.62),base):
   lefts=np.where(accepted[row,max(0,lo-24):lo+1])[0];rights=np.where(accepted[row,hi:min(W,hi+25)])[0]
   if not len(lefts) or not len(rights):continue
   x0=max(0,lo-24)+int(lefts.max());x1=hi+int(rights.min())
   if x1-x0>70 or water[row,x0:x1+1].any():continue
   # Below the shaft, reserve a world-space footprint plus actor clearance.
   z=(med-height)/ray_y[row,center]
   if abs(ray_z[row,center]*z-ray_z[base,center]*base_z)<.13:continue
   m[row,x0:x1+1]=True;accepted[row,x0:x1+1]=True;recovered+=x1-x0+1
  proxies.append({'type':'automatic vertical depth holdout','sourceColumns':[lo,hi],'inferredBasePixel':[center,base],'cameraZ':float(base_z),'maskPixels':int(shaftmask.sum()),'recoveredSupportPixels':recovered,'uncertainty':'Base inferred from last bilateral solid support row; no metric or pixel-exact footprint truth.'})
 # Derive nearest reliable support depth under accepted surfaces. This preserves
 # the fitted photographic depth outside support, and repairs noisy ground only.
 support_depth=depth.copy()
 for _,m,med in plane_masks:support_depth[m]=(med-height)/ray_y[m]
 for proxy in proxies:
  lo,hi=proxy['sourceColumns'];base=proxy['inferredBasePixel'][1]
  pm=holdout&(xx>=lo-14)&(xx<=hi+24)&(yy<=base)
  support_depth[pm]=proxy['cameraZ']
 Image.fromarray((holdout*255).astype(np.uint8)).save(out/'foreground-holdout.png')
 vertices=[];uvs=[];triangles=[];index={};step=4
 for (i,m,med),region in zip(plane_masks,regions):
  y,x=np.where(m);region['areaPixels']=int(m.sum());region['bbox']=[int(x.min()),int(y.min()),int(x.max()),int(y.max())];before=len(triangles)
  def vertex(px,py):
   key=(px,py,i)
   if key not in index:
    z=(med-height)/ray_y[py,px];index[key]=len(vertices);vertices.append([float(rx[py,px]*z),med,float(ray_z[py,px]*z)]);uvs.append([float(u[py,px]),float(v[py,px])])
   return index[key]
  for py in range(int(y.min())//step*step,int(y.max())-step,step):
   for px in range(int(x.min())//step*step,int(x.max())-step,step):
    if not m[py:py+step+1,px:px+step+1].all():continue
    q=[vertex(px,py),vertex(px+step,py),vertex(px+step,py+step),vertex(px,py+step)];triangles.extend([[q[0],q[1],q[2]],[q[0],q[2],q[3]]])
  region['triangleCount']=len(triangles)-before
 # Obstacle boundaries are actual unmeshed holes. Record connected rejected
 # material near accepted support without falsely labelling every seam a pole.
 near=ndimage.binary_dilation(accepted,iterations=8);blocked=solid&~accepted&near
 obs,n=ndimage.label(blocked);obstacles=[]
 for i in range(1,n+1):
  y,x=np.where(obs==i)
  if len(x)<30:continue
  obstacles.append({'id':f'blocked-{i}','sourceBBox':[int(x.min()),int(y.min()),int(x.max()),int(y.max())],'sourceArea':len(x),'type':'unaccepted material boundary','note':'Already excluded from support triangles; not an invented volume.'})
 support_depth.astype('<f4').tofile(out/'depth.f32.bin');
 positive=support_depth[support_depth>0];lo,hi=np.percentile(positive,[2,98]);depth_preview=np.where(support_depth>0,1-np.clip((np.log(np.maximum(support_depth,lo))-math.log(lo))/(math.log(hi)-math.log(lo)),0,1),0);Image.fromarray((depth_preview*255).astype(np.uint8)).save(out/'depth-preview.png');Image.fromarray((accepted*255).astype(np.uint8)).save(out/'walkable.png');Image.fromarray((blocked*255).astype(np.uint8)).save(out/'blocked.png')
 preview=master.convert('RGBA');overlay=np.zeros((H,W,4),np.uint8);overlay[accepted]=[65,215,150,105];overlay[blocked]=[240,92,82,110];preview=Image.alpha_composite(preview,Image.fromarray(overlay));preview.save(out/'preview.png')
 duration=time.perf_counter()-start;camera={**config,'aspect':aspect,'pitch':pitch,'scale':1,'intrinsics':{'fx':H/t,'fy':H/t,'cx':W/2,'cy':H/2},'estimation':'GeoCalib automatic pinhole/gravity estimate, low confidence; no metric truth.' if calibration else 'Explicit camera parameters or existing uncertain prior; not automatic calibration.', 'uncertainty':calibration['uncertainty'] if calibration else {},'confidence':calibration['confidence'] if calibration else {},'provenance':calibration['repo'] if calibration else {}}
 fit={'a':float(a),'b':float(b),'method':'500 deterministic RANSAC inverse-depth pairs; least-squares inlier refinement','anchorComponent':candidates[0][1],'inlierFraction':float(inliers.mean()),'medianInverseResidual':float(np.median(abs(a*d+b-target))),'metric':False}
 info={'file':'depth.f32.bin','width':W,'height':H,'format':'float32-le','invalid':0,'convention':'positive camera-space optical-axis Z, relative camera height=1'}
 stats={'vertexCount':len(vertices),'triangleCount':len(triangles),'regionCount':len(regions),'obstacleCount':len(obstacles),'walkablePixels':int(accepted.sum()),'durationSeconds':duration,'peakRSSBytes':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,'fit':fit}
 data={'camera':camera,'depth':info,'depthFit':fit,'vertices':vertices,'triangles':triangles,'sourceUV':uvs,'regions':regions,'obstacles':obstacles,'occlusionProxies':proxies,'rejected':rejected,'stats':stats,'assumptions':['Generated photo has inconsistent line families. Camera estimate is uncertain.','Relative affine inverse depth is fitted, never interpreted directly as meters.','Support surfaces are flattened only after gravity-aligned RANSAC and local-normal acceptance.','Separate regions do not imply trustworthy elevation changes. No stairs, ramps or links automatically invented.','Thin structures are limited by supplied depth/mask resolution.','Mask closing is constrained to positive material and depth evidence; all cell interiors must be accepted.']}
 (out/'geometry.json').write_text(json.dumps(data,separators=(',',':')))
 (out/'camera.js').write_text('export const spatialCameraDefaults='+json.dumps({'spatialCameraFov':fov,'spatialCameraHorizon':horizon,'spatialCameraRoll':config['roll']})+';\n')
 manifest={'generatedBy':'tools/prepare-spatial.py','inputs':{n:hashlib.sha256((scene/n).read_bytes()).hexdigest() for n in ['master.jpg','depth.jpg','solid-surfaces.png','water-mask.png','rain-surfaces.png']},'outputs':['camera.js','geometry.json','depth.f32.bin','walkable.png','blocked.png','foreground-holdout.png','depth-preview.png','preview.png','navigation.bin','navigation.json','navigation-small.bin','navigation-small.json'],'stats':stats,'camera':camera,'dependencies':{'numpy':np.__version__},'manualCorrections':[]}
 (out/'manifest.json').write_text(json.dumps(manifest,indent=2));print(json.dumps(stats,indent=2))
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--scene',default=str(ROOT/'public/scenes/harbor'));parser.add_argument('--camera',help='JSON minimal fov/horizon/roll/height overrides');args=parser.parse_args();prepare(Path(args.scene),json.loads(Path(args.camera).read_text()) if args.camera else None)
