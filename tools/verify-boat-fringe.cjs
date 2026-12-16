const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');

const out=path.resolve(__dirname,'../evidence/public-v2/boat');
fs.mkdirSync(out,{recursive:true});

function luma(rgb){return Math.round((rgb[0]*2126+rgb[1]*7152+rgb[2]*722)/10000);}

(async()=>{
  const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal']});
  const context=await browser.newContext({viewport:{width:1664,height:1000},permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage();
  const result={errors:[],source:null,combos:[]};
  page.on('pageerror',e=>result.errors.push(e.message));

  try{
    await page.goto('http://127.0.0.1:5196/');
    await page.waitForFunction(()=>window.spatialLab?.rigid?.loaded,{timeout:60000});
    await page.evaluate(()=>{
      const s=spatialLab.settings;
      Object.assign(s,{cameraZoom:1.03,boatMotionEnabled:true,boatObjectDepth:0,boatReflectionStrength:.35,environmentState:'Day'});
      spatialLab.renderer.needsDraw=true;
      spatialLab.renderer.render();
    });

    result.source=await page.evaluate(()=>{
      const luma=rgb=>Math.round((rgb[0]*2126+rgb[1]*7152+rgb[2]*722)/10000);
      const boat=spatialLab.rigid.images.boat;
      const canvas=document.createElement('canvas');
      canvas.width=boat.width;
      canvas.height=boat.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(boat,0,0);
      const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const px=(x,y)=>{const i=(y*canvas.width+x)*4;return [data[i],data[i+1],data[i+2],data[i+3]];};
      const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
      const sample=(uv,weighted)=>{
        const x=uv[0]*canvas.width-0.5;
        const y=uv[1]*canvas.height-0.5;
        const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
        const taps=[[0,0],[1,0],[0,1],[1,1]].map(([dx,dy])=>px(clamp(ix+dx,0,canvas.width-1),clamp(iy+dy,0,canvas.height-1)));
        const w=[[1-fx,1-fy],[fx,1-fy],[1-fx,fy],[fx,fy]].map(([ax,ay])=>ax*ay);
        if(!weighted){
          const rgb=[0,0,0];
          for(let i=0;i<4;i++)for(let c=0;c<3;c++)rgb[c]+=taps[i][c]*w[i];
          const alpha=taps.reduce((sum,t,i)=>sum+t[3]*w[i],0);
          return {rgba:rgb,alpha};
        }
        const alpha=taps.reduce((sum,t,i)=>sum+t[3]*w[i],0);
        const rgb=[0,0,0];
        for(let i=0;i<4;i++)for(let c=0;c<3;c++)rgb[c]+=taps[i][c]*taps[i][3]*w[i];
        return {rgba:rgb.map(v=>v/Math.max(.001,alpha)),alpha};
      };
      let partialAlphaPixels=0,brightLowAlphaPixels=0,maxLowAlphaLuma=-1,brightest=null,edgePair=null;
      for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
        const [r,g,b,a]=px(x,y);
        if(a>0&&a<255)partialAlphaPixels++;
        const lum=luma([r,g,b]);
        if(a>0&&a<=8){
          if(lum>maxLowAlphaLuma){maxLowAlphaLuma=lum;brightest={x,y,rgba:[r,g,b,a],luma:lum};}
          if(lum>180)brightLowAlphaPixels++;
        }
      }
      const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
      for(let y=0;y<canvas.height&&!edgePair;y++)for(let x=0;x<canvas.width&&!edgePair;x++){
        const [r,g,b,a]=px(x,y);
        if(!(a>0&&a<=8&&luma([r,g,b])>180))continue;
        for(const [dx,dy] of dirs){
          const nx=x+dx,ny=y+dy;
          if(nx<0||ny<0||nx>=canvas.width||ny>=canvas.height)continue;
          const neighbor=px(nx,ny);
          if(neighbor[3]>=240){
            const mid=[(x+nx+1)/(2*canvas.width),(y+ny+1)/(2*canvas.height)];
            edgePair={low:{x,y,rgba:[r,g,b,a],luma:luma([r,g,b])},opaque:{x:nx,y:ny,rgba:neighbor,luma:luma(neighbor)},mid,naive:sample(mid,false),weighted:sample(mid,true)};
            break;
          }
        }
      }
      const edge=brightest?{uv:[(brightest.x+.5)/canvas.width,(brightest.y+.5)/canvas.height],naive:sample([(brightest.x+.5)/canvas.width,(brightest.y+.5)/canvas.height],false),weighted:sample([(brightest.x+.5)/canvas.width,(brightest.y+.5)/canvas.height],true)}:null;
      return {dims:[canvas.width,canvas.height],partialAlphaPixels,brightLowAlphaPixels,maxLowAlphaLuma:Math.max(0,maxLowAlphaLuma),brightest,edgePair,edge,weightedDeltaLuma:edge?luma(edge.naive.rgba)-luma(edge.weighted.rgba):0};
    });

    assert(result.source.partialAlphaPixels>20000,'expected fractional-alpha rigging');
    assert(result.source.brightLowAlphaPixels>100,'expected bright low-alpha texels');

    const presets=['Day','Sunny','Golden Hour','Night'];
    const strengths=[
      {name:'calm',settings:{boatRockingAmplitude:.35,boatBobbingAmplitude:.9,boatDriftAmplitude:.9,boatMotionIrregularity:.22}},
      {name:'strong',settings:{boatRockingAmplitude:2.1,boatBobbingAmplitude:3.8,boatDriftAmplitude:3.2,boatMotionIrregularity:.78}},
    ];

    for(const preset of presets){
      for(const strength of strengths){
        await page.evaluate(({preset,strength})=>{
          const s=spatialLab.settings;
          Object.assign(s,{environmentState:preset,boatMotionEnabled:true,cameraZoom:1.03,boatObjectDepth:0,boatReflectionStrength:.35,...strength.settings});
          const r=spatialLab.rigid;
          r.diagnostic=0;
          r.neutral=false;
          r.object.enabled=true;
          r.object.paused=false;
          r.object.time=0;
          r.object.pose={x:0,y:0,angle:0};
          for(let i=0;i<120;i++)r.advance(1/60);
          spatialLab.renderer.needsDraw=true;
          spatialLab.renderer.render();
        },{preset,strength});
        const base=`${preset.toLowerCase().replace(/\s+/g,'-')}-${strength.name}`;
        await page.locator('#frame').screenshot({path:path.join(out,`${base}.png`)});
        await page.evaluate(()=>{spatialLab.rigid.diagnostic=1;spatialLab.renderer.render();});
        await page.locator('#frame').screenshot({path:path.join(out,`${base}-isolated.png`)});
        await page.evaluate(()=>{spatialLab.rigid.diagnostic=0;spatialLab.renderer.render();});
        const stats=await page.evaluate(()=>{
          const r=spatialLab.renderer,m=spatialLab.rigid;
          return {environmentState:spatialLab.settings.environmentState,pose:{...m.object.pose},matrix:[...m.matrix],gl:r.gl.getError()};
        });
        assert.equal(stats.environmentState,preset);
        assert.equal(stats.gl,0);
        result.combos.push({preset,strength:strength.name,pose:stats.pose,matrix:stats.matrix});
      }
    }

    fs.writeFileSync(path.join(out,'fringe-audit.json'),JSON.stringify(result,null,2));
    assert.deepEqual(result.errors,[]);
    console.log(JSON.stringify(result,null,2));
  }finally{
    await context.close();
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exit(1);});
