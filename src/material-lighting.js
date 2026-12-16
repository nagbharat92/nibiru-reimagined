// Estimated photographic material data, not physical render buffers.
export const materialDefaults={materialEnabled:false,materialStrength:.2,materialUseAlbedo:false,materialUseNormal:true,materialUseRoughness:true,materialUseAo:false,materialNormalFlipY:false,materialAlbedoStrength:.15,materialNormalStrength:.5,materialRoughnessStrength:.3,materialAoStrength:.2,materialDayStrength:.025,materialLocalStrength:.15,materialSpecularStrength:.08,materialLightAzimuth:135,materialLightElevation:45};
export const materialUniforms=['materialAtlas',...Object.keys(materialDefaults),'materialLightDirection'];
export const materialGLSL=`
uniform sampler2D materialAtlas;
uniform float materialEnabled,materialStrength,materialUseAlbedo,materialUseNormal,materialUseRoughness,materialUseAo,materialNormalFlipY,materialAlbedoStrength,materialNormalStrength,materialRoughnessStrength,materialAoStrength,materialDayStrength,materialLocalStrength,materialSpecularStrength,materialLightAzimuth,materialLightElevation;
uniform vec3 materialLightDirection;
vec3 materialSample(vec2 p,float tile){vec2 q=clamp(p,photoTexel*.5,vec2(1.)-photoTexel*.5);return texture2D(materialAtlas,q*.5+vec2(mod(tile,2.),floor(tile*.5))*.5).rgb;}
vec3 materialAwareLighting(vec2 p,vec3 color){
 if(materialEnabled<.5||materialStrength<=0.)return color;
 // Bypass water and animated-boat surfaces: camera-registered maps are static.
 if(texture2D(waterMask,p).r>.5)return color;
 vec3 raw=materialSample(p,1.)*2.-1.;float valid=step(.2,length(raw))*step(-.1,raw.z);vec3 n=normalize(raw+vec3(0.,0.,.00001));if(materialNormalFlipY>.5)n.y=-n.y;
 n=normalize(mix(vec3(0.,0.,1.),n,materialUseNormal*materialNormalStrength*valid));
 vec3 albedo=toLinear(materialSample(p,0.));
 vec3 reflectance=mix(vec3(.5),clamp(albedo,0.,1.),materialUseAlbedo*materialAlbedoStrength);
 float rough=mix(.65,materialSample(p,2.).r,materialUseRoughness*materialRoughnessStrength);
 float ao=mix(1.,materialSample(p,3.).r,materialUseAo*materialAoStrength);
 vec3 local=photographicArtificial(p)*materialLocalStrength*nightState;
 vec3 day=vec3(materialDayStrength)*(1.-nightState);
 float diffuse=max(0.,dot(n,materialLightDirection));
 // Specular and AO affect only this new contribution, never baked plates.
 vec3 halfVector=normalize(materialLightDirection+vec3(0.,0.,1.));
 float wet=clamp(rainEnabled*rainWetness*.15,0.,.5);rough=mix(rough,max(.12,rough*.5),wet);
 float spec=pow(max(0.,dot(n,halfVector)),mix(64.,4.,rough))*materialSpecularStrength*(1.-rough);
 vec3 add=(day+local)*(reflectance*diffuse*ao+vec3(spec));
 return toSRGB(toLinear(color)+min(add*materialStrength,vec3(.12)));
}
`;
export class MaterialLighting{
 constructor(renderer){this.r=renderer;this.ready=false;}
 async initialize(){const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Cannot load registered material atlas'));img.src='/public/scenes/harbor/materials/harbor_materials_atlas.png';});if(img.naturalWidth!==2688||img.naturalHeight!==1512)throw Error('Material atlas registration dimensions mismatch');const g=this.r.gl;this.texture=g.createTexture();g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,this.texture);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,img);for(const p of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,p,g.LINEAR);for(const p of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,p,g.CLAMP_TO_EDGE);this.ready=true;this.restore();}
 bind(){const g=this.r.gl,u=this.r.uniforms,s=this.r.settings;g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,this.texture||this.r.originalTextures[2]);g.uniform1i(u.materialAtlas,2);for(const k of Object.keys(materialDefaults))g.uniform1f(u[k],k==='materialEnabled'?+(this.ready&&s[k]):+s[k]);const a=s.materialLightAzimuth*Math.PI/180,e=s.materialLightElevation*Math.PI/180;g.uniform3f(u.materialLightDirection,Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e));}
 restore(){const g=this.r.gl;g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,(this.r.rigid?.active?this.r.rigid.textures.depth:this.r.originalTextures[2]));}
}
