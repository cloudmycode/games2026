function buildModel(data,metal=false,variant='gold'){
 const T=THREE,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));if(data.uvs)g.setAttribute('uv',new T.Float32BufferAttribute(data.uvs,2));g.setIndex(data.indices);const colors=[];
 for(let i=0;i<data.colors.length;i+=4){let r=data.colors[i]/255,gc=data.colors[i+1]/255,b=data.colors[i+2]/255;if(variant==='silver'){const l=(r*.3+gc*.55+b*.15);r=l*.91;gc=l*.99;b=Math.min(1,l*1.1);}else if(variant==='bronze'){gc*=.72;b*=.7;}const c=new T.Color(r,gc,b).convertSRGBToLinear();colors.push(c.r,c.g,c.b);}g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
 let map;if(data.texture){map=new T.TextureLoader().load(data.texture);map.flipY=false;map.colorSpace=T.SRGBColorSpace;}
 return new T.Mesh(g,metal?new T.MeshStandardMaterial({vertexColors:true,metalness:.58,roughness:.29,map}):new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,map}));
}
function buildTrophy(data,variant){
 const mesh=buildModel(data),palette={gold:'#dca51f',silver:'#c7d3df',bronze:'#be8252'},position=mesh.geometry.getAttribute('position'),normal=mesh.geometry.getAttribute('normal'),original=normal.array.slice(),groups=new Map();
 // Weld lighting normals across the bowl's rings without rounding off the rim or base edges.
 for(let i=0;i<position.count;i++){const key=[position.getX(i),position.getY(i),position.getZ(i)].map(v=>Math.round(v*10000)).join(',');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);}
 for(const indices of groups.values())for(const i of indices){let x=0,y=0,z=0;for(const j of indices)if(original[i*3]*original[j*3]+original[i*3+1]*original[j*3+1]+original[i*3+2]*original[j*3+2]>.55){x+=original[j*3];y+=original[j*3+1];z+=original[j*3+2];}const length=Math.hypot(x,y,z)||1;normal.setXYZ(i,x/length,y/length,z/length);}normal.needsUpdate=true;
 mesh.material.dispose();mesh.material=new THREE.ShaderMaterial({
  toneMapped:false,uniforms:{uColor:{value:new THREE.Color(palette[variant])},uShade:{value:config.trophyShade}},
  vertexShader:`varying vec3 vSurfaceNormal;varying vec3 vViewDirection;void main(){vec4 view=modelViewMatrix*vec4(position,1.0);vSurfaceNormal=normalize(normalMatrix*normal);vViewDirection=-view.xyz;gl_Position=projectionMatrix*view;}`,
  fragmentShader:`uniform vec3 uColor;uniform float uShade;varying vec3 vSurfaceNormal;varying vec3 vViewDirection;void main(){vec3 n=normalize(vSurfaceNormal),view=normalize(vViewDirection),light=normalize(vec3(-1.25,.65,.75));float diffuse=smoothstep(-.35,.85,dot(n,light));float shade=1.0-uShade*.68*(1.0-diffuse);vec3 halfway=normalize(light+view);float sheen=pow(max(dot(n,halfway),0.0),22.0)*uShade*.38;float rim=pow(1.0-max(dot(n,view),0.0),3.0)*uShade*.1;gl_FragColor=vec4(uColor*(shade+sheen+rim),1.0);
  #include <colorspace_fragment>
  }`
 });return mesh;
}
