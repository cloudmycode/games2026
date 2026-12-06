"""Build compact, normalized game assets from the inspected Simple Racer sources."""
from pathlib import Path
import json,numpy as np,base64,shutil,uuid,re

PROJECT=Path(__file__).resolve().parents[2]
AUDIT=PROJECT/'output/asset-audit/simple-racer'
MODELS=json.loads((AUDIT/'model-audit.json').read_text('utf8'))
ATLAS=AUDIT/'extracted/Assets/SimpleRacer/Textures/SimpleRacer_Texture.png'
out=PROJECT/'assets/scripts/SimpleRacerData.ts'
def matrix(n):
    if 'matrix'in n:return np.array(n['matrix']).reshape((4,4),order='F')
    x,y,z,w=n.get('rotation',[0,0,0,1]);r=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    m=np.eye(4);m[:3,:3]=r@np.diag(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0]);return m
def read(name):
    rec=next(m for m in MODELS if m['name']==name);path=Path(rec['gltf']);d=json.loads(path.read_text('utf8'));b=(path.parent/d['buffers'][0]['uri']).read_bytes();parts=[]
    def attr(i):
        a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];size={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];dt={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']];width=np.dtype(dt).itemsize
        return np.ndarray((a['count'],size),dtype=dt,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',width*size),width)).copy()
    def walk(i,parent):
        node=d['nodes'][i];w=parent@matrix(node)
        if 'mesh'in node:
            for p in d['meshes'][node['mesh']]['primitives']:
                pos=attr(p['attributes']['POSITION'])@w[:3,:3].T+w[:3,3];n=attr(p['attributes']['NORMAL'])@np.linalg.inv(w[:3,:3]);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-10)
                ind=attr(p['indices']).reshape(-1).astype(int)
                if np.linalg.det(w[:3,:3])<0:ind=ind.reshape(-1,3)[:,[0,2,1]].reshape(-1)
                parts.append({'name':node.get('name',''),'material':d.get('materials',[{}])[p.get('material',0)].get('name',''),'p':pos,'n':n,'u':attr(p['attributes']['TEXCOORD_0']),'i':ind})
        for child in node.get('children',[]):walk(child,w)
    for i in d['scenes'][d.get('scene',0)]['nodes']:walk(i,np.eye(4))
    return parts
def pack(parts):
    positions=[];normals=[];uvs=[];colors=[];indices=[]
    for p in parts:
        start=len(positions)//3;positions.extend(p['p'].round(5).reshape(-1).tolist());normals.extend(p['n'].round(5).reshape(-1).tolist());uvs.extend(p['u'].round(6).reshape(-1).tolist());indices.extend((p['i']+start).tolist())
        shade=.77+.23*np.maximum(0,p['n']@np.array([-.36,.85,-.38]));colors.extend(np.column_stack([shade,shade,shade,np.ones(len(shade))]).round(4).reshape(-1).tolist())
    return {'positions':positions,'normals':normals,'uvs':uvs,'colors':colors,'indices':indices}
specs={
    'kart':('SR_Veh_Kart_Red',.82,-.76,.76,.27),
    'quad':('SR_Veh_QuadBike_Yellow',.84,-.78,.77,.38),
    'derby':('SR_Veh_DerbyCar_Blue',.98,-1.16,1.12,.37),
    'feiyan':('SR_Veh_StreetCar_Lime',.99,-1.11,1.09,.37),
    'offroad':('SR_Veh_OffRoadTruck_Green',1.12,-1.30,1.24,.46),
    'sprint':('SR_Veh_SprintCar_Red',1.03,-1.16,1.10,.40),
    'muscle':('SR_Veh_MuscleCar_Purple',1.10,-1.38,1.28,.39),
    'monster':('SR_Veh_MonsterTruck_Orange',1.27,-1.22,1.19,.69),
    'truck':('SR_Veh_RacingTruck_LightBlue',1.13,-1.28,1.25,.47),
    'stock':('SR_Veh_StockCar_Yellow',1.10,-1.34,1.28,.39),
    'jifeng':('SR_Veh_MuscleSports_Orange',1.08,-1.36,1.27,.37),
    'gale':('SR_Veh_RalleyCar_White',1.04,-1.19,1.13,.37),
    'leiting':('SR_Veh_SuperSports_Blue',1.12,-1.40,1.34,.37),
    'formula':('SR_Veh_F1Car_Red',1.10,-1.50,1.31,.42),
}
cars={}
for id,(name,track,front,rear,radius)in specs.items():
    parts=read(name);wheels=[p for p in parts if '_Wheel_'in p['name']];body=[p for p in parts if '_Wheel_'not in p['name']]
    centers=[(p['p'].min(axis=0)+p['p'].max(axis=0))/2 for p in wheels]
    f=np.mean([c[2]for p,c in zip(wheels,centers)if re.search(r'_F[LR]$',p['name'])]);r=np.mean([c[2]for p,c in zip(wheels,centers)if re.search(r'_R[LR]$',p['name'])])
    assert len(wheels)==4, name+' must have four independent wheels'
    sx=track/np.mean([abs(c[0])for c in centers]);sz=(rear-front)/(f-r);sy=radius/np.mean([np.ptp(p['p'],axis=0)[1]/2 for p in wheels]);miny=min(p['p'][:,1].min()for p in parts)
    # Source cars face +Z; game cars face -Z. Preserve the game's measured wheel/track coordinates.
    transform=np.diag([-sx,sy,-sz])
    for p in parts:
        p['p']=p['p']@transform.T;p['p'][:,1]-=miny*sy;p['p'][:,2]+=front+f*sz
        p['n']=p['n']@np.linalg.inv(transform);p['n']/=np.maximum(np.linalg.norm(p['n'],axis=1,keepdims=True),1e-10)
        if '_Wheel_'not in p['name']:
            over=np.abs(p['p'][:,0])>track
            p['p'][over,0]=np.sign(p['p'][over,0])*(track+(np.abs(p['p'][over,0])-track)*.3)
            p['n'][over,0]/=.3;p['n']/=np.maximum(np.linalg.norm(p['n'],axis=1,keepdims=True),1e-10)
    wheeldata=[]
    for p in wheels:
        center=(p['p'].min(axis=0)+p['p'].max(axis=0))/2;p['p'][:,0]+=np.sign(center[0])*track-center[0]
        center=(p['p'].min(axis=0)+p['p'].max(axis=0))/2;local={**p,'p':p['p']-center};bounds=np.ptp(p['p'],axis=0)
        wheeldata.append({'name':p['name'],'center':center.round(5).tolist(),'front':bool(re.search(r'_F[LR]$',p['name'])),'side':1 if center[0]>0 else -1,'width':round(float(bounds[0]),5),'radius':round(float(bounds[1])/2,5),'mesh':pack([local])})
    allpos=np.concatenate([p['p']for p in parts]);roof=float(max(p['p'][:,1].max()for p in body));bounds=[allpos.min(axis=0).round(4).tolist(),allpos.max(axis=0).round(4).tolist()]
    central=np.concatenate([p['p'] for p in body]);central=central[(abs(central[:,0])<.60)&(abs(central[:,2])<.50)]
    mount=float(central[:,1].max()) if len(central) else roof
    peer=read(name.rsplit('_',1)[0]+('_Red' if name.endswith('_Blue') else '_Blue'))
    peer=[p for p in peer if '_Wheel_' not in p['name']]
    # UV seams can change the vertex count between colour variants. Compare row
    # populations instead of assuming matching vertices or a common paint row.
    original_uv=np.concatenate([p['u'] for p in body]);alternate_uv=np.concatenate([p['u'] for p in peer])
    source_rows=original_uv[original_uv[:,0]<.5,1];peer_rows=alternate_uv[alternate_uv[:,0]<.5,1]
    bins=np.unique(source_rows.round(2))
    score=lambda row:np.count_nonzero(abs(source_rows-row)<.006)-np.count_nonzero(abs(peer_rows-row)<.006)
    paint_bin=max(bins,key=score);assert score(paint_bin)>0,name+' has no identifiable paint strip'
    rows,counts=np.unique(source_rows[abs(source_rows-paint_bin)<.006].round(4),return_counts=True);paint_v=float(rows[np.argmax(counts)])
    cars[id]={'source':name,'paintV':paint_v,'body':pack(body),'full':pack(parts),'wheels':wheeldata,'roof':round(roof,4),'weaponOffsetY':round(mount-1.31,4),'bounds':bounds}
    print(id,name,'roof',round(roof,2),'bounds',bounds)

envspec={
 'barrier':('SR_Prop_Barrier_01',3.5,True),
 'tires':('SR_Prop_TirePile_01',2.4,False),
 'pitstop':('SR_Bld_Pitstop_Large',15,False),
 'tent':('SR_Bld_Tent_Shop_Blue',6,False),
 'flag':('SR_Prop_Flag_03',4.5,False),
 'tools':('SR_Prop_ToolCart',1.6,False),
 'stands':('SR_Bld_Stands',13,False),
 'pitstopSmall':('SR_Bld_Pitstop_Small',9,False),
 'tentRed':('SR_Bld_Tent_Shop_Red',6,False),
 'arrow':('SR_Prop_ArrowSign_01',2.5,False),
 'danger':('SR_Prop_DangerSign',2.7,False),
 'cone':('SR_Prop_Cone',.85,False),
 'floodlight':('SR_Prop_Floodlight',7.5,False),
 'streetlamp':('SR_Prop_StreetLamp',5.5,False),
 'flagTower':('SR_Prop_FlagTower',6.5,False),
 'fence':('SR_Prop_Fence',4,True),
 'fuel':('SR_Prop_FuelCart',1.8,False),
}
env={}
for key,(name,size,along_z)in envspec.items():
    parts=read(name)
    # Fence_Alpha uses a separate transparent texture. Keep its atlas-mapped frame only.
    if key=='fence':parts=[p for p in parts if p['material']=='lambert1']
    pos=np.concatenate([p['p']for p in parts]);lo=pos.min(axis=0);hi=pos.max(axis=0);center=(lo+hi)/2;center[1]=lo[1];scale=size/max(hi-lo)
    rot=np.array([[0,0,1],[0,1,0],[-1,0,0]])if along_z and hi[0]-lo[0]>hi[2]-lo[2]else np.eye(3)
    for p in parts:p['p']=((p['p']-center)*scale)@rot.T;p['n']=p['n']@rot.T
    env[key]=pack(parts)
header='''// Generated by tools/models/import-simple-racer.py from the locally supplied Simple Racer package.
// Original atlas, UVs and independent wheel geometry are retained; game-space normalization is deterministic.
export interface SimpleMesh { positions: number[]; normals: number[]; uvs: number[]; colors: number[]; indices: number[]; }
export interface SimpleWheel { name: string; center: number[]; front: boolean; side: number; width: number; radius: number; mesh: SimpleMesh; }
export interface SimpleCar { source: string; paintV: number; body: SimpleMesh; full: SimpleMesh; wheels: SimpleWheel[]; roof: number; weaponOffsetY: number; bounds: number[][]; }
'''
text=header+'export const simpleCars: Record<string, SimpleCar> = '+json.dumps(cars,separators=(',',':'))+';\n'
text+='export const simpleEnvironment: Record<string, SimpleMesh> = '+json.dumps(env,separators=(',',':'))+';\n'
text+='export const simpleAtlas = '+json.dumps('data:image/png;base64,'+base64.b64encode(ATLAS.read_bytes()).decode())+';\n'
out.write_text(text,encoding='utf8')
atlas=PROJECT/'assets/resources/simple-racer/atlas.png';atlas.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ATLAS,atlas)
meta_path=Path(str(atlas)+'.meta')
if not meta_path.exists():
    meta=json.loads((PROJECT/'assets/resources/track-art/harbor.png.meta').read_text('utf8'));old=meta['uuid'];new=str(uuid.uuid4());meta=json.loads(json.dumps(meta).replace(old,new));meta['subMetas']['6c48a']['displayName']='Simple Racer Shared Atlas';meta_path.write_text(json.dumps(meta,indent=2),encoding='utf8')
(PROJECT/'output/asset-audit/simple-racer/game-import-manifest.json').write_text(json.dumps({'cars':{k:{x:v[x]for x in ['source','roof','weaponOffsetY','bounds']}for k,v in cars.items()},'environment':{k:v[0]for k,v in envspec.items()},'atlas':'assets/resources/simple-racer/atlas.png','generatedBytes':out.stat().st_size},indent=2),encoding='utf8')
print('GENERATED',out.stat().st_size,'bytes')
