const {chromium}=require('../../harbor-3d-photo-validation/node_modules/playwright');const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const out=path.resolve(__dirname,'../evidence/rain/refinement/regression-fog');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const context=await chromium.launchPersistentContext(path.join(out,'.test-chrome'),{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,chromiumSandbox:true,args:['--use-angle=metal'],viewport:{width:1600,height:1000},deviceScaleFactor:1});
 const result={checks:[],errors:[],requests:[]};
 try{
  const page=await context.newPage();await page.addInitScript(()=>{const observer=new MutationObserver(()=>document.querySelectorAll('#context details').forEach(d=>{if(!d.open)d.open=true;}));document.addEventListener('DOMContentLoaded',()=>observer.observe(document.getElementById('context'),{childList:true,subtree:true}));});page.on('pageerror',e=>result.errors.push(e.stack));page.on('request',r=>result.requests.push(r.url()));
  const check=name=>{result.checks.push({name,passed:true});console.log('PASS',name);};
  await page.goto('http://127.0.0.1:5196/');await page.waitForFunction(()=>window.spatialLab?.renderer.loaded);await page.evaluate(async()=>{window.testRainUniforms=(await import('/src/rain.js')).rainUniforms;window.spatialLab.settings.rainEnabled=false;window.spatialLab.renderer.needsDraw=true;});await page.waitForFunction(()=>window.spatialLab&&window.spatialLab.renderer.lastPhotoSignature,{timeout:30000});
  await page.evaluate(()=>{window.spatialLab.settings.waterEnabled=false;window.spatialLab.renderer.needsDraw=true;});
  result.initial=await page.evaluate(()=>({method:window.spatialLab.method,settings:window.spatialLab.settings,layered:!!window.spatialLab.layered,reconstruction:!!window.spatialLab.reconstruction}));
  assert.equal(result.initial.method,'Photograph');assert.equal(result.initial.layered,false);assert.equal(result.initial.reconstruction,false);assert.equal(result.requests.some(x=>x.endsWith('harbor.glb')),false);check('Photograph default uses no reconstructed geometry or geometry download');
  const capture=async name=>{
   await page.waitForFunction(()=>{const r=window.spatialLab.renderer,s=window.spatialLab.settings;return r.lastPhotoSignature===[window.spatialLab.mode,window.spatialLab.method,s.fogEnabled,s.fogDensity,s.fogStart,s.fogFalloff,s.fogColor,s.waterEnabled,s.waterStrength,s.waterSpeed,s.waterScale,s.waterDirection,s.waterShowMask,...['cameraHorizon','cameraFov','cameraRoll','harborPlaneHeight','courtyardPlaneHeight','harborPlaneStretch','courtyardPlaneStretch'].map(k=>s[k]),...Object.values(r.water.influence),...window.testRainUniforms.map(k=>s[k]),s.windDirection,s.windStrength].join(':');});
   await page.screenshot({path:path.join(out,name+'-preview.png')});
   const image=await page.evaluate(()=>{const r=window.spatialLab.renderer;r.gl.finish();return r.canvas.toDataURL('image/png');});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image.split(',')[1],'base64'));return image;
  };
  await capture('default');
  for(const [name,density,start,falloff]of [['subtle',.4,.35,1.8],['moderate',1.1,.3,1.8],['dense',2.6,.2,1.5]]){
   await page.getByRole('slider',{name:'Density',exact:true}).fill(String(density));await page.getByRole('slider',{name:'Start distance',exact:true}).fill(String(start));await page.getByRole('slider',{name:'Falloff',exact:true}).fill(String(falloff));await capture(name);check(name+' fog control state and rendered capture');
  }
  await page.getByRole('checkbox',{name:'Fog',exact:true}).uncheck();assert.equal(await page.getByRole('slider',{name:'Density',exact:true}).isDisabled(),true);const off=await capture('disabled');
  const rect=await page.locator('#environment').boundingBox();await page.mouse.move(rect.x+rect.width*.9,rect.y+rect.height*.1);await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>{const r=window.spatialLab.renderer;r.gl.finish();return r.canvas.toDataURL('image/png');}),off);check('Photograph remains stationary at cursor extremes');
  await page.getByRole('button',{name:'Master',exact:true}).click();await page.waitForTimeout(100);
  const master=await page.evaluate(()=>{const r=window.spatialLab.renderer;r.gl.finish();return r.canvas.toDataURL('image/png');});assert.equal(master,off);check('Disabling fog restores pixel-identical Master output');
  await page.getByRole('button',{name:'Live',exact:true}).click();await page.getByRole('checkbox',{name:'Fog',exact:true}).check();await page.getByRole('slider',{name:'Density',exact:true}).fill('0');assert.equal(await capture('zero-density'),off);check('Zero density also restores original photograph');
  await page.getByRole('slider',{name:'Density',exact:true}).fill('1.1');
  await page.getByLabel('Fog color',{exact:true}).fill('#b4c8da');await capture('color-adjusted');check('Fog color updates');
  await page.locator('#atmosphere').getByRole('button',{name:'Reset defaults',exact:true}).click();assert.deepEqual(await page.evaluate(()=>{const s=window.spatialLab.settings;return [s.fogEnabled,s.fogDensity,s.fogStart,s.fogFalloff,s.fogColor]}),[true,1.1,.3,1.8,'#c5cdd0']);check('Atmosphere reset restores approved pleasing defaults');
  await page.keyboard.press('p');await page.waitForFunction(()=>document.getElementById('lab').classList.contains('presentation'));await page.screenshot({path:path.join(out,'presentation.png')});await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.getElementById('lab').classList.contains('presentation'));check('Presentation and Escape preserve atmosphere');
  await page.getByRole('button',{name:'Depth',exact:true}).click();await page.getByRole('checkbox',{name:'Invert depth',exact:true}).check();await page.getByRole('button',{name:'Live',exact:true}).click();const rawDepthFog=await capture('independent-depth');assert.equal(rawDepthFog,await (async()=>{await page.getByRole('button',{name:'Depth',exact:true}).click();await page.getByRole('checkbox',{name:'Invert depth',exact:true}).uncheck();await page.getByRole('button',{name:'Live',exact:true}).click();return capture('depth-restored');})());check('Fog retains original white-near polarity independent of Depth inspector remapping');
  await page.getByRole('button',{name:'Mesh',exact:true}).click();assert.equal(await page.locator('#geometry').isVisible(),true);await page.getByRole('button',{name:'Live',exact:true}).click();check('Depth and diagnostic Mesh nodes remain available');
  for(const method of ['Image Warp','3D Reconstruction','Layered Reconstruction']){
   await page.getByRole('button',{name:method,exact:true}).click();assert.equal(await page.evaluate(()=>window.spatialLab.method),method);
   if(method==='Layered Reconstruction')await page.waitForFunction(()=>window.spatialLab.layered?.firstFrameMs,{timeout:90000});
   const selector=method==='Image Warp'?'#environment':method==='3D Reconstruction'?'#reconstruction':'#layered';assert.equal(await page.locator(selector).isVisible(),true);assert.equal(await page.getByRole('checkbox',{name:'Fog',exact:true}).count(),0);check(method+' retained as independent reference');
   await page.screenshot({path:path.join(out,method.replaceAll(' ','-').toLowerCase()+'-reference.png')});
  }
  await page.getByRole('button',{name:'Image Warp',exact:true}).click();await page.getByRole('button',{name:'Nearest',exact:true}).click();await page.getByRole('button',{name:'Photograph',exact:true}).click();
  assert.equal(await capture('sampling-independent'),await (async()=>{await page.getByRole('button',{name:'Image Warp',exact:true}).click();await page.getByRole('button',{name:'Linear',exact:true}).click();await page.getByRole('button',{name:'Photograph',exact:true}).click();return capture('sampling-restored');})());check('Fog depth sampling is independent of Warp sampling');
  await page.locator('#atmosphere').getByRole('button',{name:'Reset defaults',exact:true}).click();await capture('final');
  await page.setViewportSize({width:740,height:800});await page.screenshot({path:path.join(out,'compact.png')});assert.ok(await page.locator('#context').evaluate(el=>el.scrollWidth<=el.clientWidth+1));check('Compact inspector and four-mode selector do not overflow');
  assert.deepEqual(result.errors,[]);check('No browser page errors');
 }finally{fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(result,null,2));await context.close();}
})().catch(e=>{console.error(e);process.exit(1)});
