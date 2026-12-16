// Public interface motion only. Environmental simulation keeps its own clocks.
export const motionDefaults=Object.freeze({idleDelay:3000,idleDuration:1200,idleRestoreDuration:200,idleOpacity:.35,idleScale:.75,idleOffsetY:-8,idleProximity:28,idleEase:'cubic-bezier(0.22, 1, 0.36, 1)',uiEnterDuration:220,uiExitDuration:120,uiEnterScale:.94,uiEase:'cubic-bezier(0.22, 1, 0.36, 1)',uiExitEase:'cubic-bezier(0.4, 0, 1, 1)',technicalRevealDuration:1500,technicalHoldDuration:250,technicalSettleDuration:650,comparisonRest:75,photoDuration:1000,photoEase:'cubic-out',reducedMotion:'immediate'});
export const motion={...motionDefaults};
export const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
export const easeOut=t=>1-(1-t)**3;
// One owner per contextual row. Detached groups retain DOM and event identities.
export function createContextRow(nav){
 nav.hidden=true;nav.inert=true;
 const groups=new Map();let current=null,desired=null,animation=null,revision=0,pendingReady=()=>{};
 function show(key,build,ready=()=>{}){
  pendingReady=ready;
  const group=key===null?null:(groups.get(key)||(()=>{const el=document.createElement('div');el.className='context-group';el.dataset.context=key;build(el);groups.set(key,el);return el;})());
  if(desired===group){if(current===group&&group)ready(group);return;}desired=group;const id=++revision;
  const style=current?getComputedStyle(current):null,opacity=style?.opacity??1,transform=style?.transform??'none';animation?.cancel();animation=null;
  if(group&&group===current){group.inert=false;ready(group);if(!reducedMotion.matches){animation=group.animate([{opacity,transform},{opacity:1,transform:'scale(1)'}],{duration:motion.uiEnterDuration,easing:motion.uiEase});animation.finished.then(()=>{if(id===revision)animation=null;}).catch(()=>{});}return;}
  function enter(){if(id!==revision)return;current=group;nav.replaceChildren(...(group?[group]:[]));nav.hidden=!group;nav.inert=!group;
   if(!group)return;group.inert=false;group.style.opacity='';ready(group);
   if(!reducedMotion.matches){animation=group.animate([{opacity:0,transform:`scale(${motion.uiEnterScale})`},{opacity:1,transform:'scale(1)'}],{duration:motion.uiEnterDuration,easing:motion.uiEase});animation.finished.then(()=>{if(id===revision){animation=null;group.style.opacity='';}}).catch(()=>{});}
  }
  if(current&&!reducedMotion.matches&&Number(opacity)>0){current.inert=true;animation=current.animate([{opacity,transform},{opacity:0,transform}],{duration:motion.uiExitDuration*Number(opacity),easing:motion.uiExitEase,fill:'forwards'});animation.finished.then(()=>{if(id!==revision)return;animation.cancel();animation=null;enter();}).catch(()=>{});}else enter();
 }
 reducedMotion.addEventListener('change',()=>{if(!reducedMotion.matches||!animation)return;++revision;animation.cancel();animation=null;current=desired;nav.replaceChildren(...(current?[current]:[]));nav.hidden=!current;nav.inert=!current;if(current){current.inert=false;pendingReady(current);}});
 return {show,groups};
}

// Animate only the primary row. The untransformed shell owns proximity geometry.
export function createIdleNavigation(nav,shell,viewport,isSelected){
 let timer=0,animation=null,near=false,selected=Boolean(isSelected()),idle=false;
 function paint(retreat){idle=retreat;nav.dataset.idle=String(retreat);const current=getComputedStyle(nav),from={opacity:current.opacity,transform:current.transform};animation?.cancel();animation=null;
  const to={opacity:retreat?motion.idleOpacity:1,transform:retreat&&!reducedMotion.matches?`translateY(${motion.idleOffsetY}px) scale(${motion.idleScale})`:'translateY(0px) scale(1)'};
  Object.assign(nav.style,to);const duration=reducedMotion.matches?0:retreat?motion.idleDuration:motion.idleRestoreDuration;
  if(duration){const next=nav.animate([from,to],{duration,easing:motion.idleEase});animation=next;next.finished.then(()=>{if(animation===next)animation=null;}).catch(()=>{});}
 }
 const focused=()=>nav.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
 function schedule(){clearTimeout(timer);timer=0;if(!selected&&!near&&!focused())timer=setTimeout(()=>{timer=0;if(!selected&&!near&&!focused())paint(true);},motion.idleDelay);}
 function wake(){clearTimeout(timer);timer=0;if(idle)paint(false);}
 function sync(){const next=Boolean(isSelected());if(next!==selected){selected=next;if(selected)wake();else schedule();}else if(selected||near||focused())wake();}
 viewport.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;const r=shell.getBoundingClientRect(),padding=motion.idleProximity,next=e.clientX>=r.left-padding&&e.clientX<=r.right+padding&&e.clientY>=r.top-padding&&e.clientY<=r.bottom+padding;if(next===near)return;near=next;if(near)wake();else schedule();},{passive:true});
 viewport.addEventListener('pointerleave',()=>{near=false;schedule();});
 nav.addEventListener('focusin',wake);nav.addEventListener('focusout',()=>queueMicrotask(()=>{if(!focused())schedule();}));
 const refresh=()=>{sync();if(idle&&!selected&&!near&&!focused())paint(true);else schedule();};
 reducedMotion.addEventListener('change',()=>paint(idle));schedule();nav.dataset.idle='false';
 return {sync,refresh,get idle(){return idle;}};
}
