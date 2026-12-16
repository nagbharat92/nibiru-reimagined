// Five actual initialization milestones, not an estimate of download progress.
const loader=document.getElementById('release-loader');
const wordmark=document.getElementById('release-wordmark');
const status=document.getElementById('release-status');
const viewport=document.getElementById('playground');
let completed=0;
function complete(message){
 completed++;
 if(completed>5)throw Error('Unexpected Harbor initialization milestone');
 loader.dataset.stage='loading';
 loader.style.setProperty('--loading-progress',`${completed/5*100}%`);
 wordmark.setAttribute('aria-valuenow',completed);
 wordmark.setAttribute('aria-valuetext',`${completed} of 5 initialization stages complete. ${message}`);
 status.textContent=message;
}
async function reveal(renderer){
 // Controls, previews and cursor preparation have finished before this call.
 await Promise.all([
  document.fonts.load('27px "NiBiRu Block"'),
  document.fonts.load('600 23px "NiBiRu Hand"')
 ]);
 await document.fonts.ready;
 complete('Public controls and wordmark ready');
 // Rendering must use its real layout while the viewport remains invisible.
 renderer.resize();
 await new Promise(requestAnimationFrame);
 renderer.render();
 renderer.gl.finish();
 if(renderer.gl.getError()!==renderer.gl.NO_ERROR)throw Error('Harbor first frame could not render');
 await new Promise(requestAnimationFrame);
 complete('First complete Harbor frame ready');
 loader.dataset.stage='revealing';
 loader.setAttribute('aria-busy','false');
 document.body.dataset.loading='revealing';
 const fade=loader.animate([{opacity:1},{opacity:0}],{duration:1200,easing:'ease-in-out',fill:'forwards'});
 await fade.finished;
 loader.hidden=true;
 fade.cancel();
 document.body.dataset.loading='ready';
 viewport.inert=false;
 viewport.removeAttribute('aria-hidden');
}
export const publicLoading={complete,reveal,fail:()=>window.nibiruLoadingFailure()};
