async function initializeProductionGarage(){
 const raw='__NATIVE_PACKED__',data=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
 const pack=JSON.parse(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
 const body=assets.cars[0],colors=[];for(let i=0;i<body.c.length;i+=3)colors.push(Math.round(body.c[i]*255),Math.round(body.c[i+1]*255),Math.round(body.c[i+2]*255),255);
 pack.cars.feiyan={positions:body.p,colors,indices:body.i};
 const homeModels={cars:pack.cars,attachments:Object.fromEntries(Object.keys(pack.cars).map(id=>[id,[pack.gun]]))};
 const garageState=__NATIVE_STATE__;
 __NATIVE_SCRIPTS__
 const original=window.DriftFrontEnd;
 original.connect({
  state(){garageState.balance=state.coins;const car=garageState.cars.find(car=>car.id==='feiyan');car.metrics=totals(state.equipped);return garageState;},
  models(){return homeModels;},unlockAudio(){},
  command(action,value,amount){
   if(action==='navigate'){if(value==='garage')garageState.preview='feiyan';}
   else if(action==='preview'&&garageState.cars.some(car=>car.id===value))garageState.preview=value;
   else if(action==='equipment'){openEquipment();return;}
   else if(action==='volume')garageState.volumes[value]=amount;
   else if(action==='mute')garageState.muted=!garageState.muted;
   else if(action==='start'||action==='controls')feedback('当前为车库与配件库设计预览');
   original.sync();
  },
 });
 await original.ready;original.hide();
 original.setComposition=group=>{
  group.updateMatrixWorld(true);const inverse=new THREE.Matrix4().copy(group.matrixWorld).invert(),point=new THREE.Vector3(),tint=new THREE.Color(),mesh={positions:[],colors:[],indices:[]};
  group.traverse(child=>{if(!child.isMesh)return;const position=child.geometry.getAttribute('position'),color=child.geometry.getAttribute('color'),matrix=new THREE.Matrix4().multiplyMatrices(inverse,child.matrixWorld),offset=mesh.positions.length/3;
   for(let i=0;i<position.count;i++){point.fromBufferAttribute(position,i).applyMatrix4(matrix);mesh.positions.push(point.x,point.y,point.z);if(color)tint.setRGB(color.getX(i),color.getY(i),color.getZ(i)).convertLinearToSRGB();else tint.copy(child.material.color);mesh.colors.push(Math.round(tint.r*255),Math.round(tint.g*255),Math.round(tint.b*255),255);}
   const indices=child.geometry.index;for(let i=0;i<(indices?.count??position.count);i++)mesh.indices.push(offset+(indices?indices.getX(i):i));
  });
  window.GarageScene.setReviewVehicle('feiyan',mesh);
 };
 const container=root.querySelector('.wk-original-garage');
 container.addEventListener('click',event=>{
  const button=event.target.closest('[data-front-menu=equipment]');if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();openEquipment();
 },true);
 return original;
}
