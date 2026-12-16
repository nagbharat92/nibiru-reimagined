import {
 environmentDefaults,
 environmentalGroups,
 airDefaults,
 temperatureToSlider,
 sliderToTemperature,
} from './environment-settings.js';
import {lightKey, groupKey} from './lighting.js';

const svgNS='http://www.w3.org/2000/svg';
const frameSize=[1344,756];
const frameAspect=frameSize[1]/frameSize[0];
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const precision=step=>String(step).includes('.')?String(step).split('.')[1].length:0;
const titleCase=s=>s.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()).replace(/_/g,' ');
const isShapeKey=key=>/^light\.[^.]+\.air\.(shape|depth|radius|width|height|direction|reach|spread|depthReach|falloff|softness)$/.test(key)||/^light\.[^.]+\.(x|y)$/.test(key);

export class EnvironmentalInspector{
 constructor(system,helpers){
  this.system=system;
  this.s=system.settings;
  this.lighting=system.lighting;
  this.renderer=system.renderer;
  this.defaults=system.defaults;
  Object.assign(this,helpers);
  this.lastOverlay='';
  this.drag=null;
  this.overlay=document.createElementNS(svgNS,'svg');
  this.overlay.id='atmospheric-overlay';
  this.overlay.setAttribute('viewBox',`0 0 ${frameSize[0]} ${frameSize[1]}`);
  this.overlay.setAttribute('aria-label','Atmospheric influence editing');
  document.getElementById('frame')?.append(this.overlay);
  this.overlay.addEventListener('pointerdown',e=>this.pointerDown(e));
  this.overlay.addEventListener('pointermove',e=>this.pointerMove(e));
  this.overlay.addEventListener('pointerup',()=>this.pointerUp());
  this.overlay.addEventListener('pointercancel',()=>this.pointerUp());
  this.overlay.addEventListener('keydown',e=>{
   const hit=e.target.closest('[data-light-id]');
   if(hit&&['Enter',' '].includes(e.key)){
    e.preventDefault();
    this.system.lighting.selected=hit.dataset.lightId;
    this.refresh();
   }
  });
  this.seedMissingDefaults();
 }

 seedMissingDefaults(){
  for(const [key,value] of Object.entries(environmentDefaults)){
   if(this.s[key]===undefined)this.s[key]=value;
   if(this.defaults?.[key]===undefined)this.defaults[key]=value;
  }
  const lights=this.lighting?.lights||[];
  for(const light of lights){
   const fallback=airDefaults(light,this.s[lightKey(light.id,'depth')]??0);
   for(const [suffix,value] of Object.entries(fallback)){
    const key=lightKey(light.id,`air.${suffix}`);
    if(this.s[key]===undefined)this.s[key]=value;
    if(this.defaults?.[key]===undefined)this.defaults[key]=value;
   }
   if(light.category)for(const group of environmentalGroups){
    const key=groupKey(light.category,`environment${group[0].toUpperCase()+group.slice(1)}`);
    if(this.s[key]===undefined)this.s[key]=1;
    if(this.defaults?.[key]===undefined)this.defaults[key]=1;
   }
  }
 }

 get selectedLight(){return this.lighting?.lights?.find(l=>l.id===this.lighting?.selected)||null;}

 value(key,fallback=0){return this.s[key]??this.defaults?.[key]??fallback;}

 commitDefault(key,fallback){return this.defaults?.[key]??fallback;}

 changed(key){
  this.renderer.needsDraw=true;
  if(isShapeKey(key))this.system.invalidate?.();
 }

 range(name,key,min,max,step,unit=''){
  const control=this.slider(name,key,min,max,step,unit);
  const input=control.querySelector('input');
  const output=control.querySelector('output');
  const refresh=()=>{output.value=`${Number(input.value).toFixed(Math.max(step<1?2:0,precision(step)))}${unit}`;};
  input.addEventListener('input',()=>{
   this.s[key]=+input.value;
   refresh();
   this.changed(key);
  });
  input.ondblclick=()=>{
   const value=this.commitDefault(key,min);
   this.s[key]=value;
   input.value=value;
   refresh();
   this.changed(key);
  };
  refresh();
  return this.register(control,key,name,unit);
 }

 check(name,key){
  const control=this.toggle(name,key);
  const input=control.querySelector('input');
  input.addEventListener('change',()=>{this.changed(key);});
  input.ondblclick=()=>{
   const value=!!this.commitDefault(key,false);
   this.s[key]=value;
   input.checked=value;
   this.changed(key);
  };
  return this.register(control,key,name);
 }

 selectControl(name,key,values){
  const control=document.createElement('label');
  control.className='field';
  control.append(document.createTextNode(name));
  const select=document.createElement('select');
  select.setAttribute('aria-label',name);
  for(const [value,label] of values)select.add(new Option(label,value));
  select.value=this.value(key,values[0]?.[0]??'');
  select.onchange=()=>{
   this.s[key]=select.value;
   this.changed(key);
   if(key.endsWith('.shape'))this.refresh();
  };
  control.append(select);
  return this.register(control,key,name);
 }

 note(text){
  const p=document.createElement('p');
  p.textContent=text;
  return p;
 }

 temperature(name,key){
  const control=document.createElement('label');
  control.className='slider temperature temperature-neutral';
  control.innerHTML=`<span>${name}<output></output></span><input type="range" min="0" max="1000" step="1" aria-label="${name}"><div class="temperature-value"><input type="number" min="1000" max="40000" step="10" aria-label="${name} in kelvin"><span>K</span></div>`;
  const input=control.querySelector('input[type=range]');
  const number=control.querySelector('input[type=number]');
  const output=control.querySelector('output');
  const syncTone=value=>{
   control.classList.remove('temperature-cool','temperature-warm','temperature-neutral');
   control.classList.add(value<6200?'temperature-warm':value>6800?'temperature-cool':'temperature-neutral');
  };
  const render=()=>{
   const value=clamp(Math.round(this.value(key,6500)),1000,40000);
   input.value=temperatureToSlider(value);
   number.value=value;
   output.value=`${value} K`;
   syncTone(value);
  };
  input.oninput=()=>{
   const value=sliderToTemperature(+input.value);
   this.s[key]=value;
   number.value=value;
   output.value=`${value} K`;
   syncTone(value);
   this.changed(key);
  };
  number.oninput=()=>{
   const value=clamp(Math.round(+number.value)||1000,1000,40000);
   this.s[key]=value;
   input.value=temperatureToSlider(value);
   output.value=`${value} K`;
   syncTone(value);
   this.changed(key);
  };
  input.ondblclick=()=>{
   const value=this.commitDefault(key,6500);
   this.s[key]=value;
   render();
   this.changed(key);
  };
  number.ondblclick=()=>input.ondblclick?.();
  render();
  return this.register(control,key,name,' K');
 }

 influenceToggle(){const c=document.createElement('label');c.className='field';c.textContent='Show atmospheric influence';const i=document.createElement('input');i.type='checkbox';i.setAttribute('aria-label','Show atmospheric influence');i.checked=this.system.showInfluence;i.onchange=()=>{this.system.showInfluence=i.checked;this.lastOverlay='';this.draw();};c.append(i);return c;}
 selectedControls(light){
  if(!light){
   return [
    this.accordion('Atmospheric Influence','lighting-selected-atmospheric',[this.note('Select a light to edit its atmospheric influence.')],false),
    this.accordion('Optical Effects','lighting-selected-optical',[this.note('Select a light to edit halo and bloom response.')],false),
   ];
  }
  const k=suffix=>lightKey(light.id,`air.${suffix}`);
  const shape=this.value(k('shape'),'radial');
  const influence=[
   this.check('Atmospheric influence enabled',k('enabled')),this.influenceToggle(),
   this.selectControl('Shape',k('shape'),[['radial','Radial'],['cone','Cone'],['window','Window']]),
   this.range('Depth',k('depth'),0,1,.01),
   this.range('Radius',k('radius'),0,1,.001),
   this.range('Width',k('width'),.001,1,.001),
   this.range('Height',k('height'),.001,1,.001),
   this.range('Direction',k('direction'),0,360,1,'°'),
   this.range('Reach',k('reach'),0,1,.001),
   this.range('Spread',k('spread'),0,100,.5,'°'),
   this.range('Depth reach',k('depthReach'),0,1,.01),
   this.range('Falloff',k('falloff'),0,8,.05),
   this.range('Softness',k('softness'),.01,1,.01),
   this.range('Scatter',k('scatter'),0,4,.05),
   this.range('Rain response',k('rain'),0,4,.05),
   this.range('Impact response',k('impact'),0,4,.05),
   this.note(`Dimensions use image-width units; depth is relative. ${shape==='cone'?'Cone response leans on direction, spread and reach.':shape==='window'?'Window emission follows direction with independently feathered width and reach.':'Radial response is centered and rounded.'}`),
  ];
  const optical=[
   this.range('Halo multiplier',k('halo'),0,4,.05),
   this.range('Bloom multiplier',k('bloom'),0,4,.05),
   this.note('These are inherited multipliers. 1 preserves the authored light and group values; higher values intensify the optical treatment without changing the source itself.'),
  ];
  return [
   this.accordion('Atmospheric Influence','lighting-selected-atmospheric',influence,true),
   this.accordion('Optical Effects','lighting-selected-optical',optical,false),
  ];
 }

 lightingControls(){
  return [
   this.accordion('Bloom & Halos','lighting-optics',[
    this.check('Bloom enabled','bloomEnabled'),
    this.range('Bloom strength','bloomStrength',0,4,.05),
    this.range('Bloom radius','bloomRadius',0,6,.05),
    this.range('Bloom threshold','bloomThreshold',0,2,.01),
    this.range('Bloom softness','bloomSoftness',0,2,.01),
    this.check('Halo enabled','haloEnabled'),
    this.range('Halo strength','haloStrength',0,4,.05),
    this.range('Halo radius','haloRadius',0,4,.05),
    this.range('Halo softness','haloSoftness',0,4,.05),
    this.range('Halo falloff','haloFalloff',0,8,.05),
    this.range('Halo atmospheric response','haloAtmosphericResponse',0,4,.05),
   ],true),
   this.accordion('Atmospheric Scattering','lighting-scattering',[
    this.check('Atmospheric scattering enabled','environmentScatteringEnabled'),
    this.range('Scattering strength','environmentScatteringStrength',0,4,.05),
    this.range('Scattering softness','environmentScatteringSoftness',0,4,.05),
    this.range('Scattering reach','environmentScatteringReach',0,4,.05),
    this.note('Inherits active source colors and authored air volumes. Fog brightness remains independently adjustable in Atmosphere.'),
   ],true),
  ];
 }

 atmosphereControls(){
  return [
   this.accordion('Ground Mist','atmosphere-ground-mist',[
    this.check('Ground mist enabled','groundMistEnabled'),
    this.range('Mist density','groundMistDensity',0,4,.01),
    this.range('Mist height','groundMistHeight',0,1,.005),
    this.range('Mist falloff','groundMistFalloff',0,8,.05),
    this.range('Mist reach','groundMistReach',0,4,.01),
    this.range('Mist speed','groundMistSpeed',0,2,.01),
    this.range('Mist movement','groundMistMovement',0,2,.01),
    this.range('Mist direction','groundMistDirection',0,360,1,'°'),
    this.range('Mist scale','groundMistScale',0,4,.05),
    this.note('All mist values stay relative. Height and reach are not measured in metres. Placement is anchored to known water and puddle planes; docks and solid ground remain approximate.'),
   ],false),
   this.accordion('Humidity','atmosphere-humidity',[
    this.range('Humidity','humidity',0,1,.01),
    this.note('Humidity strengthens and broadens light halos and illuminated air without adding rain, wetness or dense fog.'),
   ],false),
   this.accordion('Atmospheric Movement','atmosphere-movement',[
    this.check('Atmospheric movement enabled','atmosphereMovementEnabled'),
    this.range('Movement speed','atmosphereMovementSpeed',0,2,.01),
    this.range('Movement strength','atmosphereMovementStrength',0,2,.01),
    this.range('Movement direction','atmosphereMovementDirection',0,360,1,'°'),
    this.range('Movement scale','atmosphereMovementScale',0,4,.05),
   ],false),
  ];
 }

 rainControls(){
  return [
   this.accordion('Light Response','rain-light-response',[
    this.range('Rain ambient brightness','rainAmbientBrightness',0,1.5,.01),
    this.range('Rain light response','rainLightResponse',0,4,.05),
    this.range('Rain light color','rainLightColor',0,4,.05),
    this.range('Rain illuminated brightness','rainIlluminatedBrightness',0,4,.05),
    this.range('Rain light softness','rainLightSoftness',0,2,.01),
    this.range('Impact light strength','impactLightStrength',0,4,.05),
    this.range('Impact light color','impactLightColor',0,4,.05),
    this.range('Impact ambient brightness','impactAmbientBrightness',0,4,.05),
    this.note('Night wet highlight preservation is a separate global clamp that keeps dark surfaces from becoming overly mirror-like.'),
   ],false),
  ];
 }

 waterControls(){
  return [
   this.accordion('Reflection Response','water-reflection-response',[
    this.range('Reflection brightness','reflectionBrightness',0,4,.05),
    this.range('Reflection distortion','reflectionDistortion',0,4,.05),
    this.range('Reflection ripple','reflectionRipple',0,4,.05),
    this.note('These multipliers shape how strongly the water or glossy surfaces answer the environment.'),
   ],false),
  ];
 }

 groupControls(category){
  const label=titleCase(category);
  const controls=environmentalGroups.map(group=>{
   const key=groupKey(category,`environment${group[0].toUpperCase()+group.slice(1)}`);
   return this.range(`${titleCase(group)} multiplier`,key,0,4,.05);
  });
  controls.push(this.note('1 preserves the authored light and group settings. Higher values multiply the inherited effect without changing individual sources.'));
  return this.accordion(`${label} Group`,`lighting-group-${category}`,controls,false);
 }

 drawShape(light){
  const x=this.value(lightKey(light.id,'x'),0.5)*frameSize[0];
  const y=this.value(lightKey(light.id,'y'),0.5)*frameSize[1];
  const a=airDefaults(light,this.value(lightKey(light.id,'air.depth'),0));
  for(const [suffix,value] of Object.entries(a))a[suffix]=this.value(lightKey(light.id,`air.${suffix}`),value);
  const angle=a.direction*Math.PI/180;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const group=this.svg('g',{class:`atmospheric-influence atmospheric-${a.shape}${light.id===this.lighting.selected?' active':''}`});
  if(a.shape==='radial'){
   const rx=Math.max(.001,a.radius+a.width*.5)*frameSize[0],ry=Math.max(.001,a.radius+a.height*.5)*frameSize[0];
   this.svg('ellipse',{cx:x,cy:y,rx,ry,transform:`rotate(${a.direction} ${x} ${y})`},group);
   this.svg('circle',{cx:x+rx,cy:y,r:5,'data-drag':'extent','data-light-id':light.id,tabindex:0,role:'button','aria-label':'Resize atmospheric influence'},group);
  }else{
   const reach=Math.max(0,a.reach*this.s.environmentScatteringReach)*frameSize[0],half=Math.max(.001,a.width*.5)*frameSize[0],end=half+reach*Math.tan(a.spread*Math.PI/360);
   const point=(along,side)=>[x+cos*along-sin*side,y+sin*along+cos*side];
   const points=[point(0,-half),point(reach,-end),point(reach,end),point(0,half)];
   this.svg('polygon',{points:points.map(p=>p.join(',')).join(' ')},group);
   const tip=point(reach,end);this.svg('circle',{cx:tip[0],cy:tip[1],r:5,'data-drag':'extent','data-light-id':light.id,role:'button',tabindex:0,'aria-label':'Resize atmospheric beam'},group);
   const head=point(reach*.84,0);this.svg('circle',{cx:head[0],cy:head[1],r:4,'data-drag':'direction','data-light-id':light.id,role:'button',tabindex:0,'aria-label':'Adjust atmospheric direction'},group);
  }
  this.svg('circle',{cx:x,cy:y,r:4,'data-drag':'move','data-light-id':light.id,role:'button',tabindex:0,'aria-label':light.name},group);
  this.svg('text',{x:x+10,y:y+15,class:'region-label'},group).textContent=light.name;
  return group;
 }

 draw(){
  const presentation=document.getElementById('lab')?.classList.contains('presentation');
  const renderer=this.system.renderer;
  const live=renderer?.mode==='Live'&&renderer?.method==='Photograph';
  const night=this.s.environmentState==='Night';
  const enabled=!!(this.system.showInfluence&&live&&night&&!presentation);
  this.overlay.style.display=enabled?'block':'none';
  if(!enabled)return;
  const light=this.selectedLight;
  if(!light)return;
  const signature=JSON.stringify([this.s.environmentScatteringReach,this.system.showInfluence,renderer.mode,renderer.method,this.s.environmentState,light.id,this.value(lightKey(light.id,'x'),0.5),this.value(lightKey(light.id,'y'),0.5),...Object.keys(airDefaults(light,this.value(lightKey(light.id,'air.depth'),0))).map(k=>this.value(lightKey(light.id,`air.${k}`))) ]);
  if(signature===this.lastOverlay&& !this.drag)return;
  this.lastOverlay=signature;
  this.overlay.replaceChildren();
  this.drawShape(light);
 }

 svg(tag,attrs,parent=this.overlay){
  const node=document.createElementNS(svgNS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  parent.append(node);
  return node;
 }

 pointerDown(e){
  const hit=e.target.closest('[data-drag]');
  if(!hit)return;
  e.preventDefault();
  e.stopPropagation();
  const light=this.selectedLight;
  if(!light||hit.dataset.lightId!==light.id)return;
  const a=airDefaults(light,this.value(lightKey(light.id,'air.depth'),0));
  for(const [suffix,value] of Object.entries(a))a[suffix]=this.value(lightKey(light.id,`air.${suffix}`),value);
  this.drag={
   type:hit.dataset.drag,
   id:light.id,
   start:this.point(e),
   base:{
    x:this.value(lightKey(light.id,'x'),0.5),
    y:this.value(lightKey(light.id,'y'),0.5),
    ...a,
   },
  };
  this.overlay.setPointerCapture(e.pointerId);
 }

 pointerMove(e){
  if(!this.drag)return;
  const p=this.point(e);
  const d=this.drag;
  const dx=(p.x-d.start.x)/frameSize[0];
  const dy=(p.y-d.start.y)/frameSize[1];
  const k=suffix=>lightKey(d.id,`air.${suffix}`);
  if(d.type==='move'){
   this.s[lightKey(d.id,'x')]=clamp(d.base.x+dx,0,1);
   this.s[lightKey(d.id,'y')]=clamp(d.base.y+dy,0,1);
  }else if(d.type==='direction'){
   const x=d.base.x*frameSize[0],y=d.base.y*frameSize[1];
   const angle=Math.atan2(p.y-y,p.x-x)*180/Math.PI;
   this.s[k('direction')]=(angle+360)%360;
  }else if(d.type==='extent'){
   const x=d.base.x*frameSize[0],y=d.base.y*frameSize[1];
   const localX=(p.x-x)/frameSize[0],localY=(p.y-y)/frameSize[0];
   if(d.base.shape==='radial'){
    const value=clamp(Math.hypot(localX,localY),0.001,1);
    this.s[k('radius')]=value;
   }else{
    const angle=d.base.direction*Math.PI/180,px=localX,py=localY*frameSize[1]/frameSize[0];
    const forward=Math.max(.001,px*Math.cos(angle)+py*Math.sin(angle)),side=Math.abs(-px*Math.sin(angle)+py*Math.cos(angle));
    this.s[k('reach')]=clamp(forward/Math.max(.001,this.s.environmentScatteringReach),.001,1);
    this.s[k('spread')]=clamp(Math.atan2(Math.max(0,side-d.base.width*.5),forward)*180/Math.PI*2,0,100);
   }
  }
  this.changed(d.type==='move'?lightKey(d.id,'x'):d.type==='direction'?k('direction'):d.type==='extent'&&d.base.shape==='radial'?k('radius'):k('width'));
  this.draw();
 }

 pointerUp(){
  if(!this.drag)return;
  this.drag=null;
  this.lastOverlay='';
  this.system.renderer.needsDraw=true;
  this.system.invalidate?.();
  this.refresh();
 }

 point(e){
  const pt=this.overlay.createSVGPoint();
  pt.x=e.clientX;
  pt.y=e.clientY;
  return pt.matrixTransform(this.overlay.getScreenCTM().inverse());
 }

 controls(panel){
  const section=document.createElement('section');
  section.id='environment';
  const title=document.createElement('h3');
  title.textContent='Environment';
  section.append(title);

  const selected=this.selectedLight;
  for(const control of this.selectedControls(selected))section.append(control);
  for(const control of this.lightingControls())section.append(control);
  for(const control of this.atmosphereControls())section.append(control);
  for(const control of this.rainControls())section.append(control);
  for(const control of this.waterControls())section.append(control);

  const categories=[...new Set((this.lighting?.lights||[]).map(light=>light.category).filter(Boolean))];
  if(categories.length){
   const groupSection=document.createElement('section');
   groupSection.id='environment-groups';
   const heading=document.createElement('h3');
   heading.textContent='Groups';
   groupSection.append(heading);
   for(const category of categories)groupSection.append(this.groupControls(category));
   section.append(groupSection);
  }

  panel.append(section);
 }
}
