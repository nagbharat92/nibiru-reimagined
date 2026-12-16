const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const url=process.env.PUBLICATION_URL||'http://127.0.0.1:5197/nibiru-reimagined/';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),args:['--use-angle=metal']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],bad=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400)bad.push(r.url());});page.on('requestfailed',r=>bad.push(r.url()));
  await page.addInitScript(()=>{window.releaseTimes={};new MutationObserver(()=>{const s=document.body?.dataset.loading;if(s&&!(s in releaseTimes))releaseTimes[s]=performance.now();}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-loading']});});
  let release;const gate=new Promise(r=>release=r);
  await page.route('**/public/scenes/harbor/master.jpg',async route=>{await gate;await route.continue();});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>document.fonts.ready);
  const initial=await page.evaluate(()=>{const l=document.querySelector('#release-loader'),v=document.querySelector('#playground'),a=document.querySelector('.loading-base>span'),b=document.querySelector('#playground .signature>span');return {background:getComputedStyle(l).backgroundColor,opacity:getComputedStyle(l).opacity,bounds:[l.clientWidth,l.clientHeight],inert:v.inert,hidden:getComputedStyle(v).visibility,wordmark:[getComputedStyle(a).fontFamily,getComputedStyle(a).fontSize,getComputedStyle(b).fontFamily,getComputedStyle(b).fontSize],idle:document.querySelector('#primary').dataset.idle};});
  assert.equal(initial.background,'rgb(25, 28, 28)');assert.equal(initial.opacity,'1');assert.deepEqual(initial.bounds,[1440,900]);assert(initial.inert&&initial.hidden==='hidden');assert.equal(initial.wordmark[0],initial.wordmark[2]);assert.equal(initial.wordmark[1],initial.wordmark[3]);assert.equal(initial.idle,undefined);
  if(process.env.CAPTURE_LOADER){fs.mkdirSync('evidence',{recursive:true});await page.screenshot({path:'evidence/release-loader.png'});}
  console.log('PASS opaque initial loader, original typography, hidden inert scene and no early idle behavior');
  release();await page.waitForFunction(()=>document.body.dataset.loading==='revealing',null,{timeout:120000});
  assert(await page.evaluate(()=>document.querySelector('#playground').inert&&spatialLab.spatial.character.active&&spatialLab.renderer.loaded));
  assert.equal(await page.evaluate(()=>document.querySelector('#release-loader').getAnimations()[0].effect.getTiming().duration),1200);
  await page.waitForFunction(()=>window.publicExperience&&document.body.dataset.loading==='ready');
  const ready=await page.evaluate(()=>({duration:releaseTimes.ready-releaseTimes.revealing,inert:document.querySelector('#playground').inert,loader:document.querySelector('#release-loader').hidden,idle:document.querySelector('#primary').dataset.idle,stages:document.querySelector('#release-wordmark').getAttribute('aria-valuenow'),gl:spatialLab.renderer.gl.getError()}));
  assert(ready.duration>=1180&&ready.duration<1800);assert(!ready.inert&&ready.loader);assert.equal(ready.idle,'false');assert.equal(ready.stages,'5');assert.equal(ready.gl,0);assert.equal(await page.title(),'NiBiRu — Fan Art');
  console.log('PASS essential readiness, first frame, 1200 ms reveal, deferred idle and exact public title');
  for(const [filename,size]of [['favicon-16.png',16],['favicon-32.png',32],['favicon-48.png',48]]){
   const result=await page.evaluate(async([file,size])=>{const image=new Image();image.src=new URL('public/favicon/'+file,location.href);await image.decode();return [image.naturalWidth,image.naturalHeight];},[filename,size]);assert.deepEqual(result,[size,size]);
  }assert.equal((await page.request.get(new URL('public/favicon/favicon.ico',url).href)).status(),200);console.log('PASS favicon sizes and multi-size ICO served under Pages base');
  await page.evaluate(()=>publicExperience.selectTime('Night'));await page.waitForFunction(()=>!spatialLab.renderer.publicTransition);await page.evaluate(()=>publicExperience.switchMode('Weather'));await page.evaluate(()=>publicExperience.selectWeather('Snow'));await page.waitForFunction(()=>!spatialLab.renderer.publicTransition);assert(await page.evaluate(()=>spatialLab.renderer.snowAssets.active&&spatialLab.spatial.character.active));assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);console.log('PASS existing scene, character and weather remain functional without resource or module errors');
  const failure=await browser.newPage();await failure.route('**/src/lab.js',route=>route.abort());await failure.goto(url);await failure.waitForFunction(()=>document.body.dataset.loading==='failed');assert(await failure.locator('#release-retry').isVisible());assert(await failure.evaluate(()=>document.querySelector('#playground').inert&&!document.querySelector('#release-loader').hidden));await failure.unroute('**/src/lab.js');await failure.getByRole('button',{name:'Retry',exact:true}).click();await failure.waitForFunction(()=>window.publicExperience&&document.body.dataset.loading==='ready',null,{timeout:120000});console.log('PASS module failure retains loader and discreet retry successfully reloads Harbor');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
