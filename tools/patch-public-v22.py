from pathlib import Path
p=Path('src/public-ui.js');s=p.read_text()
s="import {motion,motionDefaults,reducedMotion,createContextRow,easeOut} from './public-motion.js';\n"+s
s=s.replace('transitionDuration:220,wipeDuration:1000','transitionDuration:220')
s=s.replace("const portraits=new Map(),reduced=matchMedia('(prefers-reduced-motion: reduce)');","const portraits=new Map(),reduced=reducedMotion;\nconst secondaryRow=createContextRow($('#secondary')),technicalRow=createContextRow($('#technical'));\nconst decodedImages=new Map();\nfunction imageFor(src){if(!decodedImages.has(src)){const im=new Image();im.src=src;const job=im.decode().then(()=>im).catch(e=>{decodedImages.delete(src);throw e;});decodedImages.set(src,job);if(decodedImages.size>32)decodedImages.delete(decodedImages.keys().next().value);}return decodedImages.get(src);}")
s=s.replace("Motion:[['transitionDuration','Transition duration',0,600,10],['wipeDuration','Comparison wipe duration',0,2400,50]]","Motion:[['transitionDuration','Material feedback duration',0,600,10]]")
a=s.index('async function compare(');b=s.index('\nfunction uploadDiagnostic',a)
s=s[:a]+'''function stopComparison(){cancelAnimationFrame(animation);animation=0;return ++selection;}
async function compare({src=null,scene=0,overlay=false}={}){
 const current=stopComparison();let image;
 if(src){try{image=await imageFor(src);}catch{if(current===selection){dismiss();announce('Comparison asset could not load.');}return;}}
 if(current!==selection)return;
 if(image)uploadDiagnostic(image);else if(overlay)drawOverlay(true);
 renderer.publicComparison=scene||4;$('#comparison-image').hidden=true;$('#public-overlay').hidden=true;$('#comparison').hidden=false;$('#wipe').hidden=false;
 const {technicalRevealDuration:a,technicalHoldDuration:b,technicalSettleDuration:c,comparisonRest:rest}=motion;
 reveal(reduced.matches?rest:0);if(reduced.matches)return;const start=performance.now();
 function tick(now){if(current!==selection)return;const t=now-start;if(t<a)reveal(100*easeOut(a?t/a:1));else if(t<a+b)reveal(100);else if(t<a+b+c)reveal(100-(100-rest)*easeOut(c?(t-a-b)/c:1));else{reveal(rest);animation=0;return;}animation=requestAnimationFrame(tick);}
 animation=requestAnimationFrame(tick);
}
reduced.addEventListener('change',()=>{if(reduced.matches){stopComparison();if(renderer?.publicComparison)reveal(motion.comparisonRest);}});''' + s[b:]
s=s.replace("state.layer=name;dismiss();applyScene();markNodes();","state.layer=name;stopComparison();if(name==='Composed')dismiss();applyScene();markNodes();")
s=s.replace('duration=reduced.matches?0:tokens.wipeDuration','duration=reduced.matches?0:motion.photoDuration')
s=s.replace('renderer.publicTransition.progress=1-(1-t)**3','renderer.publicTransition.progress=motion.photoEase===\'linear\'?t:easeOut(t)')
a=s.index('function spatialThumbnail(');b=s.index('\nasync function chooseCharacter',a)
s=s[:a]+'''const diagnosticCache=new Map();
function diagnosticKey(name){const x=lab.spatial;return JSON.stringify([name,renderer.lighting.partitionRevision,x.occluders?.revision,occlusionMasks.length,x.query===x.smallQuery,Object.entries(lab.settings).filter(([k])=>/^(camera|spatial|scene|harborPlane|courtyardPlane|height)/.test(k))]);}
function diagnosticSource(name){const key=diagnosticKey(name);if(diagnosticCache.has(key))return diagnosticCache.get(key);const c=document.createElement('canvas');c.width=renderer.master.naturalWidth;c.height=renderer.master.naturalHeight;paintOverlay(c,name);diagnosticCache.set(key,c);if(diagnosticCache.size>12)diagnosticCache.delete(diagnosticCache.keys().next().value);return c;}
function spatialThumbnail(name,container){let c=container.querySelector('canvas');if(!c){c=document.createElement('canvas');c.width=336;c.height=189;c.setAttribute('aria-hidden','true');container.append(c);}const key=diagnosticKey(name);if(c.dataset.source===key)return;c.dataset.source=key;const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(diagnosticSource(name),0,0,c.width,c.height);}
function renderNodes(){const mode=state.primary;technicalRow.show(mode,nav=>{
 const names=mode==='Scene'?['Clean','Boat','Water','Together','Composed']:mode==='Lighting'?['Unlit','Masks','Influence','Lit','Composed']:['Depth','Walkable Surface','Occlusion','Composed'];
 for(const name of names)nav.append(node(name,[]));const button=circle('Developer UI','code',false);button.classList.add('developer');button.onclick=()=>dev.click();nav.append(button);
 },nav=>updateNodePreviews(nav,mode));}
function updateNodePreviews(nav,mode){const t=state.time;for(const b of nav.querySelectorAll('.layer')){const name=b.dataset.layer,thumb=b.querySelector('.thumbnail');let images=[],diagnostic=null;
 if(mode==='Scene'){images=name==='Clean'?[clean(t)]:name==='Boat'?[clean(t),boat(t)]:name==='Water'?[photo(t),waterDiagnostic]:[clean(t),boat(t)];thumb.classList.toggle('boat-context',name==='Boat');}
 else if(mode==='Lighting'){if(name==='Masks')diagnostic=name;else if(name==='Influence'){images=[photo(t)];diagnostic=name;}else images=[name==='Unlit'?asset('harbor_night_all_off.jpg'):name==='Lit'?asset('harbor_night_all_on.jpg'):photo(t)];}
 else{if(name==='Walkable Surface'||name==='Occlusion')diagnostic=name;else images=name==='Depth'?[asset('depth.jpg')]:[clean(t),boat(t)];}
 const existing=[...thumb.querySelectorAll('img')];images.forEach((src,i)=>{let im=existing[i];if(!im){im=new Image();im.alt='';im.draggable=false;thumb.append(im);}if(im.getAttribute('src')!==src)im.src=src;});existing.slice(images.length).forEach(im=>im.remove());if(diagnostic)spatialThumbnail(diagnostic,thumb);
 }markNodes();}
''' + s[b:]
s=s.replace("function renderSecondary(){const nav=$('#secondary');nav.replaceChildren();nav.hidden=!state.primary;if(!state.primary)return;", "function renderSecondary(){const key=state.primary?(state.expanded?'capsule:'+state.expanded:state.primary):null;secondaryRow.show(key,nav=>buildSecondary(nav),nav=>{for(const b of nav.querySelectorAll('[data-time]'))b.setAttribute('aria-pressed',b.dataset.time===state.time);for(const b of nav.querySelectorAll('[data-character]')){b.setAttribute('aria-pressed',b.dataset.character===state.character);const src=portraits.get(b.dataset.character);if(src&&!b.querySelector('img'))b.querySelector('svg')?.replaceWith(Object.assign(new Image(),{src,alt:''}));}nav.querySelector('.capsule')?.refresh();if(state.expanded)nav.querySelector('.capsule')?.focus();});}\nfunction buildSecondary(nav){")
s=s.replace("nav.querySelector('.capsule').focus();","nav.querySelector('.capsule')?.focus();")
s=s.replace("b.onclick=()=>selectTime(key);nav.append(b);","b.dataset.time=key;b.onclick=()=>selectTime(key);nav.append(b);")
s=s.replace("update(state[key]);return c;","c.refresh=()=>update(state[key]);update(state[key]);return c;")
# Update existing group attributes/previews even when no group change is needed.
s=s.replace("if(desired===group)return;", "if(desired===group)return;")
s=s.replace("cancelAnimationFrame(animation);++selection;const r=root.getBoundingClientRect();", "stopComparison();const r=root.getBoundingClientRect();")
s=s.replace("cancelAnimationFrame(animation);++selection;reveal(v);", "stopComparison();reveal(v);")
a=s.index('function drawOverlay(');b=s.index('\nconst diagnosticPalette',a)
old=s[a:b]
old=old.replace("function drawOverlay(force=false){if(!force||!lab?.spatial.loaded)return;const c=$('#public-overlay'),x=lab.spatial;c.width=renderer.canvas.width;c.height=renderer.canvas.height;const ctx=c.getContext('2d'),w=c.width,h=c.height;", "function paintOverlay(c,name){const x=lab.spatial;const ctx=c.getContext('2d'),w=c.width,h=c.height;ctx.clearRect(0,0,w,h);")
old=old.replace('state.layer','name').replace('drawLightingDiagnostic(ctx,w,h)','drawLightingDiagnostic(ctx,w,h,name)').replace('uploadDiagnostic(c);','')
s=s[:a]+"function drawOverlay(force=false){if(!force||!lab?.spatial.loaded)return;const source=diagnosticSource(state.layer),c=$('#public-overlay');if(c.width!==source.width)c.width=source.width;if(c.height!==source.height)c.height=source.height;const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(source,0,0);uploadDiagnostic(source);}\n"+old+s[b:]
s=s.replace('function drawLightingDiagnostic(ctx,w,h){','function drawLightingDiagnostic(ctx,w,h,name){').replace("state.layer==='Masks'","name==='Masks'")
# monochromatic Masks; Influence transparency from existing depth-attenuated partition only.
a=s.index("if(name==='Masks'){const id=p[source]");b=s.index('}x.putImageData',a)
s=s[:a]+"out.data.set([value,value,value,name==='Masks'?255:value],j);"+s[b:]
s=s.replace('// Masks retain the original categorical colors and photographic-energy alpha.\n// Influence remains the existing grayscale depth-attenuated partition view.', '// Masks are monochromatic and opaque. Influence uses existing depth-attenuated\n// partition strength as grayscale and alpha, with no invented falloff.')
s=s.replace("new ResizeObserver(drawOverlay).observe($('#frame'));", "let overlaySize='';new ResizeObserver(entries=>{const r=entries[0].contentRect,key=r.width+'x'+r.height;if(key===overlaySize)return;overlaySize=key;if(renderer.publicComparison>3.5)drawOverlay(true);}).observe($('#frame'));")
s=s.replace("await prepareOcclusion();renderNodes();updatePrimary();window.publicExperience=", "await prepareOcclusion();await preparePreviews();renderNodes();updatePrimary();installMotionInspector();window.publicExperience=")
s=s.replace("{state,lab,switchMode,selectLayer,selectTime,chooseCharacter,drawOverlay}","{state,lab,switchMode,selectLayer,selectTime,chooseCharacter,drawOverlay,motion,motionDefaults,get motionAttributes(){return motionAttributes();},get diagnosticCacheSize(){return diagnosticCache.size;}}")
s += '''
const idle=()=>new Promise(resolve=>{if(window.requestIdleCallback)requestIdleCallback(resolve,{timeout:500});else setTimeout(resolve,0);});
async function preparePreviews(){await Promise.all([asset('depth.jpg'),asset('harbor_night_all_off.jpg'),asset('harbor_night_all_on.jpg'),waterDiagnostic,...times.flatMap(([t])=>[photo(t),clean(t),boat(t)])].map(src=>imageFor(src)));for(const name of ['Masks','Influence','Walkable Surface','Occlusion']){await idle();diagnosticSource(name);}}
const motionFields=[['uiEnterDuration','UI entrance duration',0,600,10],['uiExitDuration','UI exit duration',0,400,10],['uiEnterScale','Entrance scale',.85,1,.01],['technicalRevealDuration','Technical full reveal',0,3000,50],['technicalHoldDuration','Full reveal hold',0,1000,50],['technicalSettleDuration','Comparison settle',0,1500,50],['comparisonRest','Comparison resting position',10,90,1],['photoDuration','Photographic sweep duration',0,2500,50]];
function motionAttributes(){const changed=Object.keys(motion).filter(k=>motion[k]!==motionDefaults[k]);return changed.length?'\\n\\nPublic Interface / Motion\\n'+changed.map(k=>`${k}: ${motionDefaults[k]} → ${motion[k]}`).join('\\n'):'';}
function installMotionInspector(){const section=document.createElement('details');section.id='public-motion-settings';section.innerHTML='<summary>Public Interface Motion</summary><div></div>';const panel=section.querySelector('div');const render=()=>{panel.replaceChildren();for(const [key,label,min,max,step]of motionFields){const el=document.createElement('label');el.className='setting';el.innerHTML=`<span>${label}<output>${motion[key]}</output></span><input aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}" value="${motion[key]}">`;el.querySelector('input').oninput=e=>{motion[key]=Number(e.target.value);el.querySelector('output').textContent=motion[key];};panel.append(el);}for(const [key,label,options]of [['uiEase','UI entrance easing',['cubic-bezier(0.22, 1, 0.36, 1)','ease-out','linear']],['uiExitEase','UI exit easing',['cubic-bezier(0.4, 0, 1, 1)','ease-out','linear']],['photoEase','Photographic easing',['cubic-out','linear']]]){const el=document.createElement('label');el.className='setting';el.textContent=label;const select=document.createElement('select');select.setAttribute('aria-label',label);for(const value of options)select.add(new Option(value,value,false,motion[key]===value));select.onchange=()=>motion[key]=select.value;el.append(select);panel.append(el);}const note=document.createElement('p');note.textContent='Reduced motion: immediate comparison and photographic state; no UI scale. Simulation remains active.';panel.append(note);const reset=document.createElement('button');reset.type='button';reset.textContent='Reset motion defaults';reset.onclick=()=>{Object.assign(motion,motionDefaults);render();};panel.append(reset);};render();$('#copy-footer').before(section);}
'''
p.write_text(s)
p=Path('src/public-ui.css');s=p.read_text();s=s.replace('#secondary>*{animation:appear var(--transition-duration) ease-out}@keyframes appear{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}','')
s+='\n/* Cohesive contextual groups; primary navigation never participates. */\n.context-group{display:flex;align-items:center;justify-content:center;gap:inherit;transform-origin:center;flex:none}.context-group[inert]{pointer-events:none}.thumbnail canvas{position:absolute;inset:0;width:100%;height:100%}#technical>.context-group{gap:calc(10px * var(--ui-scale))}#public-motion-settings{padding:12px 16px;border-top:1px solid var(--divider)}#public-motion-settings summary{cursor:pointer}#public-motion-settings select{display:block;width:100%;margin-top:5px}\n'
p.write_text(s)
p=Path('src/lab.js');s=p.read_text();s=s.replace("function inspectorTick(){const changes=", "function inspectorTick(){if(document.body.hasAttribute('data-public-experience')&&$('inspector').hidden){requestAnimationFrame(inspectorTick);return;}const changes=")
s=s.replace("$('copy-attributes').disabled=!changes.length", "$('copy-attributes').disabled=!changes.length&&!window.publicExperience?.motionAttributes")
s=s.replace('attributesText(scene.name,changes)',"(attributesText(scene.name,changes)+(window.publicExperience?.motionAttributes||''))")
p.write_text(s)
