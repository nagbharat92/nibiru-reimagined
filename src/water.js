// Independent photographic-water clock and influence hook. Future weather may
// change these multipliers without changing masking, texture sampling or fog.
export class WaterMotion {
 constructor(){this.phase=0;this.paused=false;this.influence={strength:1,speed:1,directionOffset:0};}
 values(settings){return {strength:Math.max(0,settings.waterStrength*this.influence.strength),speed:Math.max(0,settings.waterSpeed*this.influence.speed),scale:settings.waterScale,direction:settings.waterDirection+this.influence.directionOffset};}
 isAnimating(settings){const v=this.values(settings);return settings.waterEnabled&&!settings.waterShowMask&&v.strength>0&&v.speed>0&&!this.paused;}
 advance(dt,settings){if(this.isAnimating(settings))this.phase+=Math.min(.05,Math.max(0,dt))*this.values(settings).speed;return this.phase;}
 reset(){this.phase=0;}
}
export function waterPerspective(imageY){const distance=Math.max(.07,imageY-.5);return {distance,horizontalScale:Math.min(1,distance/.5),verticalScale:Math.min(1,distance/.5)**2};}
export const waterGLSL=`

uniform float waterEnabled,waterStrength,waterTime,waterScale,waterDirection,waterShowMask;
vec4 waterRegion(vec2 p){return texture2D(waterMask,(floor(p/photoTexel)+.5)*photoTexel);}
vec3 sampleInsideWater(vec2 p,vec2 deltaPx,vec3 original,vec4 region){
 float allowance=max(0.,region.b*16.-2.25)*.45;
 float magnitude=length(deltaPx);deltaPx*=min(1.,allowance/max(.0001,magnitude));
 vec2 q=clamp(p+deltaPx*photoTexel,photoTexel*.5,vec2(1.)-photoTexel*.5);
 vec4 candidate=waterRegion(q);
 // The source sample's entire bilinear footprint stays in safe water. An
 // invalid candidate falls back to the untouched local photograph, never land.
 if(candidate.r<.99||candidate.b*16.<1.6)return original;
 return photographicBase(q);
}
vec3 photographicWater(vec2 p,vec3 original){
 if(waterEnabled<.5||waterStrength<=0.||waterShowMask>.5)return original;
 vec4 region=waterRegion(p);if(region.r<.99||region.g<=0.)return original;
 float distance=max(.07,.5-p.y),perspective=min(1.,distance/.5);
 vec2 plane=vec2((p.x-.5)*(photoTexel.y/photoTexel.x)/distance,.75/distance);
 float angle=waterDirection*.01745329252;
 // All three families propagate forward around the chosen direction.
 // Advecting sidebands bend/break the crests instead of a rigid sine grid.
 vec2 d0=vec2(cos(angle),sin(angle)),d1=vec2(cos(angle+.35),sin(angle+.35)),d2=vec2(cos(angle-.47),sin(angle-.47));
 float scale=max(.15,waterScale);
 float along=dot(plane,d0),across=dot(plane,vec2(-d0.y,d0.x));
 float a=along*42./scale-waterTime*2.10+.45*sin(across*7.3/scale-waterTime*.37)+.23*sin(along*13.7/scale-waterTime*.77);
 float b=dot(plane,d1)*71./scale-waterTime*3.07+1.9+.35*sin(across*11.1/scale-waterTime*.53);
 float c=dot(plane,d2)*29./scale-waterTime*1.41+4.1+.28*sin(along*5.9/scale-waterTime*.31);
 float packet=.82+.18*sin(along*6.4/scale-waterTime*.51+.6*cos(across*3.7/scale));
 float height=(sin(a)*.56+sin(b)*.28+sin(c)*.16)*packet;
 vec2 slope=(d0*cos(a)*.56+d1*cos(b)*.28+d2*cos(c)*.16)*packet;
 // Retain the original source-pixel distance clamp and candidate validation.
 // Strong settings express themselves through travelling crests as well as
 // displacement, so the safety clamp cannot silently flatten the range.
 vec2 deltaPx=vec2(slope.x*4.0*perspective,slope.y*1.6*perspective*perspective)*waterStrength*region.g*(nightState>.5?reflectionDistortion:1.);
 vec3 shifted=sampleInsideWater(p,deltaPx,original,region);
 float crest=pow(smoothstep(.05,.92,height),2.);
 float luminance=dot(shifted,vec3(.2126,.7152,.0722));
 float glint=(crest-.10)*.065*waterStrength*region.g*(nightState>.5?reflectionDistortion:1.);
 shifted*=1.+height*.018*waterStrength*region.g*(nightState>.5?reflectionDistortion:1.);
 // Moving sky-colored glints are tied to the same travelling crest, not
 // pinned to bright baked foam. The texture itself never globally scrolls.
 shifted+=vec3(.82,1.,.93)*glint*(.45+.55*smoothstep(.03,.35,luminance));
 return clamp(shifted,0.,1.);
}
vec3 waterMaskDiagnostic(vec2 p,vec3 color){
 if(waterShowMask<.5)return color;
 vec4 region=waterRegion(p);
 return mix(color,vec3(.12,.69,.80),region.r*(.22+.25*region.g));
}
`;
