import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Match VisPy's byte-valued, unlit vertex colors. No sRGB conversion or tone map.
THREE.ColorManagement.enabled=false;
export class LayeredRenderer {
  constructor(canvas,settings,warp,scene,onStatus=()=>{}) {
    this.canvas=canvas;this.settings=settings;this.warp=warp;this.active=false;
    this.inspection=false;this.style='Textured';this.pointer=[0,0];this.frames=[];
    this.drawTimes=[];this.gpuTimes=[];this.pendingQueries=[];this.dirty=true;
    this.onStatus=onStatus;this.start=performance.now();this.loadProgress=0;
    this.renderer=new THREE.WebGLRenderer({canvas,alpha:false,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping=THREE.NoToneMapping;
    this.renderer.setClearColor(0x808080,1);
    this.renderer.sortObjects=false;
    this.world=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(31.4173,16/9,.01,100);
    this.camera.rotation.x=Math.PI;
    this.gl=this.renderer.getContext();
    const debug=this.gl.getExtension('WEBGL_debug_renderer_info');
    this.gpuRenderer=debug?this.gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):this.gl.getParameter(this.gl.RENDERER);
    this.timerExt=this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.canvas.addEventListener('pointermove',event=>{
      if(this.inspection)return;
      const r=canvas.getBoundingClientRect();
      warp.target=[(event.clientX-r.left)/r.width*2-1,-((event.clientY-r.top)/r.height*2-1)];
    });
    this.canvas.addEventListener('pointerleave',()=>warp.target=[0,0]);
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas);
    this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.onStatus('Layered WebGL context lost. Reload to restore.');});
    this.ready=this.load(scene.layered);this.ready.catch(()=>{});
    this.loop=this.loop.bind(this);requestAnimationFrame(this.loop);
  }
  async load(url) {
    try {
      this.metadata=await (await fetch(url+'/metadata.json')).json();
      this.onStatus('Loading layered Harbor geometry…');
      const gltf=await new GLTFLoader().loadAsync(url+'/harbor.glb',event=>{
        this.loadProgress=event.loaded;this.onStatus(`Loading layered geometry · ${(event.loaded/1048576).toFixed(0)} MiB`);
      });
      this.fetchAndParseMs=performance.now()-this.start;
      gltf.scene.traverse(object=>{if(!object.isMesh)return;
        this.mesh=object;this.geometry=object.geometry;
        object.material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:false,opacity:1,depthTest:true,depthWrite:true,toneMapped:false});
        // PLY alpha is stored separately as _provenance; it never enters opacity.
        object.frustumCulled=false;
      });
      if(!this.mesh)throw Error('Layered geometry contains no mesh');
      this.world.add(gltf.scene);this.loaded=true;this.resize();this.dirty=true;
      this.onStatus('Layered geometry ready');return this;
    } catch(error) {this.error=error.message;this.onStatus('Layered load failed: '+error.message);throw error;}
  }
  resize() {
    const r=this.canvas.getBoundingClientRect();if(r.width<1||r.height<1)return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    this.renderer.setSize(Math.round(r.width),Math.round(r.height),false);
    this.camera.aspect=r.width/r.height;
    if(this.metadata)this.camera.fov=2*Math.atan(this.metadata.sourceHeight/(2*this.metadata.fy))*180/Math.PI;
    this.camera.updateProjectionMatrix();this.dirty=true;
  }
  setView(inspection,style=this.style) {
    if(this.inspection!==inspection||this.style!==style)this.dirty=true;
    this.inspection=inspection;this.style=style;
  }
  reset() {this.warp.target=[0,0];this.pointer=[0,0];this.dirty=true;}
  setCamera() {
    if(this.inspection) {
      this.camera.position.set(.18,-.08,-.08);this.camera.up.set(0,-1,0);
      this.camera.lookAt(0,0,.8);
    } else {
      // Original target x=-.003 shifts foreground left. VisPy's inverse target
      // pose means camera x=+.003. PLY Y is down, cursor Y is up.
      this.camera.position.set(-this.pointer[0]*this.settings.horizontal/3*this.settings.strength,
        this.pointer[1]*this.settings.vertical/3*this.settings.strength,0);
      this.camera.rotation.set(Math.PI,0,0);this.camera.up.set(0,-1,0);
    }
    this.camera.updateMatrixWorld();
  }
  collectGpu() {
    if(!this.timerExt)return;
    const gl=this.gl,disjoint=gl.getParameter(this.timerExt.GPU_DISJOINT_EXT);
    while(this.pendingQueries.length&&gl.getQueryParameter(this.pendingQueries[0],gl.QUERY_RESULT_AVAILABLE)) {
      const query=this.pendingQueries.shift();if(!disjoint)this.gpuTimes.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);
      gl.deleteQuery(query);
    }
    if(this.gpuTimes.length>240)this.gpuTimes.splice(0,this.gpuTimes.length-240);
  }
  draw() {
    if(!this.loaded)return;
    const start=performance.now();this.setCamera();
    const solid=this.inspection&&this.style==='Solid',wire=this.inspection&&this.style==='Wireframe';
    const material=this.mesh.material;
    if(material.vertexColors===solid){material.vertexColors=!solid;material.needsUpdate=true;}
    material.color.setHex(solid?0x6b7a87:0xffffff);
    // Three.js caches a ~193 MiB full wireframe index for this mesh. Release
    // that cache when leaving inspection wireframe; retained source attributes
    // are re-uploaded by Three on the next render, with identical topology.
    if(this.wasWireframe&&!wire)this.geometry.dispose();
    material.wireframe=wire;this.wasWireframe=wire;
    let query;
    if(this.timerExt&&this.pendingQueries.length<8) {
      query=this.gl.createQuery();this.gl.beginQuery(this.timerExt.TIME_ELAPSED_EXT,query);
    }
    this.renderer.render(this.world,this.camera);
    if(query){this.gl.endQuery(this.timerExt.TIME_ELAPSED_EXT);this.pendingQueries.push(query);}
    this.drawTimes.push(performance.now()-start);if(this.drawTimes.length>240)this.drawTimes.shift();
    if(!this.firstFrameMs){this.gl.finish();this.firstFrameMs=performance.now()-this.start;this.onStatus('Layered Harbor ready');}
    this.collectGpu();this.dirty=false;
    const thumbnailKey=this.inspection?'mesh:'+this.style:'live';
    if(this.onThumbnail&&(this.thumbnailKey===undefined||this.inspection&&this.thumbnailKey!==thumbnailKey)) {
      const thumbnail=document.createElement('canvas');thumbnail.width=176;thumbnail.height=99;
      thumbnail.getContext('2d').drawImage(this.canvas,0,0,176,99);
      this.thumbnail=thumbnail.toDataURL('image/jpeg',.8);this.thumbnailKey=thumbnailKey;this.onThumbnail(this.thumbnail);
    }
  }
  loop(now) {
    if(this.active&&this.loaded&&!document.hidden) {
      const dt=this.last?Math.min((now-this.last)/1000,.05):1/60;
      if(this.last){this.frames.push(now-this.last);if(this.frames.length>240)this.frames.shift();}
      this.last=now;let changed=this.dirty;
      const alpha=1-Math.exp(-dt/Math.max(.001,this.settings.smoothing));
      for(let i=0;i<2;i++) {
        const target=this.settings.enabled&&!this.inspection?this.warp.target[i]:0;
        const next=this.pointer[i]+(target-this.pointer[i])*alpha;
        if(Math.abs(next-this.pointer[i])>1e-6)changed=true;
        this.pointer[i]=Math.abs(next-target)<1e-6?target:next;
      }
      const signature=[this.settings.horizontal,this.settings.vertical,this.settings.strength,this.inspection,this.style].join(':');
      if(signature!==this.signature){this.signature=signature;changed=true;}
      if(changed)this.draw();else this.collectGpu();
    } else this.last=0;
    requestAnimationFrame(this.loop);
  }
  get stats() {
    const percentile=(array,p)=>{const a=[...array].sort((a,b)=>a-b);return a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:null;};
    return {loaded:!!this.loaded,error:this.error,vertices:this.metadata?.vertices,triangles:this.metadata?.triangles,
      glbBytes:this.metadata?.glbBytes,gpuAttributeBytes:this.metadata?.gpuAttributeBytes,fetchAndParseMs:this.fetchAndParseMs,firstFrameMs:this.firstFrameMs,
      gpuRenderer:this.gpuRenderer,frameSamples:this.frames.length,medianFrameMs:percentile(this.frames,.5),p95FrameMs:percentile(this.frames,.95),
      drawSamples:this.drawTimes.length,medianCpuSubmitMs:percentile(this.drawTimes,.5),p95CpuSubmitMs:percentile(this.drawTimes,.95),
      gpuSamples:this.gpuTimes.length,medianGpuMs:percentile(this.gpuTimes,.5),p95GpuMs:percentile(this.gpuTimes,.95),
      buffer:[this.canvas.width,this.canvas.height],pointer:[...this.pointer],camera:this.camera.position.toArray(),
      geometries:this.renderer.info.memory.geometries,programs:this.renderer.info.programs.length,renderTriangles:this.renderer.info.render.triangles,
      browserHeapBytes:performance.memory?.usedJSHeapSize};
  }
}
