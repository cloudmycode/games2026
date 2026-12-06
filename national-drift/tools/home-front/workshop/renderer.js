window.createWorkshopRenderer=async function(canvas){
 const T=THREE,assets=await window.getDriftGearAssets();
 __MODEL_FUNCTIONS__
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,16/9,.1,180);camera.position.set(0,13,24);camera.lookAt(0,0,-3);
 scene.add(new T.HemisphereLight('#d8f2ff','#334b6a',2.15));const key=new T.DirectionalLight('#effbff',2.5);key.position.set(-4,16,13);key.castShadow=true;key.shadow.mapSize.set(512,512);key.shadow.camera.left=-10;key.shadow.camera.right=10;key.shadow.camera.top=12;key.shadow.camera.bottom=-10;key.shadow.normalBias=.025;scene.add(key);const rim=new T.DirectionalLight('#52cfff',1.6);rim.position.set(7,6,-9);scene.add(rim);
 const ground=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({color:'#031426',opacity:.3}));ground.rotation.x=-Math.PI/2;ground.position.y=-.13;ground.receiveShadow=true;scene.add(ground);
 const stand=new T.Group();stand.position.set(.92,0,5);scene.add(stand);const metal=color=>new T.MeshStandardMaterial({color,metalness:.6,roughness:.46});
 addMesh(stand,new T.BoxGeometry(6.35,.64,3.05),metal('#182f45'),0,.22,0);addMesh(stand,new T.BoxGeometry(6.58,.13,3.25),metal('#8ba8b7'),0,.61,0);addMesh(stand,new T.BoxGeometry(6.26,.055,2.94),metal('#284759'),0,.705,0);
 for(const x of [-2.2,0,2.2])addMesh(stand,new T.BoxGeometry(1.25,.065,.045),new T.MeshBasicMaterial({color:'#63d8f3'}),x,.35,1.55);
 for(const x of [-2.85,2.85])for(const z of [-1.25,1.25])addMesh(stand,new T.CylinderGeometry(.065,.065,.045,6),metal('#d5e8ed'),x,.76,z);
 for(const x of [-2.55,2.55])addMesh(stand,new T.BoxGeometry(.25,.15,2.5),metal('#3b5668'),x,.78,0);
 const pivot=new T.Group();pivot.position.copy(stand.position);scene.add(pivot);let active=false,disposed=false,raf=0,last=0,drawn=0,yaw=1.1,manualUntil=0,currentKey='',models=null,presentation=null;
 const disposeObject=object=>{const seen=new Set();object.traverse(child=>{if(!child.isMesh)return;for(const resource of [child.geometry,...(Array.isArray(child.material)?child.material:[child.material])])if(resource&&!resource.userData.shared&&!seen.has(resource)){seen.add(resource);resource.dispose();}});};
 function show(data,carId){
  const item=data.items[data.index],level=Math.max(1,item.level),id=[item.id,level,data.slot==='armor'?carId:''].join(':');if(id===currentKey)return;const changedItem=pivot.userData.item!==item.id;pivot.userData.item=item.id;currentKey=id;let object;
  if(data.slot==='tires'){object=tireModel(data.index);object.rotation.z=0;}
  else if(data.slot==='nitro')object=bottleModel(data.index);
  else if(data.slot==='armor'){object=new T.Group();const body=models?.cars[carId],source=body?{p:body.positions,c:body.colors.flatMap((v,i)=>i%4===3?[]:[v/255]),i:body.indices}:assets.cars[0];const ghost=exportedMesh('ghost-'+carId,source);ghost.material=new T.MeshBasicMaterial({color:'#7acfe9',wireframe:true,transparent:true,opacity:.17,depthWrite:false});ghost.castShadow=false;object.add(ghost);object.add(exportedMesh('armor-'+data.index,assets.armor[data.index]));}
  else object=weaponModel(item.id,level);
  const box=new T.Box3().setFromObject(object),size=box.getSize(new T.Vector3()),fit=data.slot==='armor'?5.6:data.slot==='weapon'?5.7:4.25,scale=data.slot==='weapon'?1:fit/Math.max(size.x,size.y,size.z),center=box.getCenter(new T.Vector3());presentation={item:item.id,scale,modelSize:size.toArray(),displaySize:size.clone().multiplyScalar(scale).toArray()};object.scale.setScalar(scale);object.position.set(-center.x*scale,.82-box.min.y*scale,-center.z*scale);
  for(const child of [...pivot.children]){pivot.remove(child);disposeObject(child);}pivot.add(object);if(changedItem)yaw=data.slot==='tires'?1.1:data.slot==='weapon'?1.05:.1;
 }
 function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;const fit=Math.min(1,camera.aspect/(16/9));stand.position.x=pivot.position.x=.92*fit;stand.scale.setScalar(fit);pivot.scale.setScalar(fit);camera.updateProjectionMatrix();}
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 function frame(now){raf=0;if(!active||disposed)return;raf=requestAnimationFrame(frame);if(document.hidden){last=now;return;}const dt=Math.min(.05,(now-last)/1000||0);last=now;if(now>manualUntil)yaw+=dt*.26;pivot.rotation.y=yaw;if(now-drawn>1000/30){drawn=now;renderer.render(scene,camera);}}
 return {show,setModels(value){models=value;currentKey='';for(const [key,value]of meshCache)if(key.startsWith('ghost-')){value.geometry.dispose();value.material.dispose();meshCache.delete(key);}},rotate(dx){yaw+=dx*.013;manualUntil=performance.now()+1200;},setVisible(value){active=value;if(value&&!raf){last=performance.now();raf=requestAnimationFrame(frame);}else if(!value){cancelAnimationFrame(raf);raf=0;}},
  stats(){return {active,raf:!!raf,yaw,item:pivot.userData.item,inspectionScale:assets.weaponInspectionScale,presentation,cache:meshCache.size,gpu:renderer.info.memory};},
  dispose(){disposed=true;cancelAnimationFrame(raf);observer.disconnect();disposeObject(scene);for(const value of meshCache.values()){value.geometry.dispose();value.material.dispose();}meshCache.clear();weaponAtlasTexture.dispose();weaponSurfaceTexture.dispose();weaponMetalEnvironment.dispose();renderer.dispose();renderer.forceContextLoss();canvas.width=canvas.height=0;}
 };
};
