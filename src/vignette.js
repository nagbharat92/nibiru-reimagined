// A cached screen-space alpha field. Rebuild only on calibration/preset changes;
// browser composition applies it after every environmental effect, below all UI.
export const vignetteDefaults=Object.freeze({enabled:true,intensity:.8,cornerStrength:.11,edgeStrength:.29,inwardReach:.37,falloffSoftness:.8,noiseAmount:.58,noiseScale:2.4,noiseSeed:7050});
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function hash(x,y,seed){let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,1442695041))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function noise(x,y,seed){const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy),a=hash(ix,iy,seed),b=hash(ix+1,iy,seed),c=hash(ix,iy+1,seed),d=hash(ix+1,iy+1,seed);return(a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;}
export function vignetteAlpha(u,v,s,preset='Day'){
 if(!s.enabled||s.intensity<=0)return 0;
 const x=Math.abs(u*2-1),y=Math.abs(v*2-1),rim=Math.max(x,y);if(rim<=.40)return 0;
 const n=noise(u*s.noiseScale+3.7,v*s.noiseScale+8.1,s.noiseSeed)*2-1;
 const gate=smooth((rim-.4)/.4),reach=s.inwardReach*(1+n*s.noiseAmount*.18*gate),start=1-reach;
 const fall=a=>smooth(Math.pow(smooth((a-start)/reach),1/s.falloffSoftness));
 const ex=fall(x),ey=fall(y),edge=Math.max(ex,ey),corner=ex*ey;
 const asym=.94+.12*noise(u*1.3+12,v*1.3+6,s.noiseSeed+91);
 const modulation=(1+n*s.noiseAmount*.32)*asym;
 return Math.min(.65,Math.max(0,s.intensity*(s.edgeStrength*edge+s.cornerStrength*corner)*modulation*(preset==='Night'?.78:1)));
}
const fields=[['intensity','Intensity',0,.8,.01],['cornerStrength','Corner strength',0,2,.01],['edgeStrength','Edge strength',0,1.5,.01],['inwardReach','Inward reach',.15,.85,.01],['falloffSoftness','Falloff softness',.4,2,.05],['noiseAmount','Noise amount',0,.8,.01],['noiseScale','Noise scale',.5,6,.1],['noiseSeed','Noise seed',0,9999,1]];
export class Vignette{
 constructor(root,preset){this.settings={...vignetteDefaults};this.preset=preset;this.canvas=document.createElement('canvas');this.canvas.id='environment-vignette';this.canvas.setAttribute('aria-hidden','true');this.canvas.width=512;this.canvas.height=288;root.append(this.canvas);this.context=this.canvas.getContext('2d');this.pending=0;this.refresh();}
 refresh(){const preset=this.preset(),s=this.settings,key=JSON.stringify([s,preset]);if(key===this.key)return;this.key=key;this.canvas.hidden=!s.enabled||s.intensity===0;if(this.canvas.hidden)return;const {width:w,height:h}=this.canvas,a=this.context.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)a.data[(y*w+x)*4+3]=Math.round(255*vignetteAlpha(x/(w-1),y/(h-1),s,preset));this.context.putImageData(a,0,0);}
 requestRefresh(){cancelAnimationFrame(this.pending);this.pending=requestAnimationFrame(()=>this.refresh());}
 get modifiedCount(){return Object.keys(this.settings).filter(k=>this.settings[k]!==vignetteDefaults[k]).length;}
 attributes(){const keys=Object.keys(this.settings).filter(k=>this.settings[k]!==vignetteDefaults[k]);return keys.length?'\n\nPublic Interface / Vignette\n'+keys.map(k=>`${k}: ${vignetteDefaults[k]} → ${this.settings[k]}`).join('\n'):'';}
 controls(){const d=document.createElement('details');d.id='vignette-settings';d.innerHTML='<summary>Vignette</summary>';const panel=document.createElement('div');d.append(panel);const render=()=>{panel.replaceChildren();const toggle=document.createElement('label');toggle.className='field';toggle.textContent='Enabled';const input=document.createElement('input');input.type='checkbox';input.checked=this.settings.enabled;input.setAttribute('aria-label','Vignette Enabled');input.onchange=()=>{this.settings.enabled=input.checked;this.refresh();};toggle.append(input);panel.append(toggle);for(const [key,name,min,max,step]of fields){const label=document.createElement('label');label.className='setting';label.innerHTML=`<span>${name}<output>${this.settings[key]}</output></span><input aria-label="Vignette ${name}" type="range" min="${min}" max="${max}" step="${step}" value="${this.settings[key]}">`;label.querySelector('input').oninput=e=>{this.settings[key]=Number(e.target.value);label.querySelector('output').textContent=this.settings[key];this.requestRefresh();};panel.append(label);}const reset=document.createElement('button');reset.type='button';reset.className='action';reset.textContent='Reset Vignette defaults';reset.onclick=()=>{Object.assign(this.settings,vignetteDefaults);this.refresh();render();};panel.append(reset);};render();return d;}
}
