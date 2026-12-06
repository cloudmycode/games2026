"""Build an offline, curated weapon selection page from the user's marked contact sheet."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,struct,base64,shutil,zipfile,io

PROJECT=Path(__file__).resolve().parents[3]
AUDIT=PROJECT/'output/asset-audit/toon-soldiers'
OUT=AUDIT/'selected-13'
OUT.mkdir(parents=True,exist_ok=True)
MODELS=OUT/'models';MODELS.mkdir(exist_ok=True)
SPEC=[
 ('handgun','手枪',1,'基础配发','轻巧入门','石墨灰枪身 / 冷银套筒',.60,.65,[.94,.98,1.0]),
 ('revolver','左轮手枪',1,'基础配发','单发辨识','拉丝银灰 / 深色握把',.76,.55,[1,.99,.97]),
 ('submachinegun','冲锋枪',2,'标准火力','近距连射','深蓝灰枪身 / 黄铜弹匣',.68,.62,[.88,.96,1.0]),
 ('assault_rifle_A','突击步枪 A',2,'标准火力','常规主武器','冷灰钢 / 石墨握把',.70,.56,[.94,.98,1]),
 ('assault_rifle_B','突击步枪 B',2,'标准火力','紧凑进阶','青灰钢 / 深色护木',.72,.54,[.90,1,.98]),
 ('shotgun','霰弹枪',2,'标准火力','近距爆发','冷灰枪身 / 加深枪口',.67,.62,[.96,.99,1]),
 ('sniper_rifle','狙击步枪',3,'精准与支援','远距精准','原木枪托 / 蓝灰枪管',.74,.68,[1,1,1]),
 ('light_machinegun','轻机枪',3,'精准与支援','持续压制','蓝灰金属 / 黄铜弹链',.76,.56,[.93,.98,1]),
 ('heavy_machinegun','重机枪',4,'重型攻坚','重型压制','深钢灰 / 暖金弹链',.82,.52,[.96,.99,1]),
 ('grenade_launcher','榴弹发射器',4,'重型攻坚','范围抛射','冷灰机匣 / 深色弹鼓',.72,.58,[.94,.99,1]),
 ('flamethrower','喷火器',4,'重型攻坚','持续范围','铜棕管路 / 炭灰护罩',.76,.64,[1,.99,.96]),
 ('rocket_launcher','火箭筒',5,'终极重装','重型爆发','橄榄绿弹体 / 银灰隔热罩',.75,.61,[1,1,1]),
 ('minigun','加特林机枪',5,'终极重装','终阶压制','深钢灰机匣 / 拉丝银色枪管',.86,.49,[.97,.99,1]),
]
EXCLUDED=['crossbow','knife','medigun','needle_gun','welder','wrench']
assert len(SPEC)==13 and len({s[0] for s in SPEC})==13

def matrix(n):
    if 'matrix' in n:return np.array(n['matrix']).reshape((4,4),order='F')
    x,y,z,w=n.get('rotation',[0,0,0,1]);r=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    m=np.eye(4);m[:3,:3]=r@np.diag(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0]);return m

def mesh(name):
    path=AUDIT/'converted'/('weapon_'+name)/'scene.gltf';d=json.loads(path.read_text('utf8'));blob=(path.parent/d['buffers'][0]['uri']).read_bytes();parts=[]
    def attr(i):
        a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];s={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]);return np.ndarray((a['count'],s),dtype=dt,buffer=blob,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',s*dt.itemsize),dt.itemsize)).copy()
    upright=np.array([[1,0,0],[0,0,1],[0,-1,0]])
    def walk(i,parent):
        n=d['nodes'][i];w=parent@matrix(n)
        if 'mesh' in n:
            for q in d['meshes'][n['mesh']]['primitives']:
                p=(attr(q['attributes']['POSITION'])@w[:3,:3].T+w[:3,3])@upright.T
                normal=(attr(q['attributes']['NORMAL'])@np.linalg.inv(w[:3,:3]))@upright.T;normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-12)
                indices=attr(q['indices']).reshape(-1).astype(int)
                if np.linalg.det(w[:3,:3])<0:indices=indices.reshape(-1,3)[:,[0,2,1]].reshape(-1)
                p-=np.array([(p[:,0].min()+p[:,0].max())/2,p[:,1].min(),(p[:,2].min()+p[:,2].max())/2])
                parts.append((p,normal,attr(q['attributes']['TEXCOORD_0']),indices))
        for c in n.get('children',[]):walk(c,w)
    for i in d['scenes'][d.get('scene',0)]['nodes']:walk(i,np.eye(4))
    assert len(parts)==1
    return parts[0]

meshes={s[0]:mesh(s[0]) for s in SPEC}
original=Image.open(AUDIT/'textures/TS_weapons_texture.png').convert('RGB')
rgb=np.asarray(original).astype(float)/255;r,g,b=np.moveaxis(rgb,-1,0);luma=rgb@np.array([.2126,.7152,.0722])
warm=(r-b>.06)&(r>g*1.07)&(g>b*1.10)
olive=(g>=r*.94)&(g>b*1.15)&(r>b*1.05)
brass=warm&(r>.27)&(g>b*1.3)
neutral=rgb*.45+luma[:,:,None]*.55
steel=(neutral**.76*1.23+.008)*[.94,.99,1.06]
colored=rgb**.86*1.14+.004
graded=np.where((warm|olive)[:,:,None],colored,steel)
base=Image.fromarray(np.uint8(np.clip(graded,0,1)*255))
mr=np.zeros((*luma.shape,3),dtype=np.uint8);mr[:,:,0]=255;mr[:,:,1]=140;mr[:,:,2]=230
mr[luma<.035,1]=205;mr[luma<.035,2]=120
mr[olive,1]=185;mr[olive,2]=180
mr[brass,1]=116;mr[brass,2]=255
# Only the sniper's warm atlas region is wood; copper on the flamethrower stays metallic.
wood_mask=Image.new('1',original.size);draw=ImageDraw.Draw(wood_mask)
_,_,uv,indices=meshes['sniper_rifle']
for tri in indices.reshape(-1,3):draw.polygon([(float(uv[i,0])*original.width,float(uv[i,1])*original.height) for i in tri],fill=1)
wood=np.asarray(wood_mask)&warm;mr[wood,1]=245;mr[wood,2]=14
maps={'recommended':base,'original':original,'surface':Image.fromarray(mr)}
texdir=OUT/'textures';texdir.mkdir(exist_ok=True)
textures={}
for name,im in maps.items():
    path=texdir/(name+'.png');im.save(path);textures[name]='data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode()

catalog=[]
for rank,(id,label,tier,tier_name,role,finish,metallic,roughness,tint) in enumerate(SPEC,1):
    p,n,u,indices=meshes[id];arrays=[(p.astype('<f4'),34962),(n.astype('<f4'),34962),(u.astype('<f4'),34962),(indices.astype('<u2'),34963)]
    blob=bytearray();views=[]
    for a,target in arrays:
        blob.extend(b'\0'*(-len(blob)%4));views.append({'buffer':0,'byteOffset':len(blob),'byteLength':a.nbytes,'target':target});blob.extend(a.tobytes())
    accessors=[{'bufferView':0,'componentType':5126,'count':len(p),'type':'VEC3','min':p.min(axis=0).tolist(),'max':p.max(axis=0).tolist()},
               {'bufferView':1,'componentType':5126,'count':len(n),'type':'VEC3'},
               {'bufferView':2,'componentType':5126,'count':len(u),'type':'VEC2'},
               {'bufferView':3,'componentType':5123,'count':len(indices),'type':'SCALAR'}]
    doc={'asset':{'version':'2.0','generator':'National Drift · curated selection'},'scene':0,'scenes':[{'nodes':[0]}],
         'nodes':[{'mesh':0,'name':'weapon_'+id}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'TEXCOORD_0':2},'indices':3,'material':0}]}],
         'buffers':[{'byteLength':len(blob)}],'bufferViews':views,'accessors':accessors,
         'images':[{'uri':'recommended'},{'uri':'surface'}],'textures':[{'source':0,'sampler':0},{'source':1,'sampler':0}],
         'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],
         'materials':[{'name':finish,'pbrMetallicRoughness':{'baseColorFactor':tint+[1],'metallicFactor':metallic,'roughnessFactor':roughness,
                       'baseColorTexture':{'index':0},'metallicRoughnessTexture':{'index':1}}}]}
    browser=json.loads(json.dumps(doc));browser['buffers'][0]['uri']='data:application/octet-stream;base64,'+base64.b64encode(blob).decode()
    # A self-contained GLB uses the exact PBR finish shown in the page.
    for image in doc['images']:
        data=(texdir/(image.pop('uri')+'.png')).read_bytes();blob.extend(b'\0'*(-len(blob)%4));image['bufferView']=len(doc['bufferViews']);image['mimeType']='image/png';doc['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':len(data)});blob.extend(data)
    doc['buffers'][0]['byteLength']=len(blob);blob.extend(b'\0'*(-len(blob)%4));js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
    filename=f'Lv{rank:02d}-{id}'
    (MODELS/(filename+'.glb')).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(js)+len(blob))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
    shutil.copyfile(AUDIT/'weapons'/('weapon_'+id+'.FBX'),MODELS/(filename+'.FBX'))
    item={'id':id,'name':label,'rank':rank,'tier':tier,'tierName':tier_name,'role':role,'finish':finish,'metallic':metallic,'roughness':roughness,'tint':tint,
          'triangles':len(indices)//3,'vertices':len(p),'glb':'models/'+filename+'.glb','fbx':'models/'+filename+'.FBX','doc':browser}
    thumb=OUT/'renders'/(id+'.png')
    if thumb.exists():item['thumb']='data:image/png;base64,'+base64.b64encode(thumb.read_bytes()).decode()
    catalog.append(item)

assert sum(x['triangles'] for x in catalog)==2850
manifest={'selectionSource':'User-marked contact sheet, 2026-11-14','count':13,'totalTriangles':2850,'excluded':EXCLUDED,
          'orderMeaning':'Suggested unlock order for visual review, not damage or balance measurements',
          'weapons':[{k:v for k,v in m.items() if k not in ('doc','thumb')} for m in catalog]}
(OUT/'selection.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
source=Path(__file__).parent
payload=json.dumps({'weapons':catalog,'textures':textures},ensure_ascii=False,separators=(',',':'))
html=(source/'page.html').read_text('utf8').replace('__STYLE__',(source/'style.css').read_text('utf8')).replace('__THREE__',(PROJECT/'tools/home-front/workshop/three.min.js').read_text('utf8').replace('</script','<\\/script')).replace('__DATA__',payload.replace('</script','<\\/script')).replace('__APP__',(source/'app.js').read_text('utf8'))
(OUT/'index.html').write_text(html,encoding='utf8')
readme='''National Drift · 13 款武器选型页
按用户标注保留 13 款，排除弩、军刀、医疗枪、针枪、焊接器、扳手。
index.html 可直接用桌面浏览器离线打开，需要 WebGL；不依赖外部网络。
模型按 Lv01–Lv13 建议解锁顺序排列，等级仅用于选型，不是已确认的伤害或解锁配置。
models/ 提供原始 FBX 和本页配色、材质的 GLB。GLB 已校正 Y-up，并按源尺寸落地居中；未修改源拓扑。
textures/ 为推荐颜色、原贴图和 PBR 粗糙度/金属度图集。
选型网页与当前游戏资产分开；没有改动当前游戏伤害、解锁、装备和保存数据。
'''
(OUT/'README.txt').write_text(readme,encoding='utf-8-sig')
with zipfile.ZipFile(OUT/'13-weapons.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
    for file in MODELS.iterdir():archive.write(file,file.relative_to(OUT))
    for file in texdir.iterdir():archive.write(file,file.relative_to(OUT))
    for name in ('selection.json','README.txt','index.html'):archive.write(OUT/name,name)
print(json.dumps({'page':str(OUT/'index.html'),'count':len(catalog),'triangles':2850,'htmlBytes':len(html.encode()),'zipBytes':(OUT/'13-weapons.zip').stat().st_size},ensure_ascii=True))
