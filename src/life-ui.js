import {constrainDepthControl} from './life-depth.js';
import {particleSlider,particleRanges} from './particle-controls.js';
import {lifeDefaults} from './environmental-life.js';

export function lifeControls(panel,{toggle,accordion,settings,renderer,refresh,register}){
 const section=document.createElement('section');section.id='environmental-life';
 const title=document.createElement('h3');title.textContent='Environmental Life';section.append(title);
 const note=text=>{const p=document.createElement('p');p.textContent=text;return p;};
 const systems=[['Insects','insects',[
  ['Population','Population'],['Size','Size'],['Flight speed','FlightSpeed'],
  ['Flight irregularity','Irregularity'],['Light attraction','Attraction'],
  ['Roaming distance','RoamingDistance'],['Rain sensitivity','RainSensitivity'],
  ['Light response','LightResponse'],
 ]],['Dust','dust',[
  ['Density','Density'],['Particle size','Size'],['Drift speed','DriftSpeed'],
  ['Turbulence','Turbulence'],['Settling speed','SettlingSpeed'],
  ['Light sensitivity','LightSensitivity'],['Ambient visibility','AmbientVisibility'],
  ['Rain sensitivity','RainSensitivity'],
 ]]];
 for(const [name,prefix,fields]of systems){
  const control=([label,suffix])=>particleSlider(label,prefix+suffix,particleRanges[prefix+suffix],{
   settings,defaults:renderer.lighting.scene.defaults,register,
   changed:key=>{constrainDepthControl(settings,prefix,key);renderer.needsDraw=true;},
  });
  const controls=[toggle(name+' enabled',prefix+'Enabled'),...fields.map(control)];
  const spatial=[...[
   ['Perspective Size Falloff','PerspectiveSizeFalloff'],
   ['Near Depth Limit','NearDepthLimit'],['Far Depth Limit','FarDepthLimit'],
   ['Depth Fade','DepthFade'],
  ].map(control),note('Particle depth: 0 nearest, 1 farthest. Geometry occlusion is separate. Zero falloff disables perspective; zero fade is a hard depth cutoff. Wide fades can overlap.')];
  controls.push(accordion('Spatial Depth','environmental-life-'+prefix+'-depth',spatial,false));
  controls.push(note(prefix==='insects'
   ?'Attraction uses existing light emitters. Enable attraction and adjust population in the selected-light inspector.'
   :'Rain conservatively suppresses all airborne dust. The surface exposure mask is not an airborne shelter map.'));
  const reset=document.createElement('button');reset.className='reset';reset.textContent='Reset '+name.toLowerCase();
  reset.onclick=()=>{for(const [key,value]of Object.entries(lifeDefaults))if(key.startsWith(prefix))settings[key]=value;renderer.life.reset(prefix);refresh();};
  controls.push(reset);section.append(accordion(name,'environmental-life-'+prefix,controls,true));
 }
 panel.append(section);
}
