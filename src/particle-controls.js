// A physical-value control, not a slider-only range expansion. Quadratic travel
// keeps low photographic settings precise; the number input uses exact units.
export const particleRanges={
 insectsPopulation:[0,24000,1],insectsSize:[0,30,.01],insectsFlightSpeed:[0,30,.01],insectsIrregularity:[0,25,.01],insectsAttraction:[0,25,.01],insectsRoamingDistance:[0,25,.001],insectsRainSensitivity:[0,20,.01],insectsLightResponse:[0,30,.01],
 dustDensity:[0,400,.01],dustSize:[0,30,.01],dustDriftSpeed:[0,30,.01],dustTurbulence:[0,25,.01],dustSettlingSpeed:[0,25,.01],dustLightSensitivity:[0,30,.01],dustAmbientVisibility:[0,5,.001],dustRainSensitivity:[0,20,.01],
 insectsPerspectiveSizeFalloff:[0,12,.01],insectsNearDepthLimit:[0,1,.001],insectsFarDepthLimit:[0,1,.001],insectsDepthFade:[0,1,.001],
 dustPerspectiveSizeFalloff:[0,12,.01],dustNearDepthLimit:[0,1,.001],dustFarDepthLimit:[0,1,.001],dustDepthFade:[0,1,.001],
 insectPopulation:[0,80,.01],insectLightResponse:[0,30,.01],dustLightResponse:[0,30,.01],
};
export const particleToSlider=(v,min,max)=>Math.sqrt(Math.max(0,Math.min(1,(v-min)/(max-min))))*1000;
export const sliderToParticle=(v,min,max)=>min+(max-min)*(Math.max(0,Math.min(1000,v))/1000)**2;
export function particleSlider(name,key,range,{settings,defaults,register,changed},unit=''){
 const [min,max,step]=range,w=document.createElement('label');w.className='slider particle-control';w.dataset.physicalMin=min;w.dataset.physicalMax=max;w.innerHTML=`<span>${name}<output></output></span><input type="range" min="0" max="1000" step="0.01" aria-label="${name}"><div class="interval-value"><input type="number" min="${min}" max="${max}" step="${step}" aria-label="${name} value"><span>${unit||'value'}</span></div>`;
 const slider=w.querySelector('[type=range]'),number=w.querySelector('[type=number]'),output=w.querySelector('output');
 const render=()=>{const v=settings[key];slider.value=particleToSlider(v,min,max);number.value=v;output.value=Number(v).toFixed(step<.01?3:step<1?2:0)+unit;slider.setAttribute('aria-valuetext',String(v)+unit);};
 const apply=value=>{if(!Number.isFinite(value))return;settings[key]=Math.max(min,Math.min(max,value));changed(key);render();};
 slider.oninput=()=>apply(Math.round(sliderToParticle(+slider.value,min,max)/step)*step);
 number.oninput=()=>{if(number.value!=='')apply(+number.value);};
 slider.ondblclick=number.ondblclick=()=>apply(defaults[key]);render();return register(w,key,name,unit);
}
