"""Build an offline comparison using exactly the game's current physical meshes and finishes."""
from pathlib import Path
import json,re,hashlib

ROOT=Path(__file__).resolve().parents[3]
SOURCE=Path(__file__).parent
OUT=ROOT/'output/asset-audit/toon-soldiers/scale-13'
OUT.mkdir(parents=True,exist_ok=True)
catalog=(ROOT/'assets/scripts/WeaponCatalog.ts').read_text('utf8')
entries=re.findall(r"\{ id: '([^']+)', source: '([^']+)', name: '([^']+)'.*?\blength: ([0-9.]+) \}",catalog,re.S)
assets=json.loads((ROOT/'tools/home-front/workshop/models.json').read_text('utf8'))
weapons=[]
for id,source,name,length in entries:
    original=assets['weaponInspections'][id]['1']
    physical={k:v for k,v in original.items() if k in ('p','n','u','c','i')}
    physical['p']=[round(v/assets['weaponInspectionScale'],7) for v in original['p']]
    actual=max(physical['p'][2::3])-min(physical['p'][2::3])
    assert abs(actual-float(length))<.00001,(id,actual,length)
    weapons.append({'id':id,'source':source,'name':name,'length':float(length),'finish':assets['weaponFinish'][id],'mesh':physical})
assert len(weapons)==13
assert sum(len(w['mesh']['i'])//3 for w in weapons)==2850
data={'weapons':weapons,'atlas':assets['weaponAtlas'],'surface':assets['weaponSurface']}
payload=json.dumps(data,ensure_ascii=False,separators=(',',':'))
html=(SOURCE/'page.html').read_text('utf8').replace('__STYLE__',(SOURCE/'style.css').read_text('utf8')).replace('__THREE__',(ROOT/'tools/home-front/workshop/three.min.js').read_text('utf8').replace('</script','<\\/script')).replace('__DATA__',payload.replace('</script','<\\/script')).replace('__APP__',(SOURCE/'app.js').read_text('utf8'))
by_id={w['id']:w for w in weapons}
html=html.replace('__PISTOL_CM__',str(round(by_id['pistol']['length']*100))).replace('__SNIPER_CM__',str(round(by_id['sniper']['length']*100))).replace('__LENGTH_RATIO__',f"{by_id['sniper']['length']/by_id['pistol']['length']:.1f}")
(OUT/'index.html').write_text(html,encoding='utf8')
manifest={'count':len(weapons),'units':'metres','sameScale':True,'source':'Current game meshes and WeaponCatalog dimensions','pageSha256':hashlib.sha256(html.encode()).hexdigest(),'weapons':[{k:v for k,v in w.items() if k!='mesh'} for w in weapons]}
(OUT/'dimensions.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'page':str(OUT/'index.html'),'bytes':len(html.encode()),'count':len(weapons),'minLength':min(w['length'] for w in weapons),'maxLength':max(w['length'] for w in weapons)},ensure_ascii=False))
