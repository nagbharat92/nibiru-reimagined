// Runtime photographic extraction uses the accepted boat matte, never new masks.
export const snowAssetNames=['harbor_snow_overcast_master.jpg','harbor_snow_overcast_boat_removed.jpg','harbor_snow_night_all_off.jpg','harbor_snow_night_all_on.jpg','harbor_snow_night_boat_removed_all_off.jpg','harbor_snow_night_boat_removed_all_on.jpg'];
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055;
function lightAtlas(off,on,w,h,matte=null){const a=canvas(w,h),b=canvas(w,h),atlas=canvas(w*2,h);a.getContext('2d').drawImage(on,0,0);b.getContext('2d').drawImage(off,0,0);const x=a.getContext('2d'),pa=x.getImageData(0,0,w,h),pb=b.getContext('2d').getImageData(0,0,w,h),delta=x.createImageData(w,h);for(let i=0;i<pa.data.length;i+=4){const v=[0,1,2].map(j=>linear(pa.data[i+j]/255)-linear(pb.data[i+j]/255)),positive=v.map(n=>Math.max(0,n)),lum=p=>p[0]*.2126+p[1]*.7152+p[2]*.0722,valid=Math.max(0,Math.min(1,lum(v)/Math.max(1e-9,lum(positive))));for(let j=0;j<3;j++)delta.data[i+j]=Math.round(Math.min(1,srgb(positive[j]*valid))*255);delta.data[i+3]=matte?matte.data[i+3]:255;}const ctx=atlas.getContext('2d');ctx.drawImage(off,0,0);ctx.putImageData(delta,w,0);return atlas;}
function extract(image,matte,w,h){const c=canvas(w,h),x=c.getContext('2d');x.drawImage(image,0,0);x.globalCompositeOperation='destination-in';x.drawImage(matte,0,0);return c;}
export class SnowAssets{
 constructor(renderer){this.renderer=renderer;this.ready=false;this.error='Snow unavailable: the six requested photographic plates are missing.';}
 async initialize(){const manifest=await fetch('/public/scenes/harbor/snow-assets.json').then(r=>r.json());this.missing=manifest.missing;if(!manifest.available)return;const r=this.renderer,boat=r.rigid,w=boat.width,h=boat.height;const images=await Promise.all(snowAssetNames.map(async name=>{const im=new Image();im.src='/public/scenes/harbor/'+name;await im.decode();if(im.naturalWidth!==w||im.naturalHeight!==h)throw Error('Snow plate dimensions do not match Harbor: '+name);return im;}));
 // Manifest is enabled after the lightweight structural registration check.
 const [master,background,off,on,bgOff,bgOn]=images,matte=boat.images.boat,dayBoat=extract(master,matte,w,h),nightOff=extract(off,matte,w,h),nightOn=extract(on,matte,w,h),fullAtlas=lightAtlas(off,on,w,h),backgroundAtlas=lightAtlas(bgOff,bgOn,w,h),boatAtlas=lightAtlas(nightOff,nightOn,w,h,boat.alpha);
 this.images={master,background,dayBoat,off,on,bgOff,bgOn,fullAtlas,backgroundAtlas,boatAtlas};this.textures=Object.fromEntries(Object.entries(this.images).map(([key,im])=>[key,boat.texture(im)]));this.ready=true;this.error=null;
 }
 get active(){const s=this.renderer.settings;return this.ready&&s.weatherType==='Snow'&&s.weatherWinter!==false;}
 get nightAtlas(){return this.renderer.rigid.active?this.textures.backgroundAtlas:this.textures.fullAtlas;}
}
