"""Normalize thirteen supplied Toon Soldiers weapons once for every game presentation."""
from pathlib import Path
from PIL import Image,ImageDraw
import json,numpy as np,base64,gzip,uuid,re

ROOT=Path(__file__).resolve().parents[2]
AUDIT=ROOT/'output/asset-audit/toon-soldiers'
# Physical dimensions are authored once in WeaponCatalog, not independently per renderer.
catalog=(ROOT/'assets/scripts/WeaponCatalog.ts').read_text('utf8')
entries=re.findall(r"\{ id: '([^']+)', source: '([^']+)'.*?\blength: ([0-9.]+) \}",catalog,re.S)
SPECS={key:('weapon_'+name,float(length)) for key,name,length in entries}
assert len(SPECS)==13
INSPECTION_SCALE=4.2  # Common magnification: preserves true relative sizes on every inspection stand.
MOUNT_SCALE=float(re.search(r'export const weaponMountScale = ([0-9.]+);',catalog)[1])
ROOF_Y=1.31
selected=json.loads((AUDIT/'selected-13/selection.json').read_text('utf8'))['weapons']
FINISH={key:{k:next(w for w in selected if w['id']==spec[0][7:])[k] for k in ('metallic','roughness','tint')} for key,spec in SPECS.items()}

def matrix(n):
    if 'matrix' in n:return np.array(n['matrix']).reshape((4,4),order='F')
    x,y,z,w=n.get('rotation',[0,0,0,1])
    rot=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    out=np.eye(4);out[:3,:3]=rot@np.diag(n.get('scale',[1,1,1]));out[:3,3]=n.get('translation',[0,0,0]);return out

def read(name):
    src=AUDIT/'converted'/name/'scene.gltf';d=json.loads(src.read_text('utf8'));blob=(src.parent/d['buffers'][0]['uri']).read_bytes()
    def attr(i):
        a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];size={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);return np.ndarray((a['count'],size),dtype=dt,buffer=blob,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dt.itemsize*size),dt.itemsize)).copy()
    parts=[]
    # FBX conversion retains Z-up/X-forward. Game meshes use Y-up/-Z-forward.
    orient=np.array([[0,-1,0],[0,0,1],[-1,0,0]])
    def walk(i,parent):
        n=d['nodes'][i];w=parent@matrix(n)
        if 'mesh' in n:
            for primitive in d['meshes'][n['mesh']]['primitives']:
                a=primitive['attributes'];p=(attr(a['POSITION'])@w[:3,:3].T+w[:3,3])@orient.T
                normal=(attr(a['NORMAL'])@np.linalg.inv(w[:3,:3]))@orient.T;normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-12)
                indices=attr(primitive['indices']).reshape(-1).astype(int)
                if np.linalg.det(w[:3,:3])<0:indices=indices.reshape(-1,3)[:,[0,2,1]].reshape(-1)
                parts.append((p,normal,attr(a['TEXCOORD_0']),indices))
        for child in n.get('children',[]):walk(child,w)
    for i in d['scenes'][d.get('scene',0)]['nodes']:walk(i,np.eye(4))
    assert len(parts)==1
    return parts[0]

raw={key:read(spec[0]) for key,spec in SPECS.items()}
atlas=Image.open(AUDIT/'selected-13/textures/recommended.png').convert('RGB')
mask=Image.new('1',atlas.size);draw=ImageDraw.Draw(mask)
for p,n,u,indices in raw.values():
    for tri in indices.reshape(-1,3):draw.polygon([(float(u[i,0])*atlas.width,float(u[i,1])*atlas.height) for i in tri],fill=1)
patch=None
for y in range(16,atlas.height-32,16):
    for x in range(16,atlas.width-32,16):
        if not mask.crop((x-8,y-8,x+24,y+24)).getbbox():patch=(x,y);break
    if patch:break
assert patch,'Find an unmapped atlas region for the support material'
x,y=patch;ImageDraw.Draw(atlas).rectangle((x,y,x+15,y+15),fill='white')
white=[(x+8)/atlas.width,(y+8)/atlas.height]
asset=ROOT/'assets/resources/toon-soldiers/weapons.png';asset.parent.mkdir(parents=True,exist_ok=True);atlas.save(asset)
meta=Path(str(asset)+'.meta')
if not meta.exists():
    m=json.loads((ROOT/'assets/resources/simple-racer/atlas.png.meta').read_text('utf8'));old=m['uuid'];m=json.loads(json.dumps(m).replace(old,str(uuid.uuid4())));meta.write_text(json.dumps(m,indent=2),encoding='utf8')
atlas_uri='data:image/png;base64,'+base64.b64encode(asset.read_bytes()).decode()

def packed(p,n,u,indices,colors=None):
    if colors is None:
        shade=.84+.16*np.maximum(0,n@np.array([-.36,.85,-.38]));colors=np.column_stack([shade,shade,shade,np.ones(len(p))])
    return {'positions':np.round(p,6).reshape(-1).tolist(),'normals':np.round(n,6).reshape(-1).tolist(),'uvs':np.round(u,7).reshape(-1).tolist(),'colors':np.round(colors,5).reshape(-1).tolist(),'indices':np.asarray(indices).reshape(-1).tolist()}

def combine(parts):
    out={k:[] for k in ('positions','normals','uvs','colors','indices')}
    for part in parts:
        offset=len(out['positions'])//3
        for k in ('positions','normals','uvs','colors'):out[k].extend(part[k])
        out['indices'].extend(i+offset for i in part['indices'])
    return out

def box(at,size,color):
    corners=np.array([[i,j,k] for i in (-1,1) for j in (-1,1) for k in (-1,1)])*np.array(size)/2+np.array(at)
    faces=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    p=[];n=[];indices=[];colors=[]
    for face in faces:
        pts=corners[list(face)];normal=np.cross(pts[1]-pts[0],pts[2]-pts[0]);normal/=np.linalg.norm(normal)
        start=len(p);p.extend(pts);n.extend([normal]*4);indices.extend([start,start+1,start+2,start,start+2,start+3])
        shade=.8+.2*max(0,np.dot(normal,[-.36,.85,-.38]));colors.extend([np.array([*color,1])*[shade,shade,shade,1]]*4)
    return packed(np.array(p),np.array(n),np.tile(white,(len(p),1)),indices,np.array(colors))

base={};mounts={};inspections={};manifest={};muzzles={}
for family,(name,length) in SPECS.items():
    p,n,u,indices=raw[family];lo=p.min(axis=0);hi=p.max(axis=0)
    front=p[p[:,2]<=lo[2]+(hi[2]-lo[2])*.002]
    muzzle=(front.min(axis=0)+front.max(axis=0))/2;muzzle[2]=lo[2]
    scale=length/(hi[2]-lo[2]);origin=np.array([muzzle[0],lo[1],(lo[2]+hi[2])/2]);p=(p-origin)*scale;muzzle=(muzzle-origin)*scale
    base[family]=packed(p,n,u,indices);mounts[family]={};inspections[family]={}
    # Centre the bracket underneath the low grip/receiver instead of leaving a universal oversized pedestal.
    foot=p[p[:,1]<=max(.005,float(np.ptp(p[:,1]))*.06)]
    mount_z=float((foot[:,2].min()+foot[:,2].max())/2)
    mount_height=max(.10,min(.18,length*.16))
    at=np.array([0,1.31+mount_height,-mount_z])
    height=ROOF_Y+(float(muzzle[1]+at[1])-ROOF_Y)*MOUNT_SCALE
    forward=float(-(muzzle[2]+at[2]))*MOUNT_SCALE
    muzzles[family]={'height':round(height,6),'forward':round(forward,6)}
    gun=packed(p+at,n,u,indices)
    width=max(.14,min(.44,length*.30));depth=max(.16,min(.38,length*.32))
    supports=[box([0,1.34,0],[width,.06,depth],[.25,.32,.37]),
              box([0,1.37+(mount_height-.06)/2,0],[width*.55,mount_height-.06,depth*.60],[.44,.52,.57])]
    mounted=combine([*supports,gun])
    # Enlarge the complete mount about the roof contact, keeping the bracket planted on every car.
    mp=np.array(mounted['positions']).reshape(-1,3)
    mp=(mp-np.array([0,ROOF_Y,0]))*MOUNT_SCALE+np.array([0,ROOF_Y,0])
    mounted['positions']=np.round(mp,6).reshape(-1).tolist()
    # Strength upgrades retain one recognisable model and the same calibrated muzzle.
    inspection=packed((p-(p.min(axis=0)+p.max(axis=0))/2)*INSPECTION_SCALE,n,u,indices)
    for level in (1,2,3):mounts[family][level]=mounted;inspections[family][level]=inspection
    manifest[family]={'source':name,'sourceTriangles':len(indices)//3,'referenceLength':length,'mountedLength':length*MOUNT_SCALE,'mountScale':MOUNT_SCALE,'muzzle':muzzles[family],'displayIndex':list(SPECS).index(family)+1,'inspectionScale':INSPECTION_SCALE,'mountHeight':round(mount_height*MOUNT_SCALE,5)}

surface=ROOT/'assets/resources/toon-soldiers/weapons-surface.png'
surface.write_bytes((AUDIT/'selected-13/textures/surface.png').read_bytes())
surface_meta=Path(str(surface)+'.meta')
if not surface_meta.exists():
    m=json.loads(meta.read_text('utf8'));old=m['uuid'];surface_meta.write_text(json.dumps(m).replace(old,str(uuid.uuid4())),encoding='utf8')
surface_uri='data:image/png;base64,'+base64.b64encode(surface.read_bytes()).decode()
header='''// Generated by tools/models/import-toon-weapons.py from the supplied Toon Soldiers v2.0 package.
// One normalized mesh/atlas source is shared by native racing, garage and browser presentations.
import type { WeaponFamily } from './PartsCatalog';
export interface ToonWeaponMesh { positions: number[]; normals: number[]; uvs: number[]; colors: number[]; indices: number[]; }
'''
text=header+'export const toonWeaponMounts: Record<WeaponFamily, Record<number, ToonWeaponMesh>> = '+json.dumps(mounts,separators=(',',':'))+';\n'
text+='export const toonWeaponInspections: Record<WeaponFamily, Record<number, ToonWeaponMesh>> = '+json.dumps(inspections,separators=(',',':'))+';\n'
text+='export const toonWeaponSources: Record<WeaponFamily, string> = '+json.dumps({k:v['source'] for k,v in manifest.items()})+';\n'
text+='export const toonWeaponAtlas = '+json.dumps(atlas_uri)+';\n'
text+='export const toonWeaponFinish = '+json.dumps(FINISH)+';\n'
text+='export const toonWeaponSurface = '+json.dumps(surface_uri)+';\n'
target=ROOT/'assets/scripts/ToonWeaponData.ts';target.write_text(text,encoding='utf8')
if not Path(str(target)+'.meta').exists():
    m=json.loads((ROOT/'assets/scripts/WeaponModels.ts.meta').read_text('utf8'));m['uuid']=str(uuid.uuid4());Path(str(target)+'.meta').write_text(json.dumps(m,indent=2),encoding='utf8')

car_manifest=json.loads((ROOT/'output/asset-audit/simple-racer/game-import-manifest.json').read_text('utf8'))
offsets={key:round(car.get('weaponOffsetY',car['roof']-1.31),4) for key,car in car_manifest['cars'].items()}
target=ROOT/'assets/scripts/WeaponMounts.ts'
target.write_text("// Shared source-car mount heights keep every weapon aligned to its vehicle.\nimport type { VehicleId } from './VehicleCatalog';\nimport { simpleCars } from './SimpleRacerData';\nexport const weaponMuzzles = "+json.dumps(muzzles)+";\nexport function weaponRoofOffset(id: VehicleId): number { return simpleCars[id].weaponOffsetY; }\n",encoding='utf8')
if not Path(str(target)+'.meta').exists():
    m=json.loads((ROOT/'assets/scripts/WeaponModels.ts.meta').read_text('utf8'));m['uuid']=str(uuid.uuid4());Path(str(target)+'.meta').write_text(json.dumps(m,indent=2),encoding='utf8')

# Preserve unrelated cars, armor and their existing presentation data.
workshop=ROOT/'tools/home-front/workshop';assets=json.loads((workshop/'models.json').read_text('utf8'))
compact=lambda g:{'p':g['positions'],'n':g['normals'],'u':g['uvs'],'c':[v for i,v in enumerate(g['colors']) if i%4!=3],'i':g['indices'],'textured':True}
assets['weapons']={family:[{'name':SPECS[family][0],'g':compact(g)}] for family,g in base.items()}
assets['weaponMounts']={family:{level:dict(compact(g),weaponId=family) for level,g in levels.items()} for family,levels in mounts.items()}
assets['weaponInspections']={family:{level:dict(compact(g),weaponId=family) for level,g in levels.items()} for family,levels in inspections.items()}
assets['weaponAtlas']=atlas_uri
assets['weaponFinish']=FINISH
assets['weaponSurface']=surface_uri
assets['weaponInspectionScale']=INSPECTION_SCALE
assets['weaponMountScale']=MOUNT_SCALE
assets['weaponLengths']={key:length for key,(_,length) in SPECS.items()}
data=json.dumps(assets,separators=(',',':')).encode();(workshop/'models.json').write_bytes(data)
(workshop/'model-pack.js').write_text('window.DriftWorkshopModelPack='+json.dumps(base64.b64encode(gzip.compress(data,mtime=0)).decode())+';',encoding='utf8')
(AUDIT/'game-import-manifest.json').write_text(json.dumps({'weapons':manifest,'finish':FINISH,'atlas':str(asset.relative_to(ROOT)),'supportPatchPixels':[x,y,16,16],'supportUV':white,'sourceTriangles':sum(v['sourceTriangles'] for v in manifest.values()),'sharedAcross':'race / native garage / browser home / equipment / result previews'},indent=2),encoding='utf8')
print(json.dumps({'weapons':manifest,'atlasBytes':asset.stat().st_size,'generatedBytes':len(text),'supportPatch':patch},indent=2))
