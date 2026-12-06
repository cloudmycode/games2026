"""Restore SimpleRacerDemo Unity YAML into a separate glTF/GLB and local viewer.

The game's assets, source scene and build are read-only inputs to this exporter.
"""
from pathlib import Path
import sys, json, re, copy, hashlib, struct, shutil, collections
import numpy as np
from fbx_scene_bind import read_fbx, properties

PROJECT=Path(__file__).resolve().parents[2]
AUDIT=PROJECT/'output/asset-audit/simple-racer'
OUT=PROJECT/'output/simple-racer-demo-preview'
sys.path.insert(0,str(AUDIT/'parser-deps'))
import yaml
Loader=getattr(yaml,'CSafeLoader',yaml.SafeLoader)
inventory=json.loads((AUDIT/'inventory.json').read_text('utf8'))
files={e['guid']:e for e in inventory['entries']if not e.get('directory')}
models={m['guid']:m for m in json.loads((AUDIT/'model-audit.json').read_text('utf8'))}
materials={m['guid']:m for m in json.loads((AUDIT/'material-audit.json').read_text('utf8'))}
OUT.mkdir(parents=True,exist_ok=True);(OUT/'textures').mkdir(exist_ok=True)
snapshot={str(p.relative_to(PROJECT)):hashlib.sha256(p.read_bytes()).hexdigest()for p in
          [PROJECT/'assets/scripts/HarborView.ts',PROJECT/'assets/scripts/HarborScenery.ts',PROJECT/'build/web-simple-racer-sample/index.html']}

def documents(path):
    source=Path(path).read_text('utf8');result={}
    for m in re.finditer(r'^--- !u!(\d+) &(-?\d+)(?: stripped)?\s*\n(.*?)(?=^--- !u!|\Z)',source,re.M|re.S):
        record=yaml.load(m[3],Loader=Loader)
        if record:
            kind=next(iter(record));result[int(m[2])]={'kind':kind,'data':record[kind]}
    return result

def trs(position=None,rotation=None,scale=None):
    position=position or {};rotation=rotation or {};scale=scale or {}
    x,y,z,w=[float(rotation.get(a,1 if a=='w'else 0))for a in 'xyzw']
    norm=np.linalg.norm([x,y,z,w])
    if norm:x,y,z,w=np.array([x,y,z,w])/norm
    r=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
                [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
                [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    m=np.eye(4);m[:3,:3]=r@np.diag([float(scale.get(a,1))for a in 'xyz']);m[:3,3]=[float(position.get(a,0))for a in 'xyz'];return m

def local(data):return trs(data.get('m_LocalPosition'),data.get('m_LocalRotation'),data.get('m_LocalScale'))
def ref(value):return int((value or {}).get('fileID',0))
def identity_data(go=0):return {'m_GameObject':{'fileID':go},'m_Father':{'fileID':0},'m_LocalPosition':{},'m_LocalRotation':{},'m_LocalScale':{}}

fbx_cache={}
def fbx_info(guid):
    if guid in fbx_cache:return fbx_cache[guid]
    entry=files[guid];meta=yaml.load(Path(entry['restoredPath']+'.meta').read_text('utf8'),Loader=Loader)['ModelImporter']
    nodes=read_fbx(entry['restoredPath']);objects=next(n for n in nodes if n[0]=='Objects')
    unit=properties(next(n for n in nodes if n[0]=='GlobalSettings')).get('UnitScaleFactor',[1])[0]*.01
    pivot={n[1][1].split('\x00')[0].removeprefix('Model::'):properties(n).get('RotationPivot',[0,0,0])for n in objects[2]if n[0]=='Model'}
    record=models[guid];g=json.loads(Path(record['gltf']).read_text('utf8'));blob=(Path(record['gltf']).parent/g['buffers'][0]['uri']).read_bytes()
    result={'meta':meta,'map':meta.get('fileIDToRecycleName',{}),'scale':float(meta.get('meshes',{}).get('globalScale',1)),
            'pivot':pivot,'unit':unit,'gltf':g,'blob':blob}
    fbx_cache[guid]=result;return result

def synthetic_fbx(guid):
    info=fbx_info(guid);ids=info['map'];docs={}
    transforms={str(name):int(fid)for fid,name in ids.items()if 400000<=int(fid)<500000}
    meshids={str(name):int(fid)for fid,name in ids.items()if 4300000<=int(fid)<4400000}
    rootname=Path(files[guid]['path']).stem
    rootgo=100000;roott=400000
    docs[rootgo]={'kind':'GameObject','data':{'m_Name':rootname,'m_IsActive':1}}
    docs[roott]={'kind':'Transform','data':identity_data(rootgo)}
    for name,mid in meshids.items():
        tid=transforms.get(name,roott if name==rootname or len(meshids)==1 else None)
        if tid is None:raise ValueError('No FBX transform for '+name)
        go=tid-300000;renderer=2300000+(tid-400000);meshfilter=3300000+(tid-400000)
        if go not in docs:docs[go]={'kind':'GameObject','data':{'m_Name':name,'m_IsActive':1}}
        pivot=np.array(info['pivot'].get(name,[0,0,0]))*info['unit']*info['scale'];pivot[0]*=-1
        d=identity_data(go);d['m_LocalPosition']=dict(zip('xyz',pivot.tolist()));d['m_Father']={'fileID':roott if tid!=roott else 0}
        docs[tid]={'kind':'Transform','data':d}
        docs[meshfilter]={'kind':'MeshFilter','data':{'m_GameObject':{'fileID':go},'m_Mesh':{'guid':guid,'fileID':mid}}}
        docs[renderer]={'kind':'MeshRenderer','data':{'m_GameObject':{'fileID':go},'m_Enabled':1,'m_Materials':[{'guid':'e75d4cafc3944844583ed92f504206ba','fileID':2100000}]}}
    return docs

definitions={}
def definition(guid):
    if guid not in definitions:
        definitions[guid]=synthetic_fbx(guid)if files[guid]['extension']=='.fbx'else documents(files[guid]['restoredPath'])
    return definitions[guid]

def apply_override(docs,mod):
    target=docs.get(ref(mod.get('target')))
    if target is None:return
    d=target['data'];path=mod['propertyPath'];value=mod.get('value','')
    if path.startswith('m_Materials.Array.data['):
        index=int(re.search(r'\[(\d+)\]',path)[1]);a=d.setdefault('m_Materials',[])
        while len(a)<=index:a.append({})
        a[index]=mod.get('objectReference',{});return
    parts=path.split('.')
    for key in parts[:-1]:d=d.setdefault(key,{})
    d[parts[-1]]=str(value)if path=='m_Name'else int(value)if path in ['m_IsActive','m_Enabled','m_RootOrder']else float(value or 0)

missing=[];scopes=[]
class Scope:
    def __init__(self,docs,name,path,category='other',parent=None,mods=None,instance=None):
        self.docs=copy.deepcopy(docs)if mods else docs;self.name=name;self.path=path;self.category=category;self.parent=parent;self.instance=instance;self.cache={};self.instances={};self.world_cache={};self.active_cache={}
        for mod in mods or []:apply_override(self.docs,mod)
        self.transforms={ref(r['data'].get('m_GameObject')):fid for fid,r in self.docs.items()if r['kind']=='Transform'and r['data'].get('m_GameObject')}
        self.renderers={ref(r['data'].get('m_GameObject')):r['data']for r in self.docs.values()if r['kind']in ['MeshRenderer','SkinnedMeshRenderer']}
        self.roots=[fid for fid,r in self.docs.items()if r['kind']=='Transform'and not ref(r['data'].get('m_Father'))and not r['data'].get('m_PrefabInstance',{}).get('fileID')]
        if self.roots:
            go=ref(self.docs[self.roots[0]]['data'].get('m_GameObject'));self.name=self.docs.get(go,{}).get('data',{}).get('m_Name',self.name)
        scopes.append(self)
    def instance_scope(self,fid):
        if fid in self.instances:return self.instances[fid]
        d=self.docs[fid]['data'];guid=d['m_SourcePrefab']['guid'];mods=d.get('m_Modification',{});parentid=ref(mods.get('m_TransformParent'))
        if guid not in files:
            name=next((m.get('value')for m in mods.get('m_Modifications',[])if m.get('propertyPath')=='m_Name'),'Missing source prefab')
            missing.append({'guid':guid,'name':name,'instance':fid});self.instances[fid]=None;return None
        entry=files[guid];category=next((c.lower()for c in ['Environment','Vehicles','Buildings','Props','Characters']if '/'+c+'/'in entry['path']), 'characters'if '/Poses/'in entry['path']or 'Character_Pose' in entry['path']else 'effects')
        obj=Scope(definition(guid),Path(entry['path']).stem,entry['path'],category,(self,parentid),mods.get('m_Modifications'),fid)
        self.instances[fid]=obj;return obj
    def world(self,fid):
        if not fid:return self.parent[0].world(self.parent[1])if self.parent else np.eye(4)
        if fid in self.world_cache:return self.world_cache[fid]
        d=self.docs[fid]['data']
        if ref(d.get('m_PrefabInstance')):
            inst=self.instance_scope(ref(d['m_PrefabInstance']));w=inst.world(ref(d.get('m_CorrespondingSourceObject')))if inst else np.eye(4)
        else:w=self.world(ref(d.get('m_Father')))@local(d)
        self.world_cache[fid]=w;return w
    def active(self,fid):
        if not fid:return self.parent[0].active(self.parent[1])if self.parent else True
        if fid in self.active_cache:return self.active_cache[fid]
        d=self.docs[fid]['data']
        if ref(d.get('m_PrefabInstance')):
            inst=self.instance_scope(ref(d['m_PrefabInstance']));value=inst.active(ref(d.get('m_CorrespondingSourceObject')))if inst else False
        else:
            go=ref(d.get('m_GameObject'));value=bool(self.docs.get(go,{}).get('data',{}).get('m_IsActive',1))and self.active(ref(d.get('m_Father')))
        self.active_cache[fid]=value;return value

data=bytearray();gltf={'asset':{'version':'2.0','generator':'National Drift • SimpleRacerDemo source scene exporter'},
    'scenes':[{'name':'SimpleRacerDemo','nodes':[]}],'scene':0,'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[],
    'buffers':[{'uri':'scene.bin','byteLength':0}],'images':[],'textures':[],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}]}
def accessor(a,kind,component=5126):
    a=np.asarray(a,dtype='<f4'if component==5126 else '<u4');data.extend(b'\0'*(-len(data)%4));offset=len(data);data.extend(a.tobytes())
    view=len(gltf['bufferViews']);gltf['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':a.nbytes})
    desc={'bufferView':view,'componentType':component,'count':len(a),'type':kind}
    if kind=='VEC3':desc.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
    index=len(gltf['accessors']);gltf['accessors'].append(desc);return index

def read_attribute(info,index):
    g=info['gltf'];a=g['accessors'][index];v=g['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    dt={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1',5122:'<i2'}[a['componentType']];width=np.dtype(dt).itemsize
    out=np.ndarray((a['count'],n),dtype=dt,buffer=info['blob'],offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',width*n),width)).copy()
    if a.get('normalized')and a['componentType']!=5126:out=out.astype(float)/np.iinfo(np.dtype(dt)).max
    return out

texture_cache={};material_cache={};geometry_cache={};mesh_cache={};mesh_problems=[]
def material(guid):
    if guid in material_cache:return material_cache[guid]
    source=materials.get(guid);m={'name':source['name']if source else 'Unresolved material','pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.92},'doubleSided':True}
    if source:
        color=source.get('colors',{}).get('_Color',{'r':1,'g':1,'b':1,'a':1});m['pbrMetallicRoughness']['baseColorFactor']=[color.get(c,1)for c in 'rgba']
        texture=next((t for t in source['textures']if t['slot']=='_MainTex'and t.get('restoredPath')),None)
        if texture:
            key=texture['guid']
            if key not in texture_cache:
                p=Path(texture['restoredPath']);name=key+p.suffix;shutil.copyfile(p,OUT/'textures'/name)
                image=len(gltf['images']);gltf['images'].append({'uri':'textures/'+name});index=len(gltf['textures']);gltf['textures'].append({'source':image,'sampler':0});texture_cache[key]=index
            m['pbrMetallicRoughness']['baseColorTexture']={'index':texture_cache[key]}
        mode=source.get('floats',{}).get('_Mode',0)
        if mode==1 or 'Alpha'in source['name']:m['alphaMode']='MASK';m['alphaCutoff']=source.get('floats',{}).get('_Cutoff',.5)
        elif mode>=2:m['alphaMode']='BLEND'
    index=len(gltf['materials']);gltf['materials'].append(m);material_cache[guid]=index;return index

def geometry(guid,mid):
    key=(guid,mid)
    if key in geometry_cache:return geometry_cache[key]
    if guid not in models:mesh_problems.append({'guid':guid,'fileID':mid,'reason':'mesh source missing'});return []
    info=fbx_info(guid);g=info['gltf'];name=info['map'].get(mid)
    node=next((n for n in g['nodes']if n.get('name')==name and 'mesh'in n),None)
    mi=node['mesh']if node else next((i for i,m in enumerate(g['meshes'])if m.get('name')==name),None)
    if mi is None and len(g['meshes'])==1:mi=0
    if mi is None:mesh_problems.append({'guid':guid,'fileID':mid,'name':name,'reason':'mesh binding missing'});return []
    pivot=np.array(info['pivot'].get(name,[0,0,0]))*info['unit']*info['scale'];result=[]
    for primitive in g['meshes'][mi]['primitives']:
        p=read_attribute(info,primitive['attributes']['POSITION'])*info['scale']-pivot
        attrs={'POSITION':accessor(p,'VEC3')}
        for attr,kind in [('NORMAL','VEC3'),('TEXCOORD_0','VEC2'),('COLOR_0','VEC4')]:
            if attr in primitive['attributes']:attrs[attr]=accessor(read_attribute(info,primitive['attributes'][attr]),kind)
        indices=read_attribute(info,primitive['indices']).reshape(-1);ind=accessor(indices,'SCALAR',5125)
        result.append({'attributes':attrs,'indices':ind,'_min':p.min(axis=0),'_max':p.max(axis=0)})
    geometry_cache[key]=result;return result

entities=[];renderers=0;skipped_inactive=0;mirror=np.diag([-1,1,1,1]);bounds=[]
def emit(scope):
    global renderers,skipped_inactive
    for fid,record in scope.docs.items():
        if record['kind']=='PrefabInstance':scope.instance_scope(fid)
    for fid,record in scope.docs.items():
        kind=record['kind'];d=record['data']
        if kind not in ['MeshFilter','SkinnedMeshRenderer']:continue
        go=ref(d.get('m_GameObject'));tid=scope.transforms.get(go);renderer=d if kind=='SkinnedMeshRenderer'else scope.renderers.get(go)
        if tid is None or not renderer or not ref(d.get('m_Mesh')):continue
        if not scope.active(tid)or not renderer.get('m_Enabled',1):skipped_inactive+=1;continue
        mesh=d['m_Mesh'];parts=geometry(mesh.get('guid',''),ref(mesh))
        if not parts:continue
        mats=renderer.get('m_Materials',[]);mids=[material((mats[min(i,len(mats)-1)]if mats else {}).get('guid',''))for i in range(len(parts))]
        key=(mesh.get('guid',''),ref(mesh),tuple(mids))
        if key not in mesh_cache:
            prim=[{'attributes':p['attributes'],'indices':p['indices'],'material':mids[i]}for i,p in enumerate(parts)]
            mesh_cache[key]=len(gltf['meshes']);gltf['meshes'].append({'name':scope.docs.get(go,{}).get('data',{}).get('m_Name',scope.name),'primitives':prim})
        world=mirror@scope.world(tid)@mirror
        if abs(np.linalg.det(world[:3,:3]))<1e-10:continue
        lo=np.min([p['_min']for p in parts],axis=0);hi=np.max([p['_max']for p in parts],axis=0)
        corners=np.array([[x,y,z,1]for x in [lo[0],hi[0]]for y in [lo[1],hi[1]]for z in [lo[2],hi[2]]])@world.T
        bounds.append(corners[:,:3]);name=scope.docs.get(go,{}).get('data',{}).get('m_Name',scope.name)
        category=scope.category
        if category=='other':category='characters'if 'jnt'in str(name).lower()or 'body'in str(name).lower()or 'head'in str(name).lower()else 'props'
        node={'name':str(name),'mesh':mesh_cache[key],'matrix':world.T.reshape(-1).round(8).tolist(),
              'extras':{'category':category,'entity':scope.instance or go,'source':scope.path,'instanceName':scope.name,
                        'bounds':[corners[:,:3].min(axis=0).tolist(),corners[:,:3].max(axis=0).tolist()]}}
        gltf['scenes'][0]['nodes'].append(len(gltf['nodes']));gltf['nodes'].append(node);renderers+=1
    for inst in scope.instances.values():
        if inst:emit(inst)

scene_path=AUDIT/'extracted/Assets/SimpleRacer/Demo/SimpleRacerDemo.unity'
scene=Scope(documents(scene_path),'SimpleRacerDemo',str(scene_path.relative_to(PROJECT)))
emit(scene)
allpoints=np.concatenate(bounds);minimum=allpoints.min(axis=0);maximum=allpoints.max(axis=0)
counts=dict(collections.Counter(n['extras']['category']for n in gltf['nodes']))
layout_specs=[('paved','铺装赛道','Concrete'),('oval','椭圆竞速场','SR_Env_TrackLoop'),('stunt','红色立体特技','Raised'),('arena','泥地体育场','Dirt')]
layout_anchors=[]
for key,name,token in layout_specs:
    members=[n for n in gltf['nodes']if n['extras']['category']=='environment'and token in n['name']]
    b=np.array([n['extras']['bounds']for n in members]);layout_anchors.append({'id':key,'name':name,'lo':b[:,0,:].min(axis=0),'hi':b[:,1,:].max(axis=0),'nodes':[]})
for node in gltf['nodes']:
    center=np.mean(node['extras']['bounds'],axis=0)
    def gap(layout):
        delta=np.maximum(np.maximum(layout['lo']-center,center-layout['hi']),0);return np.linalg.norm(delta[[0,2]])
    closest=min(layout_anchors,key=gap);node['extras']['layout']=closest['id'];closest['nodes'].append(node)
layouts=[]
for item in layout_anchors:
    b=np.array([n['extras']['bounds']for n in item['nodes']]);layouts.append({'id':item['id'],'name':item['name'],'renderers':len(item['nodes']),'bounds':[b[:,0,:].min(axis=0).tolist(),b[:,1,:].max(axis=0).tolist()]})
summary={'sourceScene':'Assets/SimpleRacer/Demo/SimpleRacerDemo.unity','sourceSceneSha256':hashlib.sha256(scene_path.read_bytes()).hexdigest(),
    'sourcePrefabInstances':sum(r['kind']=='PrefabInstance'for r in scene.docs.values()),'resolvedPrefabInstances':len(scene.instances)-len(missing),
    'renderers':renderers,'inactiveRenderersSkipped':skipped_inactive,'meshBindings':len(geometry_cache),'materialCount':len(gltf['materials']),
    'textureCount':len(gltf['textures']),'categories':counts,'bounds':[minimum.tolist(),maximum.tolist()],'layouts':layouts,
    'missingPrefabs':missing,'meshProblems':mesh_problems,'limitations':['Static scene geometry and source materials only; Unity post-processing, animations and particle simulation are not run.'],
    'existingGameFiles':snapshot,'existingGameUnchanged':all(hashlib.sha256((PROJECT/p).read_bytes()).hexdigest()==h for p,h in snapshot.items())}
gltf['extras']=summary;gltf['buffers'][0]['byteLength']=len(data)
(OUT/'scene.bin').write_bytes(data);(OUT/'scene.gltf').write_text(json.dumps(gltf,separators=(',',':'),ensure_ascii=False),encoding='utf8')
(OUT/'scene-summary.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False),encoding='utf8')
# Also produce a self-contained GLB for opening the parsed layout in other 3D tools.
glb=copy.deepcopy(gltf);blob=bytearray(data)
for image in glb['images']:
    file=OUT/image.pop('uri');blob.extend(b'\0'*(-len(blob)%4));offset=len(blob);payload=file.read_bytes();blob.extend(payload)
    image.update(bufferView=len(glb['bufferViews']),mimeType='image/png');glb['bufferViews'].append({'buffer':0,'byteOffset':offset,'byteLength':len(payload)})
glb['buffers']=[{'byteLength':len(blob)}];blob.extend(b'\0'*(-len(blob)%4));js=json.dumps(glb,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*(-len(js)%4)
(OUT/'SimpleRacerDemo.glb').write_bytes(struct.pack('<4sII',b'glTF',2,28+len(js)+len(blob))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
for name in ['index.html','viewer.js','viewer.css']:shutil.copyfile(PROJECT/'tools/simple-racer-demo-preview'/name,OUT/name)
shutil.copyfile(PROJECT/'tools/home-front/workshop/three.min.js',OUT/'three.min.js')
print(json.dumps({k:v for k,v in summary.items()if k not in ['existingGameFiles','limitations','missingPrefabs']},ensure_ascii=False,default=str))
