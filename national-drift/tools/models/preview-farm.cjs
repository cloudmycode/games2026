const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'../../output/asset-audit/farm');
fs.copyFileSync(path.resolve(__dirname,'../home-front/workshop/three.min.js'),path.join(base,'three.js'));
const models=fs.readFileSync(path.join(base,'selected-models.json'),'utf8');
fs.writeFileSync(path.join(base,'gallery.html'),`<!doctype html><html><meta charset="utf-8"><style>body{margin:0;background:#c9dbc2;color:#263f2c;font:16px sans-serif}main{display:grid;grid-template-columns:repeat(4,1fr)}section{height:265px;text-align:center}canvas{display:block;width:100%;height:235px}b{font-weight:500}</style><main></main><script src="three.js"></script><script>
const models=${models};
for(const [name,model] of Object.entries(models)){
 const sec=document.createElement('section');document.querySelector('main').append(sec);sec.innerHTML='<canvas></canvas><b>'+name+'</b>';
 const scene=new THREE.Scene(),g=new THREE.Group();scene.add(g);
 for(const p of model.parts){const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(p.positions,3));geom.setIndex(p.indices);geom.computeVertexNormals();g.add(new THREE.Mesh(geom,new THREE.MeshLambertMaterial({color:p.color,side:THREE.DoubleSide})));}
 const max=Math.max(...model.size),s=3/max;g.scale.setScalar(s);g.position.y=-model.size[1]*s/2;
 scene.add(new THREE.HemisphereLight(0xffffff,0xb1aa8b,1.6));const light=new THREE.DirectionalLight(0xffffff,.9);light.position.set(-3,6,5);scene.add(light);
 const camera=new THREE.OrthographicCamera(-2.2,2.2,1.7,-1.7,.1,30);camera.position.set(3,2.8,5);camera.lookAt(0,0,0);
 const renderer=new THREE.WebGLRenderer({canvas:sec.firstChild,antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.outputEncoding=THREE.sRGBEncoding;renderer.setSize(320,235);renderer.render(scene,camera);const image=new Image();image.src=renderer.domElement.toDataURL();image.style='width:320px;height:235px;display:block';sec.firstChild.replaceWith(image);renderer.dispose();renderer.forceContextLoss();
}
</script></html>`);
