// Shared with the established public technical RGB/CMY diagnostics.
export const diagnosticPalette=[[255,48,48],[0,229,255],[255,0,212],[48,96,255],[0,240,80],[255,255,0]];
export const diagnosticPaletteGLSL=`vec3 precipitationDiagnosticColor(float value){float i=floor(clamp(value,0.,.9999)*6.);if(i<.5)return vec3(1.,.188235,.188235);if(i<1.5)return vec3(0.,.898039,1.);if(i<2.5)return vec3(1.,0.,.831373);if(i<3.5)return vec3(.188235,.376471,1.);if(i<4.5)return vec3(0.,.941176,.313725);return vec3(1.,1.,0.);}`;
export const precipitationLightingGLSL=`
// Light energy only enhances a independently visible population. No position,
// density, speed or direction enters this response.
vec3 precipitationLight(vec2 p,float distance,float kind,float softness){if(envNight<.5)return vec3(0.);vec4 ids=envCandidates(p);vec3 c=envPrecipitationSource(ids.r,p,distance,kind,softness)+envPrecipitationSource(ids.g,p,distance,kind,softness)+envPrecipitationSource(ids.b,p,distance,kind,softness)+envPrecipitationSource(ids.a,p,distance,kind,softness);return c/(1.+dot(c,vec3(.2126,.7152,.0722))*.20);}
float precipitationGain(float ambient,float enhancement,float response){return max(0.,ambient)+max(0.,enhancement)*clamp(response,0.,1.);}
${diagnosticPaletteGLSL}`;
export const snowParticleCapacity=26000;
export function snowDensityThreshold(intensity,density){return Math.min(.98,Math.pow(Math.max(0,Math.min(1,intensity/5)),1.65)*Math.max(0,density)*.95);}
