import {depthWindow,spawnDepth} from './life-depth.js';
import {Noise} from './vendor/curl-noise.js';
import {lightKey,random01} from './lighting.js';
export const lifeDefaults={insectsEnabled:true,insectsPopulation:100,insectsSize:1,insectsFlightSpeed:4,insectsIrregularity:2,insectsAttraction:25,insectsRoamingDistance:4,insectsRainSensitivity:2,insectsLightResponse:1,insectsPerspectiveSizeFalloff:1.2,insectsNearDepthLimit:0,insectsFarDepthLimit:1,insectsDepthFade:.04,dustEnabled:true,dustDensity:30,dustSize:2.4,dustDriftSpeed:2,dustTurbulence:2,dustSettlingSpeed:0,dustLightSensitivity:1,dustAmbientVisibility:.035,dustRainSensitivity:2,dustPerspectiveSizeFalloff:1.2,dustNearDepthLimit:0,dustFarDepthLimit:1,dustDepthFade:.04};
export const lifeLimits={insects:32768,dust:98304};
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function rng(seed){let a=seed>>>0;return ()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
// Curl Particles / Keith Peters: perpendicular central differences of a scalar
// potential. Gustavson/Gentle noise source retained in vendor/curl-noise.js.
export function curl(x,y,z,out){const e=.01;out[0]=(Noise.perlin(x,y+e,z)-Noise.perlin(x,y-e,z))/(2*e);out[1]=-(Noise.perlin(x+e,y,z)-Noise.perlin(x-e,y,z))/(2*e);return out;}
export class ParticlePool{
 constructor(count,kind){this.kind=kind;this.items=[];this.ensure(count);}
 ensure(count){const kind=this.kind;for(let i=this.items.length;i<count;i++)this.items.push({id:i,random:rng(701+i*199+kind*1117),position:new Float64Array(3),velocity:new Float64Array(3),acceleration:new Float64Array(3),age:0,lifetime:0,active:false,size:1,opacity:0,phase:0,heading:0,wanderAngle:0,state:'roam',nextState:0,source:-1,flow:new Float64Array(2),flowTarget:new Float64Array(2),nextFlow:0,depthFlow:0});}
 reset(){for(const p of this.items){p.active=false;p.opacity=0;p.random=rng(701+p.id*199+this.kind*1117);}}
}
// 2D specialization of Steerkit's Reynolds wander: a persistent heading-relative
// circle point drifts by sqrt(dt); desired velocity minus current velocity is
// integrated with bounded acceleration. Movement is independent of rendering.
export function steerWander(p,dt,speed,irregularity){const v=p.velocity;if(Math.hypot(v[0],v[1])>1e-8)p.heading=Math.atan2(v[1],v[0]);p.wanderAngle+=(p.random()*2-1)*Math.sqrt(dt)*3.2*irregularity;const fx=Math.cos(p.heading)*.04+Math.cos(p.heading+p.wanderAngle)*.025,fy=Math.sin(p.heading)*.04+Math.sin(p.heading+p.wanderAngle)*.025;const len=Math.max(1e-8,Math.hypot(fx,fy));p.acceleration[0]=(fx/len*speed-v[0])*3;p.acceleration[1]=(fy/len*speed-v[1])*3;}
export class EnvironmentalLife{
 constructor(renderer){this.renderer=renderer;this.settings=renderer.settings;this.insects=new ParticlePool(320,0);this.dust=new ParticlePool(1800,1);this.time=0;this.accumulator=0;this.rainActivity=1;this.attractors=[];this.paused=false;Object.assign(renderer.lighting.scene.defaults,lifeDefaults);for(const [k,v]of Object.entries(lifeDefaults))if(this.settings[k]===undefined)this.settings[k]=v;}
 get aspect(){return this.renderer.master.naturalHeight/this.renderer.master.naturalWidth;}
 reset(kind){this[kind].reset();this.renderer.needsDraw=true;}
 isAnimating(){const s=this.settings;return !this.paused&&((s.insectsEnabled&&s.insectsPopulation>0)||(s.dustEnabled&&s.dustDensity>0));}
 spawn(p,kind){const r=p.random,s=this.settings,a=this.aspect;p.active=true;p.age=0;p.opacity=0;p.nextFlow=this.time+(p.id%6)/60;p.flow.fill(0);p.flowTarget.fill(0);p.depthFlow=0;p.lifetime=kind?18+r()*35:12+r()*35;p.size=.65+r()*.75;p.phase=r()*Math.PI*2;p.heading=r()*Math.PI*2;p.wanderAngle=r()*Math.PI*2;p.nextState=this.time+.8+r()*2.5;p.state='approach';p.source=-1;
 if(!kind&&this.attractors.length){let total=0;for(const l of this.attractors)total+=l.population*l.activity;let choose=r()*total;let l=this.attractors[0];for(const candidate of this.attractors){choose-=candidate.population*candidate.activity;if(choose<=0){l=candidate;break;}}p.source=l.index;const radius=(.015+r()*.06)*s.insectsRoamingDistance;p.position.set([l.x+Math.cos(p.phase)*radius,l.y*a+Math.sin(p.phase)*radius,spawnDepth(r,depthWindow(s,'insects'),l.depth)]);
 }else p.position.set([r(),r()*a,spawnDepth(r,depthWindow(s,kind?'dust':'insects'))]);if(!kind&&s.insectsRoamingDistance>5){p.position[0]=clamp(p.position[0],.01,.99);p.position[1]=clamp(p.position[1],.01,a-.01);}p.velocity.set(kind?[0,0,0]:[Math.cos(p.heading)*.012,Math.sin(p.heading)*.012,0]);}
 update(dt){if(this.paused)return;this.accumulator+=Math.min(.1,Math.max(0,dt));const population=Math.max(this.activeCount??0,this.targets?.reduce((a,b)=>a+b,0)??0),quantum=population>60000?1/20:population>20000?1/30:1/60;this.simulationHz=1/quantum;while(this.accumulator>=quantum){this.step(quantum);this.accumulator-=quantum;}if(this.isAnimating())this.renderer.needsDraw=true;}
 step(dt){const s=this.settings,a=this.aspect;this.time+=dt;const opacityBlend=1-Math.exp(-dt/2),flowBlend=1-Math.exp(-dt*20);const rainfall=s.rainEnabled?s.rainIntensity:0;this.rainActivity+=(Math.exp(-rainfall*.65)-this.rainActivity)*(1-Math.exp(-dt/4));
 const sources=this.renderer.lighting.effectiveSources;for(const l of this.attractors)l.seen=false;
 for(let i=0;i<sources.length;i++){const source=sources[i],enabled=s[lightKey(source.id,'insectAttraction')]??['street','exterior','boat'].includes(source.category);if(!enabled)continue;let l=this.attractors.find(l=>l.index===i);if(!l){l={index:i,activity:0};this.attractors.push(l);}l.seen=true;const air=source.air,angle=(air?.direction??90)*Math.PI/180,offset=air&&air.shape!=='radial'?Math.min(.035,(air.reach??0)*.12):0;l.x=source.position[0]+Math.cos(angle)*offset;l.y=source.position[1]+Math.sin(angle)*offset/a;l.depth=source.depth??source.air?.depth??.5;l.population=s[lightKey(source.id,'insectPopulation')]??1;l.activity+=((s.environmentState==='Night'?clamp(source.intensity,0,1):0)-l.activity)*(1-Math.exp(-dt/3));}
 for(const l of this.attractors)if(!l.seen)l.activity*=Math.exp(-dt/3);
 let total=0;for(const l of this.attractors)total+=l.population*l.activity;
 const insectTarget=s.insectsEnabled&&depthWindow(s,'insects').far>depthWindow(s,'insects').near?clamp(Math.round(s.insectsPopulation*Math.pow(this.rainActivity,s.insectsRainSensitivity)*(total/Math.max(1,this.attractors.filter(l=>l.activity>.1).length))),0,lifeLimits.insects):0;
 const dustTarget=s.dustEnabled&&depthWindow(s,'dust').far>depthWindow(s,'dust').near?clamp(Math.round(220*s.dustDensity*Math.pow(this.rainActivity,s.dustRainSensitivity)),0,lifeLimits.dust):0;
 this.targets=[insectTarget,dustTarget];let activeCount=0;
 for(const [kind,pool,target]of [[0,this.insects,insectTarget],[1,this.dust,dustTarget]]){pool.ensure(target);const window=depthWindow(s,kind?'dust':'insects');for(const p of pool.items){if(p.id>=target&&!p.active)continue;if(!p.active)this.spawn(p,kind);const stationary=kind?s.dustDriftSpeed===0&&s.dustSettlingSpeed===0:s.insectsFlightSpeed===0;if(!stationary||p.age<.8)p.age+=dt;const desired=p.id<target?1:0;p.opacity+=(desired-p.opacity)*opacityBlend;if(p.opacity<.002&&desired===0){p.active=false;continue;}if(p.age>=p.lifetime||p.position[2]<window.near||p.position[2]>window.far||p.position[0]<-.15||p.position[0]>1.15||p.position[1]<-.15||p.position[1]>a+.15){if(desired)this.spawn(p,kind);else{p.active=false;continue;}}
  activeCount++;if(stationary){p.velocity.fill(0);p.acceleration.fill(0);continue;}
  if(kind){const scale=3.7;if(this.time>=p.nextFlow){curl(p.position[0]*scale,p.position[1]*scale,this.time*.035+p.phase*.31,p.flowTarget);p.depthFlow=Noise.perlin(p.position[0]*4+31,p.position[1]*4,this.time*.025+p.phase);p.nextFlow=this.time+.1;}for(let j=0;j<2;j++)p.flow[j]+=(p.flowTarget[j]-p.flow[j])*flowBlend;const vx=p.flow[0]*.0018*s.dustTurbulence*s.dustDriftSpeed,vy=p.flow[1]*.0018*s.dustTurbulence*s.dustDriftSpeed+.00055*s.dustSettlingSpeed;for(let j=0;j<2;j++){p.acceleration[j]=((j?vy:vx)-p.velocity[j])*1.4;p.velocity[j]+=p.acceleration[j]*dt;}p.velocity[2]=p.depthFlow*.0008*s.dustDriftSpeed;
  }else{if(this.time>p.nextState){const r=p.random();p.state=r<.19?'hover':r<.49?'roam':'approach';p.nextState=this.time+.45+p.random()*3.8; if(p.random()<.15&&this.attractors.length)p.source=this.attractors[Math.floor(p.random()*this.attractors.length)].index;}
   const speed=.026*s.insectsFlightSpeed*(.6+p.size*.6)*(p.state==='hover'?.12:1);steerWander(p,dt,speed,s.insectsIrregularity);const l=this.attractors.find(l=>l.index===p.source),roam=Math.max(.00001,.07*s.insectsRoamingDistance);
   if(l){const dx=l.x-p.position[0],dy=l.y*a-p.position[1],distance=Math.max(.001,Math.hypot(dx,dy)),arrival=clamp(distance/roam,0,2),attraction=p.state==='approach'?1:p.state==='hover'?.35:-.25;const weight=l.activity*s.insectsAttraction*attraction;p.acceleration[0]+=dx/distance*speed*4*arrival*weight;p.acceleration[1]+=dy/distance*speed*4*arrival*weight;p.velocity[2]+=((l.depth-p.position[2])*.2+Noise.perlin(this.time*.3,p.phase,3)*.012-p.velocity[2])*dt;}
   if(p.age>p.lifetime-3){p.acceleration[0]+=Math.cos(p.phase)*.035;p.acceleration[1]+=Math.sin(p.phase)*.035;}
   // Soft photographic-frame containment, not reconstructed collision geometry.
   for(let j=0;j<2;j++){const limit=j?a:1; if(p.position[j]<.02)p.acceleration[j]+=(.02-p.position[j])*.7;if(p.position[j]>limit-.02)p.acceleration[j]-=(p.position[j]-limit+.02)*.7;const accelerationLimit=.3*Math.max(1,s.insectsFlightSpeed);p.velocity[j]+=clamp(p.acceleration[j],-accelerationLimit,accelerationLimit)*dt;}const len=Math.hypot(p.velocity[0],p.velocity[1]),max=Math.max(.001,speed*1.8);if(len>max){p.velocity[0]*=max/len;p.velocity[1]*=max/len;}}
  for(let j=0;j<3;j++)p.position[j]+=p.velocity[j]*dt;p.position[2]=clamp(p.position[2],0,1);
 }}
 this.activeCount=activeCount;
 }
 get stats(){return {insects:this.insects.items.filter(p=>p.active).length,dust:this.dust.items.filter(p=>p.active).length,rainActivity:this.rainActivity,time:this.time,targets:this.targets,capacity:[this.insects.items.length,this.dust.items.length],simulationHz:this.simulationHz??60};}
}
