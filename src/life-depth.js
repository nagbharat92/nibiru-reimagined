// Particle-owned normalized distance: 0 near, 1 far. The photograph is inverse
// depth (white near), used separately for occlusion, never to size a billboard.
export const clampDepth=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
export function depthWindow(settings,prefix){const far=clampDepth(settings[prefix+'FarDepthLimit']??1),near=Math.min(far,clampDepth(settings[prefix+'NearDepthLimit']??0));return {near,far,fade:Math.max(0,Math.min(1,settings[prefix+'DepthFade']??.04))};}
export function depthVisibility(distance,{near,far,fade}){if(far<=near||distance<near||distance>far)return 0;if(fade<=0)return 1;const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};return smooth((distance-near)/fade)*smooth((far-distance)/fade);}
// Virtual distance ratio, not metres inferred from uncalibrated relative depth.
// Exponential is continuous, exactly depth-independent at zero falloff.
export function perspectiveScale(distance,falloff){return Math.exp(-Math.max(0,falloff)*clampDepth(distance));}
export function spawnDepth(random,window,center){const inset=Math.min(window.fade,(window.far-window.near)*.2),near=window.near+inset,far=window.far-inset;if(center===undefined)return near+random()*(far-near);const lo=Math.max(near,center-.06),hi=Math.min(far,center+.06);return hi>lo?lo+random()*(hi-lo):near+random()*(far-near);}
export function constrainDepthControl(settings,prefix,key){const near=prefix+'NearDepthLimit',far=prefix+'FarDepthLimit';if(key===near)settings[near]=Math.min(settings[far],clampDepth(settings[near]));if(key===far)settings[far]=Math.max(settings[near],clampDepth(settings[far]));}
