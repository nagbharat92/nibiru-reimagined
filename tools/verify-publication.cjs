const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=process.env.PUBLICATION_URL||'http://127.0.0.1:5197/nibiru-reimagined/';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),args:['--use-angle=metal']});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],bad=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400)bad.push(`${r.status()} ${r.url()}`);});
 page.on('requestfailed',r=>bad.push(`${r.failure()?.errorText} ${r.url()}`));
 const pass=s=>console.log('PASS '+s);
 try{
  await page.goto(url);await page.waitForFunction(()=>window.publicExperience,{timeout:120000});
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('body').getAttribute('data-public-experience'),'true');
  assert(await page.locator('#asset-error').isHidden());pass('Finished demo initializes under Pages base');
  const time=async name=>{await page.evaluate(n=>publicExperience.selectTime(n),name);await page.waitForFunction(()=>!spatialLab.renderer.publicTransition);};
  const mode=async name=>{await page.evaluate(n=>{if(publicExperience.state.primary!==n)publicExperience.switchMode(n);},name);await page.waitForFunction(n=>document.querySelector('#secondary .context-group')?.dataset.context===n,name);};
  const inspect=async name=>{await page.evaluate(n=>publicExperience.selectLayer(n),name);await page.waitForFunction(n=>publicExperience.state.layer===n,name);};
  for(const t of ['Day','Sunny','Golden Hour','Night']){await time(t);assert.equal(await page.evaluate(()=>publicExperience.state.time),t);}pass('All four photographic presets');
  await mode('Scene');for(const n of ['Clean','Boat','Water','Together','Composed'])await inspect(n);pass('Scene technical breakdowns');
  await mode('Lighting');for(const n of ['Unlit','Masks','Influence','Lit','Composed'])await inspect(n);
  for(const name of ['Windows','Lamps','Glow','Insects','Dust']){await page.locator('#secondary').getByRole('button',{name,exact:true}).click();assert(await page.locator('#secondary [role=slider]').isVisible());await page.getByRole('button',{name:'Close controls',exact:true}).click();}pass('Lighting controls and breakdowns');
  await mode('Weather');
  for(const weather of ['Rain','Snow']){
   await page.evaluate(w=>publicExperience.selectWeather(w),weather);await page.waitForFunction(()=>!spatialLab.renderer.publicTransition);
   assert.equal(await page.evaluate(()=>publicExperience.state.weather),weather);
   if(weather==='Snow')assert(await page.evaluate(()=>spatialLab.renderer.snowAssets.ready));
   const stages=weather==='Rain'?['Clean','Rain','Impacts','Ripples','Wetness','Composed']:['Clean','Snow','Snowflakes','Composed'];
   for(const s of stages)await inspect(s);
   await page.getByRole('button',{name:'Close controls',exact:true}).click();
  }await page.evaluate(()=>publicExperience.selectWeather('None'));await page.waitForFunction(()=>!spatialLab.renderer.publicTransition);pass('Rain, snow, photographic winter assets and weather breakdowns');
  await mode('Explore');for(const id of ['Male_Adult_04','Male_Adult_01','Female_Adult_03']){
   await page.evaluate(id=>publicExperience.chooseCharacter(id),id);
   await page.waitForFunction(id=>spatialLab.spatial.character.active&&publicExperience.state.character===id,id);
  }
  for(const n of ['Depth','Walkable Surface','Occlusion','Composed'])await inspect(n);
  const route=await page.evaluate(()=>{const x=spatialLab.spatial;x.moveToUV([.465,.812],{feedback:false});return {active:x.character.active,destination:x.destination,path:x.path.length};});assert(route.active&&route.destination);pass('Three character models, navigation and spatial breakdowns');
  await page.getByRole('button',{name:'Made With',exact:true}).click();assert(await page.locator('#made-with-overlay').isVisible());
  const notices=await page.evaluate(async()=>{const {licenseNotices}=await import('./src/made-with-data.js');return Promise.all(licenseNotices.map(async([name,url])=>({name,status:(await fetch(url)).status})));});assert(notices.every(n=>n.status===200),JSON.stringify(notices));
  const links=await page.locator('#made-with-overlay a').evaluateAll(a=>a.map(n=>n.href));assert(links.length>15&&links.every(u=>u.startsWith('https://')));await page.getByRole('button',{name:'Close Made With',exact:true}).click();pass('Made With credits, research links and all license notices');
  for(const [width,height]of [[1440,900],[2560,1080],[640,480],[390,844]]){await page.setViewportSize({width,height});const f=await page.locator('#playground').boundingBox();assert(Math.abs(f.width/f.height-16/9)<.02);assert(f.width<=width+1&&f.height<=height+1);}pass('Desktop, ultrawide, tablet and phone framing');
  assert.equal(await page.evaluate(()=>spatialLab.renderer.gl.getError()),0);assert.deepEqual(bad,[]);assert.deepEqual(errors,[]);pass('No failed resources, browser errors or WebGL errors');
  if(process.env.CAPTURE_README){await page.setViewportSize({width:1440,height:900});await time('Golden Hour');await page.evaluate(()=>{if(publicExperience.state.primary)publicExperience.switchMode(publicExperience.state.primary);});await page.mouse.move(0,0);await page.evaluate(()=>document.fonts.ready);fs.mkdirSync('docs',{recursive:true});await page.screenshot({path:'docs/harbor.jpg',type:'jpeg',quality:88});pass('Representative screenshot from actual production preview');}
  await page.goto(url+'#made-with');await page.reload();await page.waitForFunction(()=>window.publicExperience?.credits.opened,{timeout:120000});pass('README credits deep link');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
