"""Scene-specific photographic sources, measured in the supplied 1200x675 review view."""
import json
from pathlib import Path
lights=[]
def region(x,y,w,h,rotation=0,shape='ellipse',points=[]):
 return dict(shape=shape,x=x/1200,y=y/675,width=w/1200,height=h/675,rotation=rotation,feather=.55,falloff=1.2,points=points)
def light(id,name,category,x,y,w,h,extra=[],occupancy=False):
 lights.append(dict(id=id,name=name,category=category,x=x/1200,y=y/675,regions=[region(x,y,w,h),*extra],occupancy=occupancy))
light('street-foreground','Foreground harbor street lamp','street',594,111,180,180,[region(623,442,490,250),region(598,606,390,130)])
light('warehouse-exterior','Warehouse shutter fixture','exterior',383,268,180,210,[region(362,439,270,115)])
light('warehouse-interior','Warehouse roller-shutter interior','warehouse',355,374,175,133,[region(355,433,240,90)])
light('warehouse-upper','Broken upper warehouse glazing','warehouse',374,165,157,78,occupancy=True)
light('warehouse-side','Warehouse side glazing circuit','warehouse',510,331,80,58,occupancy=True)
light('street-east','Eastern street lamp','street',951,260,147,172,[region(962,394,250,190),region(853,567,260,110)])
light('courtyard-lamp','Courtyard lantern','street',631,314,63,88,[region(612,408,120,100)])
light('quay-lantern','Stone building quay lantern','exterior',930,326,68,91,[region(926,397,180,111)])
light('east-lantern','Eastern quay wall lantern','exterior',1114,320,72,93,[region(1093,399,170,105)])
# Each illuminated residential opening is its own editable source.
for id,x,y,w,h in [
 ('west-upper-outer',687,187,17,43),('west-upper-inner',715,183,17,43),
 ('center-upper',754,177,19,45),('gable-upper-left',797,175,19,45),('gable-upper-right',818,173,17,44),
 ('attic',864,133,17,27),('east-upper',908,190,14,44),
 ('west-middle-outer',688,240,17,42),('west-middle-center',705,240,16,42),('west-middle-side',724,239,14,40),
 ('center-middle',755,239,20,43),('gable-middle',806,232,20,45),('gable-middle-side',829,234,14,42),
 ('west-lower-outer',688,299,17,42),('west-lower-center',706,297,16,42),('west-lower-side',724,296,14,40),
 ('center-lower',756,296,20,42),
 ('west-ground-transom-left',688,340,15,20),('west-ground-transom-right',706,341,15,20),
 ('west-ground-left',688,368,15,39),('west-ground-right',706,368,15,39)]:
 light('stone-'+id,'Stone building · '+id.replace('-',' '),'residential',x,y,w*2.0,h*1.5,occupancy=True)
light('stone-entrance','Stone building illuminated entrance','entrances',746,346,68,94,[region(746,402,114,58)],occupancy=True)
light('stone-glazed-door','Green glazed doorway interior','entrances',803,371,57,76,occupancy=True)
for id,name,x,y,w,h in [
 ('roof-west','West gabled house upper window',505,256,25,25),
 ('roof-center','Center gabled house upper window',573,253,24,28),
 ('roof-center-lower','Center gabled house lower window',572,286,23,23),
 ('courtyard-left','Courtyard cottage left window',582,372,15,25),
 ('courtyard-center','Courtyard cottage center window',600,373,15,25),
 ('courtyard-right','Courtyard cottage right window',618,367,15,25),
 ('east-upper','Eastern building upper window',1171,298,25,35),
 ('east-lower-left','Eastern building lower left window',1148,362,20,36),
 ('east-lower-right','Eastern building lower right window',1173,362,22,35)]:
 light('distant-'+id,name,'distant',x,y,w*1.8,h*1.7,occupancy=True)
light('boat-cabin','Fishing boat illuminated cabin','boat',1135,439,120,57,[region(1115,490,177,125)])
# A polygon is authored for the shutter's disconnected pavement spill.
lights[2]['regions'][1].update(shape='polygon',points=[[.21,.61],[.40,.61],[.45,.72],[.19,.72]])
# Per-region relative distances: 0 nearest, 1 farthest. The inverse-depth
# plate is approximate, especially along thin upper-pole silhouettes.
for l in lights:
 for r in l['regions']:
  r.update(depthEnabled=True,depthNear=0.,depthFar=1.,depthSoftness=.035)
  if l['category']=='residential':r.update(depthNear=.65,depthFar=.84,depthSoftness=.025)
  elif l['category']=='distant':r.update(depthNear=.60,depthFar=.89,depthSoftness=.03)
  elif l['category']=='warehouse':
   near,far={'warehouse-interior':(.30,.69),'warehouse-upper':(.30,.66),'warehouse-side':(.57,.80)}[l['id']]
   r.update(depthNear=near,depthFar=far)
  elif l['category']=='boat':r.update(depthNear=.02,depthFar=.49)
  elif l['category']=='entrances':r.update(depthNear=.45,depthFar=.85)
limits={
 'street-foreground':[(0.,.30),(.01,.77),(.01,.48)],
 'street-east':[(.39,.70),(.24,.86),(.01,.53)],
 'courtyard-lamp':[(.51,.81),(.38,.83)],
 'warehouse-exterior':[(.28,.69),(.16,.73)],
 'quay-lantern':[(.57,.85),(.35,.86)],
 'east-lantern':[(.04,.79),(.02,.80)]}
for l in lights:
 for r,limitsForRegion in zip(l['regions'],limits.get(l['id'],[])):
  r.update(depthNear=limitsForRegion[0],depthFar=limitsForRegion[1])
# Explicitly associate the lamp's supporting pole, rather than allowing a
# nearest residential opening to own uncovered foreground illumination.
pole=region(659,360,30,420,shape='polygon',points=[[650/1200,150/675],[668/1200,150/675],[674/1200,570/675],[644/1200,570/675]])
pole.update(depthEnabled=True,depthNear=0.,depthFar=1.,depthSoftness=.025)
lights[0]['regions'].append(pole)
Path('public/scenes/harbor/lights.json').write_text(json.dumps(lights,indent=2)+'\n')
print(f'Authored {len(lights)} photographic light sources')
