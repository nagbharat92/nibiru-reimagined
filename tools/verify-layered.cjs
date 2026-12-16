const {chromium}=require('../../harbor-3d-photo-validation/node_modules/playwright');const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{execFileSync}=require('child_process');
const out=path.resolve(__dirname,'../evidence/layered');
(async()=>{
 const context=await chromium.launchPersistentContext(path.join(out,'.verify-chrome'),{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,chromiumSandbox:true,args:['--use-angle=metal'],viewport:{width:1600,height:1000},deviceScaleFactor:1});
 const result={tests:[],errors:[],networkErrors:[]};
 try{
  const page=await context.newPage();page.on('pageerror',e=>result.errors.push(e.stack));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))result.networkErrors.push({url:r.url(),status:r.status()});});
  const check=(name,details)=>{result.tests.push({name,passed:true,...details});console.log('PASS',name);};
  await page.goto('http://127.0.0.1:5196/');await page.waitForFunction(()=>window.spatialLab?.layered.firstFrameMs,{timeout:90000});
  result.loading=await page.evaluate(()=>window.spatialLab.layered.stats);assert.equal(await page.evaluate(()=>window.spatialLab.method),'Layered Reconstruction');
  assert.match(result.loading.gpuRenderer,/Apple M1 Pro/);assert.equal(result.loading.renderTriangles,8428790);check('Default layered mode renders all source triangles on Apple GPU');
  assert.equal(await page.getByRole('slider',{name:'Overscan',exact:true}).count(),0);assert.equal(await page.getByRole('slider',{name:'Mesh resolution',exact:true}).count(),0);check('Layered mode hides irrelevant depth/overscan controls');
  const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
  result.memoryBeforeGC=await cdp.send('Performance.getMetrics');
  await cdp.send('HeapProfiler.collectGarbage');result.memoryAfterGC=await cdp.send('Performance.getMetrics');
  const system=await context.browser().newBrowserCDPSession();result.system=await system.send('SystemInfo.getInfo');
  result.processes=await system.send('SystemInfo.getProcessInfo');
  result.rssKiB=execFileSync('/bin/ps',['-o','pid=,rss=,comm=','-p',result.processes.processInfo.map(p=>p.id).join(',')],{encoding:'utf8'});
  const measure=async(name,presentation=false)=>{
   if(presentation){await page.keyboard.press('p');await page.waitForFunction(()=>document.getElementById('lab').classList.contains('presentation'));}
   const rect=await page.locator('#layered').boundingBox();
   await page.evaluate(()=>{const l=window.spatialLab.layered;l.frames=[];l.drawTimes=[];l.gpuTimes=[];l.last=0;});
   const start=Date.now();
   for(let i=0;i<120;i++){
    const x=rect.x+rect.width*(.5+.43*Math.sin(i/12));const y=rect.y+rect.height*(.5+.34*Math.cos(i/15));
    await page.mouse.move(x,y);await page.waitForTimeout(30);
   }
   const stats=await page.evaluate(()=>window.spatialLab.layered.stats);stats.motionElapsedMs=Date.now()-start;
   stats.medianEquivalentFPS=1000/stats.medianFrameMs;
   result[name]=stats;assert.equal(stats.renderTriangles,8428790);assert.ok(stats.drawSamples>50);assert.ok(Math.abs(stats.camera[0])>0||Math.abs(stats.camera[1])>0);check(name+' actual two-axis cursor movement', {buffer:stats.buffer,draws:stats.drawSamples});
   await page.screenshot({path:path.join(out,name+'.png')});
   if(presentation){await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.getElementById('lab').classList.contains('presentation'));}
  };
  await measure('motion');await measure('presentation',true);check('Presentation and Escape preserve the current renderer');
  await page.mouse.move(1595,20);await page.waitForFunction(()=>window.spatialLab.layered.pointer.every(x=>Math.abs(x)<.0001));
  check('Pointer leave smoothly returns to source camera');
  await page.getByRole('slider',{name:'Movement strength',exact:true}).fill('1.5');assert.equal(await page.evaluate(()=>window.spatialLab.settings.strength),1.5);
  await page.getByRole('button',{name:'Reset defaults',exact:true}).click();assert.deepEqual(await page.evaluate(()=>({strength:window.spatialLab.settings.strength,pointer:window.spatialLab.layered.pointer})),{strength:1,pointer:[0,0]});check('Movement strength and reset');
  await page.getByRole('checkbox',{name:'Cursor parallax',exact:true}).uncheck();const r=await page.locator('#layered').boundingBox();await page.mouse.move(r.x+r.width*.9,r.y+r.height*.2);await page.waitForFunction(()=>window.spatialLab.layered.pointer.every(x=>Math.abs(x)<.0001));
  assert.ok(await page.evaluate(()=>window.spatialLab.layered.camera.position.toArray().every(x=>Math.abs(x)<1e-6)));await page.getByRole('checkbox',{name:'Cursor parallax',exact:true}).check();check('Cursor parallax toggle');
  await page.getByRole('button',{name:'Mesh',exact:true}).click();await page.waitForFunction(()=>window.spatialLab.layered.inspection&&window.spatialLab.layered.thumbnailKey==='mesh:Textured');
  assert.equal(await page.getByRole('slider',{name:'Near range',exact:true}).count(),0);
  result.meshTextured=await page.evaluate(()=>window.spatialLab.layered.stats);await page.screenshot({path:path.join(out,'mesh-textured.png')});
  for(const style of ['Solid','Wireframe','Textured']){
   await page.getByRole('button',{name:style,exact:true}).click();await page.waitForFunction(style=>window.spatialLab.layered.thumbnailKey==='mesh:'+style,style,{timeout:60000});
   result['mesh'+style]=await page.evaluate(()=>window.spatialLab.layered.stats);await page.screenshot({path:path.join(out,'mesh-'+style.toLowerCase()+'.png')});
  }
  check('Mesh node inspects the actual full layered geometry in Textured/Solid/Wireframe');
  await page.getByRole('button',{name:'Live',exact:true}).click();
  for(const method of ['Image Warp','3D Reconstruction']){
   await page.getByRole('button',{name:method,exact:true}).click();assert.equal(await page.evaluate(()=>window.spatialLab.method),method);
   const canvas=method==='Image Warp'?'#environment':'#reconstruction';assert.equal(await page.locator(canvas).isVisible(),true);
   const rect=await page.locator(canvas).boundingBox();await page.mouse.move(rect.x+rect.width*.7,rect.y+rect.height*.4);await page.waitForTimeout(800);
   if(method==='Image Warp'){await page.getByRole('button',{name:'Nearest',exact:true}).click();assert.equal(await page.evaluate(()=>window.spatialLab.renderer.depthSampling),'Nearest');await page.getByRole('button',{name:'Linear',exact:true}).click();}
   else assert.ok((await page.evaluate(()=>window.spatialLab.reconstruction.stats)).frames>0);
   await page.screenshot({path:path.join(out,method==='Image Warp'?'warp-regression.png':'reconstruction-regression.png')});
   await page.getByRole('button',{name:'Mesh',exact:true}).click();assert.equal(await page.locator(method==='Image Warp'?'#geometry':'#reconstruction').isVisible(),true);
   await page.getByRole('button',{name:'Live',exact:true}).click();check(method+' Live and Mesh regression');
  }
  await page.getByRole('button',{name:'Layered Reconstruction',exact:true}).click();
  for(const node of ['Master','Depth']){await page.getByRole('button',{name:node,exact:true}).click();assert.equal(await page.locator('#layered').isVisible(),false);assert.equal(await page.locator('#environment').isVisible(),true);check(node+' source inspection remains independent');}
  await page.getByRole('button',{name:'Live',exact:true}).click();await page.getByRole('button',{name:'Reset defaults',exact:true}).click();await page.mouse.move(1595,20);
  await page.waitForFunction(()=>window.spatialLab.layered.camera.position.toArray().every(x=>Math.abs(x)<1e-6));await page.screenshot({path:path.join(out,'final-preview.png')});
  await page.setViewportSize({width:740,height:800});await page.screenshot({path:path.join(out,'compact-preview.png')});
  assert.ok((await page.locator('#context').evaluate(el=>el.scrollWidth-el.clientWidth))<2);check('Compact layout has no control overflow');
  await page.setViewportSize({width:1600,height:1000});result.final=await page.evaluate(()=>window.spatialLab.layered.stats);
  assert.deepEqual(result.errors,[]);assert.deepEqual(result.networkErrors,[]);check('No page or application-resource errors');
 }finally{fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(result,null,2));await context.close();}
})().catch(e=>{console.error(e);process.exit(1)});
