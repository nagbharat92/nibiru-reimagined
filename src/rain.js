import {weatherUniformDefaults} from './weather.js';
import {diagnosticPaletteGLSL} from './precipitation-lighting.js';
// Surface identity, exposure, weather behavior and airborne visibility are separate.
// Damped radial packets adapted from Axistify liquid-ripple (MIT).
export const rainDefaults={rainEnabled:true,rainFallEnabled:true,rainIntensity:1.25,rainSpeed:1,rainLength:1,windDirection:0,windStrength:0,rainHarborEnabled:true,rainHarbor:1,rainHarborSize:1,rainHarborDensity:1,rainHarborExpansion:1,rainHarborLife:1,rainPuddleEnabled:true,rainPuddle:1,rainPuddleSize:1,rainPuddleDensity:1,rainPuddleExpansion:1,rainPuddleLife:1,rainSpatterEnabled:true,rainSpatterDensity:1,rainSpatterSize:1,rainSpatterStrength:1,rainBoatSpatterEnabled:true,rainBoatSpatterDensity:1,rainBoatSpatterSize:1,rainBoatSpatterStrength:1,rainWetnessEnabled:true,rainWetness:.35,rainDiagnostic:0};
export class RainMotion{
 constructor(){this.phase=0;this.fallPhase=0;this.windTravel=[0,0];this.paused=false;}
 isAnimating(s){return s.rainEnabled&&s.rainIntensity>0&&!this.paused;}
 advance(dt,s){if(this.isAnimating(s)){dt=Math.max(0,Math.min(.05,dt));this.phase+=dt;const travel=dt*Math.max(0,s.rainSpeed);this.fallPhase+=travel;const wind=this.wind(s);for(let i=0;i<2;i++)this.windTravel[i]+=wind[i]*travel;}}
 wind(s){const a=s.windDirection*Math.PI/180;return [Math.sin(a)*s.windStrength,Math.cos(a)*s.windStrength];}
 reset(){this.phase=0;this.fallPhase=0;this.windTravel=[0,0];}
}
export const rainUniforms=[...Object.keys(weatherUniformDefaults),'rainSurfaces','rainExposure','solidSurfaces','rainTime','rainFallTime','rainWind',...Object.keys(rainDefaults).filter(k=>!k.startsWith('wind')),'harborEvents[0]','puddleEvents[0]','harborInverse','courtyardInverse','impactPlaneUnits'];
export const rainGLSL=`
${diagnosticPaletteGLSL}
uniform float weatherDiagnostic,weatherWetSpecular,weatherWetAmbient,weatherRippleVisibility,weatherRippleAmbient,weatherRippleLight,weatherRippleColor;
uniform sampler2D rainExposure;
uniform float rainEnabled,rainIntensity,rainTime,rainHarborEnabled,rainHarbor,rainHarborSize,rainHarborDensity,rainHarborExpansion,rainHarborLife,rainPuddleEnabled,rainPuddle,rainPuddleSize,rainPuddleDensity,rainPuddleExpansion,rainPuddleLife,rainWetnessEnabled,rainWetness,rainDiagnostic;
uniform vec4 harborEvents[48],puddleEvents[32];
uniform mat3 harborInverse,courtyardInverse;
uniform vec2 impactPlaneUnits;
vec2 impactSurface(vec2 p,bool pool){vec3 q=(pool?courtyardInverse:harborInverse)*vec3(p,1.);return q.xy/q.z;}
vec4 puddleRegion(vec2 p){return texture2D(rainSurfaces,(floor(p/photoTexel)+.5)*photoTexel);}
vec4 solidRegion(vec2 p){return texture2D(solidSurfaces,(floor(p/photoTexel)+.5)*photoTexel);}
float exposureAt(vec2 p){return texture2D(rainExposure,p).r;}
vec3 rainSurfaceResponse(vec2 p,vec3 color){
 if(rainEnabled<.5||rainIntensity<=0.||rainWetnessEnabled<.5)return color;
 float amount=min(1.,rainIntensity*.24),wet=solidRegion(p).g*rainWetness*min(1.,rainIntensity)*rainWetnessEnabled;
 if(weatherDiagnostic>3.5&&weatherDiagnostic<4.5){vec3 highlight=precipitationDiagnosticColor(.4);float response=dot(photographicArtificial(p),vec3(.2126,.7152,.0722));return mix(color,highlight,clamp(wet*.22+response*wet*weatherWetSpecular,0.,.85));}
 float dark=min(.38,wet*.12);if(nightState>.5)color=toSRGB(toLinear(color)*(1.-dark)+photographicArtificial(p)*(dark*nightWetHighlightPreservation+wet*weatherWetSpecular*.18)+vec3(weatherWetAmbient*wet));else color*=1.-dark;
 float luminance=dot(color,vec3(.2126,.7152,.0722));
 color=mix(color,vec3(luminance),amount*.055);
 return color*mix(vec3(1.),vec3(.986,.995,1.004),amount);
}
// Boat RGB already includes its own photographic illumination and effective
// mounted-light delta. Never import the removed background's night energy.
vec3 boatRainSurfaceResponse(vec2 p,vec3 color){
 if(rainEnabled<.5||rainIntensity<=0.||rainWetnessEnabled<.5)return color;
 float wet=solidRegion(p).b*rainWetness*min(1.,rainIntensity)*rainWetnessEnabled;
 if(weatherDiagnostic>3.5&&weatherDiagnostic<4.5)return mix(color,precipitationDiagnosticColor(.95),clamp(wet*.28,0.,.85));
 float dark=min(.16,wet*.10);vec3 own=toLinear(color);
 if(nightState>.5)return toSRGB(own*(1.-dark)+movingBoatEnergy(p)*(dark*.45+wet*weatherWetSpecular*.18)+vec3(weatherWetAmbient*wet));
 return color*(1.-dark);
}
vec3 rainImpacts(vec2 p,vec3 color){
 if(rainEnabled<.5||rainIntensity<=0.)return color;
 vec4 wr=waterRegion(p),pr=puddleRegion(p);bool pool=pr.r>.99;
 vec4 region=pool?pr:wr;float strength=pool?rainPuddle:rainHarbor;
 if((pool?rainPuddleEnabled:rainHarborEnabled)<.5||region.r<.99||region.g<=0.||strength<=0.||exposureAt(p)<.015)return color;
 float size=pool?rainPuddleSize:rainHarborSize,expansion=pool?rainPuddleExpansion:rainHarborExpansion,lifetime=pool?rainPuddleLife:rainHarborLife;
 mat3 planeMatrix=pool?courtyardInverse:harborInverse;
 vec3 surfacePoint=planeMatrix*vec3(p,1.);
 if(surfacePoint.z<=.00001)return color;
 vec2 surface=surfacePoint.xy/surfacePoint.z;
 vec2 surfaceX=impactSurface(p+vec2(photoTexel.x,0.),pool),surfaceY=impactSurface(p+vec2(0.,photoTexel.y),pool);
 vec2 slope=vec2(0.);float height=0.;float crests=0.;
 for(int i=0;i<48;i++){
  vec4 event;
  if(pool){if(i>=32)continue;event=puddleEvents[i];}else event=harborEvents[i];
  if(event.z<0.)continue;
  float life=lifetime*mix(.65,1.35,event.w),age=rainTime-event.z;
  if(age<0.||age>life)continue;
  // Inverse planar projection: circular packets live on the actual horizontal
  // plane. Source-pixel aspect, pitch, roll and off-axis distortion are in H.
  float unit=pool?impactPlaneUnits.y:impactPlaneUnits.x;
  vec3 eventPoint=planeMatrix*vec3(event.xy,1.);
  if(eventPoint.z<=.00001)continue;
  vec2 center=eventPoint.xy/eventPoint.z,delta=(surface-center)/unit;
  float d=length(delta),radius=(pool?13.:37.)*size*mix(.75,1.25,event.w);
  vec2 gradient=vec2(length((surfaceX-center)/unit)-d,
                     length((surfaceY-center)/unit)-d);
  float pixelRate=max(.01,length(gradient));
  float width=max((pool?1.05:1.65)*sqrt(size),.7*pixelRate);
  if(d>radius*max(1.3,expansion)+width*5.)continue;
  float progress=age/max(.05,life)*expansion;
  float ring=d-radius*progress;
  // Slower normalized-age decay keeps large rings readable throughout life.
  float temporal=smoothstep(0.,.045,age)*(1.-smoothstep(.65,1.,age/life))*exp(-age/life*.75);
  float envelope=exp(-ring*ring/(width*width))*temporal;
  float phase=ring/max(.7,width)*2.2;
  float h=sin(phase)*envelope;
  float derivative=(cos(phase)*2.2/width-sin(phase)*2.*ring/(width*width))*envelope;
  slope+=gradient/pixelRate*derivative;height+=h;crests+=envelope*cos(phase);
  // Small trailing wave packet emphasizes outward propagation, never a
  // stationary sine field. Its size is independent from the surface mask.
  float trailing=ring+width*3.;
  height+=sin(trailing/width*2.)*exp(-trailing*trailing/(width*width*1.5))*temporal*.24;
 }
 float fade=pool?smoothstep(.5,2.,region.b*16.):region.g;
 float weight=fade*strength;
 vec2 displacement=slope*vec2(pool?1.8:2.8,pool?.5:1.)*weight;
 float allowance=max(0.,region.b*16.-1.75)*.45;
 displacement*=nightState>.5?reflectionRipple:1.;displacement*=min(1.,allowance/max(.0001,length(displacement)));
 vec2 q=clamp(p+displacement*photoTexel,photoTexel*.5,1.-photoTexel*.5);
 vec4 candidate=pool?puddleRegion(q):waterRegion(q);
 if(candidate.r>.99&&candidate.b*16.>1.6)color+=(photographicBase(q)-photographicBase(p))*min(1.,weight);
 // Strong paired crest/trough normals, softer at defaults. This modulation
 // remains expressive after the necessary texture-distance clamp saturates.
 float light=(slope.x*.25+slope.y*.45+crests*.32)*(pool?.065:.055)*weight;
 if(weatherDiagnostic>2.5&&weatherDiagnostic<3.5){float highlight=clamp(abs(light)*8.+abs(height)*.12*weight,0.,.9);return mix(color,precipitationDiagnosticColor(pool?.2:.6),highlight);}
 vec3 rippleColor=vec3(.77,.89,.94);if(nightState>.5){vec3 local=environmentalImpactLight(p);float response=1.-exp(-dot(local,vec3(.2126,.7152,.0722))*5.);vec3 tint=local/max(.001,max(local.r,max(local.g,local.b)));rippleColor=mix(rippleColor,tint,clamp(weatherRippleColor*response,0.,1.))*(weatherRippleAmbient+weatherRippleLight*response);}
 color+=rippleColor*light*weatherRippleVisibility;color*=1.+height*(pool?.065:.045)*weight*weatherRippleVisibility;
 return clamp(color,0.,1.);
}
vec3 rainDiagnosticComposite(vec2 p,vec3 color){
 if(rainDiagnostic<.5||rainEnabled<.5)return color;
 if(rainDiagnostic<1.5)return mix(color,vec3(.12,.75,.85),puddleRegion(p).r*.75);
 if(rainDiagnostic<2.5)return mix(color,vec3(exposureAt(p)),.85);
 if(rainDiagnostic<3.5)return mix(color,vec3(.12,.75,.85),solidRegion(p).r*.75);
 if(rainDiagnostic<4.5)return mix(color,vec3(.2,.85,.35),solidRegion(p).g*.8);
 if(rainDiagnostic<5.5)return color*.55;
 bool pool=rainDiagnostic>6.5;float dots=0.;
 for(int i=0;i<48;i++){vec4 event;if(pool){if(i>=32)continue;event=puddleEvents[i];}else event=harborEvents[i];if(event.z<0.)continue;float d=length((p-event.xy)/photoTexel);dots=max(dots,1.-smoothstep(2.,4.,d));}
 return mix(color,pool?vec3(.95,.60,.2):vec3(.15,.8,1.),dots);
}
`;
