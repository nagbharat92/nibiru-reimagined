"""Pack the existing PLY without topology/color/label reduction. No inference."""
from pathlib import Path
import numpy as np,json,struct,hashlib,time
ROOT=Path(__file__).resolve().parents[1]
source=ROOT.parent/'harbor-3d-photo-validation/outputs/3d_meshes-native/harbor.ply'
out=ROOT/'public/scenes/harbor/layered';out.mkdir(parents=True,exist_ok=True)
start=time.perf_counter()
with source.open() as f:
    header=[]
    while True:
        s=f.readline().strip();header.append(s)
        if s=='end_header':break
    nv=int(next(s for s in header if s.startswith('element vertex ')).split()[-1]);nf=int(next(s for s in header if s.startswith('element face ')).split()[-1])
    vertices=np.loadtxt(f,max_rows=nv,dtype=np.float64)
    indices=np.empty((nf,3),dtype='<u4')
    for offset in range(0,nf,100000):
        count=min(100000,nf-offset);chunk=np.fromstring(' '.join(f.readline() for _ in range(count)),sep=' ',dtype=np.int64).reshape(count,4)
        assert np.all(chunk[:,0]==3) and chunk[:,1:].min()>=0 and chunk[:,1:].max()<nv
        indices[offset:offset+count]=chunk[:,1:]
positions64=np.ascontiguousarray(vertices[:,:3],dtype='<f8');positions32=positions64.astype('<f4')
colors=np.ascontiguousarray(vertices[:,3:6],dtype=np.uint8);labels=np.ascontiguousarray(vertices[:,6],dtype=np.uint8)
assert np.isfinite(positions64).all() and np.array_equal(colors.astype(float),vertices[:,3:6])
# Archive the exact parsed source doubles separately; GLB uses the same float32
# representation that Tierer's VisPy uploads to its GPU, without decimation.
positions64.tofile(out/'source-positions.f64.bin')
arrays=[positions32,colors,labels,indices];parts=[];views=[];offset=0
for i,a in enumerate(arrays):
    b=a.tobytes();views.append({'buffer':0,'byteOffset':offset,'byteLength':len(b),'target':34963 if i==3 else 34962});parts.append(b+b'\0'*((-len(b))%4));offset+=len(parts[-1])
accessors=[{'bufferView':0,'componentType':5126,'count':nv,'type':'VEC3','min':positions32.min(0).tolist(),'max':positions32.max(0).tolist()}, {'bufferView':1,'componentType':5121,'normalized':True,'count':nv,'type':'VEC3'}, {'bufferView':2,'componentType':5121,'count':nv,'type':'SCALAR'}, {'bufferView':3,'componentType':5125,'count':nf*3,'type':'SCALAR'}]
asset={'asset':{'version':'2.0','generator':'NiBiRu lossless-topology Tierer pack'},'extensionsUsed':['KHR_materials_unlit'],'buffers':[{'byteLength':offset}],'bufferViews':views,'accessors':accessors,'materials':[{'doubleSided':True,'extensions':{'KHR_materials_unlit':{}},'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1]}}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'COLOR_0':1,'_PROVENANCE':2},'indices':3,'material':0,'mode':4}]}],'nodes':[{'mesh':0,'name':'Harbor full-resolution layered geometry'}],'scenes':[{'nodes':[0]}],'scene':0}
j=json.dumps(asset,separators=(',',':')).encode();j+=b' '*((-len(j))%4);binary=b''.join(parts)
with (out/'harbor.glb').open('wb') as f:
    f.write(struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(binary)));f.write(struct.pack('<II',len(j),0x4e4f534a));f.write(j);f.write(struct.pack('<II',len(binary),0x004e4942));f.write(binary)
meta={'source':'harbor-3d-photo-validation/outputs/3d_meshes-native/harbor.ply','sourceSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'vertices':nv,'triangles':nf,'sourceWidth':1344,'sourceHeight':756,'fx':1344,'fy':1344,'cx':672,'cy':378,'coordinateConvention':'PLY positive Z forward, positive Y down. Camera rotates pi around X.','horizontalCameraAmplitude':.003,'verticalCameraAmplitude':.005/3,'near':.01,'far':100,'glbBytes':(out/'harbor.glb').stat().st_size,'gpuAttributeBytes':sum(a.nbytes for a in arrays),'sourceDoubleBytes':positions64.nbytes,'float32MaxAbsoluteDifference':float(np.max(np.abs(positions32.astype(float)-positions64))),'colorsAndProvenanceExact':True,'topologyExact':True,'packSeconds':time.perf_counter()-start,'licensing':'Experimental local evaluation only. EdgeConnect CC BY-NC 4.0 and original pretrained-model licensing unresolved.'}
(out/'metadata.json').write_text(json.dumps(meta,indent=2));print(json.dumps(meta,indent=2))
