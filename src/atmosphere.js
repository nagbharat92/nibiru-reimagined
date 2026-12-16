// Relative atmospheric distance only: existing inverse depth is white-near.
// No reconstructed geometry, image displacement, texture blur or generated asset.
export function fogAmount(inverseDepth,density,start,falloff) {
  const distance=1-Math.max(0,Math.min(1,inverseDepth));
  if(density<=0||distance<=start)return 0;
  const travel=Math.max(0,Math.min(1,(distance-start)/Math.max(.001,1-start)));
  return -Math.expm1(-density*Math.pow(travel,falloff));
}
export function fogColorRGB(hex) {
  const value=parseInt(hex.slice(1),16);
  return [(value>>16&255)/255,(value>>8&255)/255,(value&255)/255];
}
export const fogGLSL=`
uniform sampler2D fogDepth;
uniform vec2 photoTexel;
uniform float fogEnabled,fogDensity,fogStart,fogFalloff;
uniform vec3 fogColor;uniform float atmosphereNight,fogAmbientBrightness,fogLightScattering;
vec3 environmentalAtmosphere(vec2 p,vec3 photograph,float distance,float amount);
vec3 toLinear(vec3 value){return mix(value/12.92,pow((value+.055)/1.055,vec3(2.4)),step(vec3(.04045),value));}
vec3 toSRGB(vec3 value){return mix(value*12.92,1.055*pow(max(value,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),value));}
float photographicDepth(vec2 p,vec3 centerColor){
 // A one-source-pixel RGB-guided depth filter suppresses JPEG depth noise
 // without smearing the photograph or bleeding across silhouette colors.
 float weighted=texture2D(fogDepth,p).r,weight=1.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  if(x==0&&y==0)continue;
  vec2 q=p+vec2(float(x),float(y))*photoTexel;
  vec3 delta=texture2D(master,q).rgb-centerColor;
  float spatial=(x==0||y==0)?.65:.45;
  float w=spatial*exp(-dot(delta,delta)*120.);
  weighted+=w*texture2D(fogDepth,q).r;weight+=w;
 }
 return weighted/weight;
}
vec3 atmosphericCompositeAtDepth(vec2 p,vec3 photograph,float inverseDepth){
 if(atmosphereNight<.5&&(fogEnabled<.5||fogDensity<=0.))return photograph;
 float distance=1.-clamp(inverseDepth,0.,1.);
 float travel=clamp((distance-fogStart)/max(.001,1.-fogStart),0.,1.);
 float amount=fogEnabled*(1.-exp(-fogDensity*pow(travel,fogFalloff)));
 if(atmosphereNight>.5)return environmentalAtmosphere(p,photograph,distance,amount);
 if(amount<=0.)return photograph;
 return toSRGB(mix(toLinear(photograph),toLinear(fogColor),amount));
}
vec3 atmosphericComposite(vec2 p,vec3 photograph,vec3 originalGuide){
 if(atmosphereNight<.5&&(fogEnabled<.5||fogDensity<=0.))return photograph;
 float distance=1.-photographicDepth(p,originalGuide);
 float travel=clamp((distance-fogStart)/max(.001,1.-fogStart),0.,1.);
 float amount=fogEnabled*(1.-exp(-fogDensity*pow(travel,fogFalloff)));
 if(atmosphereNight>.5)return environmentalAtmosphere(p,photograph,distance,amount);
 if(amount<=0.)return photograph;
 // Atmospheric scattering is mixed in linear light, then encoded back to
 // the photograph's sRGB values. Zero fog bypasses this conversion exactly.
 return toSRGB(mix(toLinear(photograph),toLinear(fogColor),amount));
}
`;
