(async function(){
 'use strict';
 const T=THREE,stage=document.querySelector('#stage'),canvas=document.querySelector('#scene'),progress=document.querySelector('#progress');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor('#dbe5eb');
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.1,10000);scene.add(new T.HemisphereLight('#f2f8ff','#758373',1.65));
 const sun=new T.DirectionalLight('#fff5dd',1.65);sun.position.set(-120,240,100);scene.add(sun);
 const g=await fetch('scene.gltf').then(r=>{if(!r.ok)throw Error('Scene '+r.status);return r.json();});progress.textContent='还原场景布局与共享模型…';
 const binary=await fetch(g.buffers[0].uri).then(r=>r.arrayBuffer()),summary=g.extras;
 const categories={environment:'跑道与地面',vehicles:'车辆',buildings:'建筑',props:'道具',characters:'人物',effects:'静态特效'},categoryGroups={},batches=new Map(),geometries=new Map(),visible={};
 for(const key of Object.keys(categories)){categoryGroups[key]=new T.Group();scene.add(categoryGroups[key]);visible[key]=true;}
 function array(index){const a=g.accessors[index],v=g.bufferViews[a.bufferView],width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],Ctor=a.componentType===5125?Uint32Array:Float32Array;return new Ctor(binary,(v.byteOffset||0)+(a.byteOffset||0),a.count*width);}
 function geometry(p,negative){const key=p.attributes.POSITION+':'+p.indices+':'+negative;if(geometries.has(key))return geometries.get(key);const x=new T.BufferGeometry();
  for(const [attr,size,name]of [['POSITION',3,'position'],['NORMAL',3,'normal'],['TEXCOORD_0',2,'uv'],['COLOR_0',4,'color']])if(p.attributes[attr]!==undefined)x.setAttribute(name,new T.BufferAttribute(array(p.attributes[attr]),size));
  const indices=array(p.indices).slice();if(negative)for(let i=0;i<indices.length;i+=3){const t=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=t;}x.setIndex(new T.BufferAttribute(indices,1));if(!x.getAttribute('normal'))x.computeVertexNormals();x.computeBoundingBox();x.computeBoundingSphere();geometries.set(key,x);return x;
 }
 const loader=new T.TextureLoader(),textureMap=await Promise.all(g.textures.map(async texture=>{const map=await loader.loadAsync(g.images[texture.source].uri);map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return map;}));
 const mats=g.materials.map(m=>{const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[1,1,1,1];return new T.MeshLambertMaterial({name:m.name,color:new T.Color(c[0],c[1],c[2]),map:p.baseColorTexture?textureMap[p.baseColorTexture.index]:null,side:T.DoubleSide,alphaTest:m.alphaMode==='MASK'?m.alphaCutoff||.5:0,transparent:m.alphaMode==='BLEND',opacity:c[3]});});
 const nodes=g.nodes.filter(n=>n.mesh!==undefined);let triangles=0;
 for(const node of nodes){const matrix=new T.Matrix4().fromArray(node.matrix),negative=matrix.determinant()<0,category=node.extras.category;
  for(const p of g.meshes[node.mesh].primitives){const key=[p.attributes.POSITION,p.indices,p.material,category,negative].join(':');if(!batches.has(key))batches.set(key,{geometry:geometry(p,negative),material:mats[p.material],category,items:[]});batches.get(key).items.push({matrix,node});triangles+=g.accessors[p.indices].count/3;}
 }
 const pickable=[];
 for(const batch of batches.values()){const mesh=new T.InstancedMesh(batch.geometry,batch.material,batch.items.length);batch.items.forEach((item,i)=>mesh.setMatrixAt(i,item.matrix));mesh.instanceMatrix.needsUpdate=true;mesh.userData.items=batch.items;mesh.computeBoundingSphere();categoryGroups[batch.category].add(mesh);pickable.push(mesh);}
 const target=new T.Vector3(),spherical={yaw:-.58,pitch:.88,distance:100},raycaster=new T.Raycaster();let currentView='all',selected=null,drag=null,userMoved=false;
 function boxOf(list){const box=new T.Box3();for(const n of list){box.expandByPoint(new T.Vector3(...n.extras.bounds[0]));box.expandByPoint(new T.Vector3(...n.extras.bounds[1]));}return box;}
 function viewNodes(id){return id==='all'?nodes:nodes.filter(n=>n.extras.layout===id);}
 function fit(list,resetAngles=true){const box=boxOf(list),size=box.getSize(new T.Vector3());box.getCenter(target);const aspect=stage.clientWidth/stage.clientHeight,radius=size.length()/2;
  spherical.distance=Math.max(5,radius/Math.sin(camera.fov*Math.PI/360)/Math.min(1,aspect));if(resetAngles){spherical.yaw=-.58;spherical.pitch=.88;}
  // Fit the projected source bounds instead of leaving space for an empty bounding sphere.
  for(let pass=0;pass<3;pass++){updateCamera();camera.updateMatrixWorld();let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
   for(const node of list){const [a,b]=node.extras.bounds;for(const x of [a[0],b[0]])for(const y of [a[1],b[1]])for(const z of [a[2],b[2]]){const p=new T.Vector3(x,y,z).project(camera);x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);y0=Math.min(y0,p.y);y1=Math.max(y1,p.y);}}
   const half=spherical.distance*Math.tan(camera.fov*Math.PI/360),right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
   target.addScaledVector(right,(x0+x1)*.5*half*aspect).addScaledVector(up,(y0+y1)*.5*half);spherical.distance*=Math.max((x1-x0)/1.77,(y1-y0)/1.7);
  }updateCamera();}
 function updateCamera(){const {yaw,pitch,distance}=spherical;camera.position.set(target.x+Math.sin(yaw)*Math.cos(pitch)*distance,target.y+Math.sin(pitch)*distance,target.z+Math.cos(yaw)*Math.cos(pitch)*distance);camera.lookAt(target);}
 const viewLabels={all:['全部场景','原始摆放与比例'],paved:['铺装赛道','混凝土模块与维修设施'],oval:['椭圆竞速场','倾斜弯道与两侧看台'],stunt:['红色立体特技','连续起伏、垂直环与高架'],arena:['泥地体育场','封闭看台与土坡竞技区']};
 function setView(id){currentView=id;userMoved=false;fit(viewNodes(id));for(const b of document.querySelectorAll('[data-view]'))b.classList.toggle('selected',b.dataset.view===id);const label=viewLabels[id];document.querySelector('#view-label b').textContent=label[0];document.querySelector('#view-label span').textContent=label[1];}
 function resize(){renderer.setSize(stage.clientWidth,stage.clientHeight,false);camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();if(!userMoved)fit(viewNodes(currentView),false);}
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
 for(const [key,name]of Object.entries(categories)){const count=nodes.filter(n=>n.extras.category===key).length;if(!count)continue;const label=document.createElement('label');label.innerHTML='<input type="checkbox" checked data-layer="'+key+'"><span>'+name+'</span><small>'+count+' 部件</small>';label.querySelector('input').onchange=e=>{visible[key]=e.target.checked;categoryGroups[key].visible=e.target.checked;};document.querySelector('#layers').append(label);}
 document.querySelector('#top-view').onclick=()=>{spherical.pitch=Math.PI/2-.002;userMoved=true;updateCamera();};
 document.querySelector('#wireframe').onclick=e=>{const value=e.target.getAttribute('aria-pressed')!=='true';e.target.setAttribute('aria-pressed',String(value));for(const m of mats)m.wireframe=value;};
 document.querySelector('#reset').onclick=()=>setView(currentView);
 document.querySelector('#focus-selected').onclick=()=>{if(selected){fit(nodes.filter(n=>n.extras.entity===selected.extras.entity));userMoved=true;}};
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 const points=new Map();let pinch=null;
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});drag={x:e.clientX,y:e.clientY,pan:e.button===2||e.button===1||e.shiftKey};canvas.classList.add('dragging');if(points.size===2){const p=[...points.values()];pinch=Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y);}});
 canvas.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});userMoved=true;
  if(points.size===2){const p=[...points.values()],distance=Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y);if(pinch)spherical.distance*=pinch/Math.max(1,distance);pinch=distance;updateCamera();return;}
  if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(drag.pan){const factor=spherical.distance*.0016,right=new T.Vector3().setFromMatrixColumn(camera.matrix,0),up=new T.Vector3().setFromMatrixColumn(camera.matrix,1);target.addScaledVector(right,-dx*factor).addScaledVector(up,dy*factor);}else{spherical.yaw-=dx*.005;spherical.pitch=Math.max(.04,Math.min(Math.PI/2-.002,spherical.pitch+dy*.004));}updateCamera();});
 function end(e){points.delete(e.pointerId);pinch=null;drag=null;canvas.classList.remove('dragging');}canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
 canvas.addEventListener('wheel',e=>{e.preventDefault();spherical.distance=Math.max(1,Math.min(15000,spherical.distance*Math.exp(e.deltaY*.001)));userMoved=true;updateCamera();},{passive:false});
 canvas.addEventListener('dblclick',e=>{const r=canvas.getBoundingClientRect();raycaster.setFromCamera(new T.Vector2((e.clientX-r.x)/r.width*2-1,-(e.clientY-r.y)/r.height*2+1),camera);const hit=raycaster.intersectObjects(pickable,false).find(h=>categoryGroups[h.object.userData.items[h.instanceId].node.extras.category].visible);if(!hit)return;selected=hit.object.userData.items[hit.instanceId].node;document.querySelector('#selection').hidden=false;document.querySelector('#selected-name').textContent=selected.extras.instanceName;document.querySelector('#selected-type').textContent=categories[selected.extras.category]||'场景物体';document.querySelector('#focus-selected').click();});
 document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='r')setView(currentView);});
 document.querySelector('#total').textContent=summary.sourcePrefabInstances+' 个场景实例';
 document.querySelector('#missing').textContent=summary.missingPrefabs.length?'原包缺少 '+summary.missingPrefabs.length+' 处预制体引用，这些物体未补造。':'场景引用均已解析。';
 document.querySelector('#render-info').textContent=summary.renderers+' 个可见网格部件 · '+summary.textureCount+' 张原始贴图';
 new ResizeObserver(resize).observe(stage);setView('all');resize();document.querySelector('#loading').remove();
 let frames=0,disposed=false,frame=0;function render(){if(disposed)return;renderer.render(scene,camera);frames++;frame=requestAnimationFrame(render);}render();
 function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);for(const x of geometries.values())x.dispose();for(const m of mats)m.dispose();for(const t of textureMap)t.dispose();renderer.dispose();renderer.forceContextLoss();}
 window.addEventListener('pagehide',dispose,{once:true});
 window.SimpleRacerDemoPreview={ready:true,summary,selectView:setView,stats:()=>({frames,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,batches:batches.size,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,currentView,visible:{...visible},camera:camera.position.toArray(),target:target.toArray(),expectedTriangles:triangles,disposed}),focusBounds:(min,max)=>{fit([{extras:{bounds:[min,max]}}]);userMoved=true;},dispose};
})().catch(error=>{console.error(error);document.querySelector('#progress').textContent='读取失败：'+error.message;document.querySelector('#loading i').style.display='none';window.SimpleRacerDemoPreview={ready:false,error:String(error)};});
