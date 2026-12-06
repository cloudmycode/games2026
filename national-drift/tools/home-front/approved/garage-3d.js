/* Review-only renderer. Uses exported game meshes; it is not loaded by the game. */
(()=>{
const canvas=document.getElementById('scene3d'),gl=canvas.getContext('webgl',{antialias:true,alpha:true});
if(!gl){document.body.classList.add('no-webgl');return;}
const vs=gl.createShader(gl.VERTEX_SHADER);gl.shaderSource(vs,'attribute vec3 p;attribute vec4 c;attribute vec2 uv;uniform mat4 matrix;uniform vec3 tint;uniform float opacity;varying vec4 color;varying vec2 texcoord;void main(){gl_Position=matrix*vec4(p,1.);color=vec4(c.rgb*tint,c.a*opacity);texcoord=uv;}');gl.compileShader(vs);
const fs=gl.createShader(gl.FRAGMENT_SHADER);gl.shaderSource(fs,'precision mediump float;varying vec4 color;varying vec2 texcoord;uniform sampler2D atlas;uniform float textured;void main(){gl_FragColor=color*mix(vec4(1.),texture2D(atlas,texcoord),textured);}');gl.compileShader(fs);
const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.useProgram(program);
const pos=gl.getAttribLocation(program,'p'),col=gl.getAttribLocation(program,'c'),matrix=gl.getUniformLocation(program,'matrix'),tint=gl.getUniformLocation(program,'tint'),opacity=gl.getUniformLocation(program,'opacity');gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(col);gl.enable(gl.DEPTH_TEST);
const uvAttribute=gl.getAttribLocation(program,'uv'),atlasUniform=gl.getUniformLocation(program,'atlas'),texturedUniform=gl.getUniformLocation(program,'textured'),atlasTextures=new Map();gl.uniform1i(atlasUniform,0);
const whiteTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,whiteTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
function atlasTexture(source){if(atlasTextures.has(source))return atlasTextures.get(source);const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);const image=new Image();image.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);thumbnailCache.clear();};image.src=source;atlasTextures.set(source,texture);return texture;}
const identity=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const mul=(a,b)=>{const o=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;};
const transform=(x,y,z,yaw=0,s=1,tilt=0)=>{const a=Math.cos(yaw),b=Math.sin(yaw),u=Math.cos(tilt),v=Math.sin(tilt);return [a*s,0,-b*s,0,b*v*s,u*s,a*v*s,0,b*u*s,-v*s,a*u*s,0,x,y,z,1];};
const scaleAxes=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1];
const look=(eye,target)=>{const unit=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);const z=unit(eye.map((v,i)=>v-target[i])),x=unit(cross([0,1,0],z)),y=cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];};
const ortho=(w,h)=>[1/w,0,0,0,0,1/h,0,0,0,0,-2/100,0,0,0,-1,1];
const rgb=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255,1];
class Geometry{
 constructor(){this.positions=[];this.colors=[];this.indices=[];}
 face(points,color){const n=this.positions.length/3,c=rgb(color);for(const p of points){this.positions.push(...p);this.colors.push(...c);}for(let i=1;i<points.length-1;i++)this.indices.push(n,n+i,n+i+1);}
 box(x,y,z,w,h,d,color,yaw=0){const a=Math.cos(yaw),b=Math.sin(yaw),p=(i,j,k)=>[x+i*w/2*a+k*d/2*b,y+j*h/2,z-i*w/2*b+k*d/2*a];for(const [indices,shade]of [[[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],.84],[[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]],.78],[[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],.72],[[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],.9],[[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],1],[[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],.65]]){const c=rgb(color).slice(0,3).map(v=>Math.round(v*shade*255).toString(16).padStart(2,'0')).join('');this.face(indices.map(q=>p(...q)),'#'+c);}}
 ring(x,z,inner,outer,y,color,n=96){for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;this.face([[x+Math.cos(a)*inner,y,z+Math.sin(a)*inner],[x+Math.cos(a)*outer,y,z+Math.sin(a)*outer],[x+Math.cos(b)*outer,y,z+Math.sin(b)*outer],[x+Math.cos(b)*inner,y,z+Math.sin(b)*inner]],color);}}
 disk(x,z,r,y,color){this.ring(x,z,0,r,y,color,96);}
}
function buffer(data){const a={};for(const [k,v]of [['p',data.positions],['c',data.colors],['i',data.indices]]){a[k]=gl.createBuffer();const isIndex=k==='i';gl.bindBuffer(isIndex?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER,a[k]);gl.bufferData(isIndex?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER,isIndex?new Uint16Array(v):new Float32Array(v.map(x=>k==='c'&&data.byteColors?x/255:x)),gl.STATIC_DRAW);}if(data.uvs){a.u=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,a.u);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data.uvs),gl.STATIC_DRAW);a.texture=atlasTexture(data.texture);}a.count=data.indices.length;return a;}
const meshes={},homeScales={},homeGrounding={};
for(const [id,data]of Object.entries(window.REVIEW_MODELS)){
 meshes[id]=buffer({...data,byteColors:true});
 let min=Infinity,max=-Infinity,minY=Infinity,maxY=-Infinity,radius=0;
 for(let i=0;i<data.positions.length;i+=3){const x=data.positions[i],y=data.positions[i+1],z=data.positions[i+2];min=Math.min(min,z);max=Math.max(max,z);minY=Math.min(minY,y);maxY=Math.max(maxY,y);radius=Math.max(radius,Math.hypot(x,z));}
 homeScales[id]=Math.min(5.6*4.34/(max-min),10.2/(maxY-minY));
 const contacts=[];
 for(const sx of [-1,1])for(const sz of [-1,1]){
  let count=0,sumX=0,sumZ=0,footY=Infinity;
  for(let i=0;i<data.positions.length;i+=3){const x=data.positions[i],y=data.positions[i+1],z=data.positions[i+2];if(y<minY+.025&&x*sx>.4&&z*sz>.4){count++;sumX+=x;sumZ+=z;footY=Math.min(footY,y);}}
  if(count)contacts.push([sumX/count,footY,sumZ/count]);
 }
 homeGrounding[id]={minY,maxY,contacts,radius};
}
const room=new Geometry();room.disk(0,0,27,-.16,'#0a1d34');room.ring(0,0,23.8,24.1,-.1,'#183c5b');room.ring(0,0,16,16.055,-.09,'#1c4565');room.ring(0,0,10,10.04,-.09,'#163e5c');
for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;if(Math.cos((a+b)/2)*23+Math.sin((a+b)/2)*28>3)continue;const p=(t,y,r=24)=>[Math.cos(t)*r,y,Math.sin(t)*r];room.face([p(a,0),p(b,0),p(b,8.5),p(a,8.5)],i%3?'#102c46':'#153c57');room.face([p(a,7.6,23.95),p(b,7.6,23.95),p(b,7.83,23.95),p(a,7.83,23.95)],'#c2f3ff');const c=(a+b)/2;if(i%3===0){room.box(Math.cos(c)*23.3,4,Math.sin(c)*23.3,.28,7.6,.3,'#62ceff');room.box(Math.cos(c)*23.1,4,Math.sin(c)*23.1,.12,6.3,.18,'#e1faff');}}
for(let i=0;i<7;i++){const a=2.9+i*.34,x=Math.cos(a)*16,z=Math.sin(a)*16,dir=Math.PI/2-a;for(const side of [-1,1])room.box(x+Math.cos(a+Math.PI/2)*side*2.1,.01,z+Math.sin(a+Math.PI/2)*side*2.1,.08,.025,5.8,'#6b9bbb',dir);room.box(x-Math.cos(a)*2.8,.01,z-Math.sin(a)*2.8,4.3,.025,.08,'#80bfda',dir);}
const platform=new Geometry();platform.disk(-6,2,5.6,.16,'#112e48');platform.ring(-6,2,5.43,5.60,.20,'#30a4e7');platform.disk(-6,2,5.31,.24,'#1e4058');platform.ring(-6,2,4.96,5.02,.25,'#c8f4ff');platform.ring(-6,2,5.85,5.98,-.08,'#1c6088');for(let i=0;i<32;i++){const a=i*Math.PI/16;platform.box(-6+Math.cos(a)*5.15,.26,2+Math.sin(a)*5.15,.08,.02,.23,'#6fcee9',a);}
// The home platform and all four wheel contacts share one horizontal plane/camera.
// No platform is painted into the backdrop, so rotation cannot lift a rear wheel.
const HOME_TOP=.30,HOME_RADIUS=16.25,homePlatform=new Geometry();
for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24,p=(t,y,r)=>[Math.cos(t)*r,y,Math.sin(t)*r];homePlatform.face([p(a,-.44,HOME_RADIUS),p(b,-.44,HOME_RADIUS),p(b,HOME_TOP,HOME_RADIUS),p(a,HOME_TOP,HOME_RADIUS)],i%4===0?'#385973':'#29465e');}
homePlatform.ring(0,0,15.88,HOME_RADIUS,HOME_TOP,'#a3c6d5',48);homePlatform.ring(0,0,15.62,15.88,HOME_TOP+.005,'#55c6e6',48);homePlatform.ring(0,0,0,15.62,HOME_TOP,'#294556',48);homePlatform.ring(0,0,14.90,14.98,HOME_TOP+.008,'#728f9f',48);
for(let i=0;i<24;i++){const a=i*Math.PI/12;homePlatform.box(Math.cos(a)*15.3,HOME_TOP+.015,Math.sin(a)*15.3,.12,.02,.48,i%3?'#56829b':'#acd8e6',a);}
const homeShadow={positions:[0,0,0],colors:[.015,.045,.065,.7],indices:[]};for(let i=0;i<=24;i++){const a=i*Math.PI/12;homeShadow.positions.push(Math.cos(a),0,Math.sin(a));homeShadow.colors.push(.015,.045,.065,0);if(i>0)homeShadow.indices.push(0,i,i+1);}
const road=new Geometry();road.box(0,-.25,0,40,.45,24,'#324958');for(const side of [-1,1]){road.box(side*6,.01,0,.10,.02,24,'#cce7e9');for(let i=0;i<16;i++)road.box(side*6.4,.12,-11+i*1.5,.7,.22,1.48,i%2?'#e3e3cf':'#8a4b4b');}for(let i=0;i<9;i++)road.box(0,.015,-10+i*2.6,.09,.02,1.1,'#a3b9bd');
const cube=new Geometry();cube.box(0,0,0,1,1,1,'#ffffff');meshes.room=buffer(room);meshes.platform=buffer(platform);meshes.road=buffer(road);meshes.cube=buffer(cube);
meshes.homePlatform=buffer(homePlatform);meshes.homeShadow=buffer(homeShadow);
const showroomModes=new Set(['home','garage','options']),reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');let viewportWidth=canvas.clientWidth,viewportHeight=canvas.clientHeight;new ResizeObserver(([entry])=>{viewportWidth=entry.contentRect.width;viewportHeight=entry.contentRect.height;}).observe(canvas);
let mode='home',vehicle='feiyan',yaw=-2.15,homeYaw=3.10,conceptView='front',drag=false,lastX=0,explodeAt=-20,explosionKind='player',prev=0,layout=0,layoutFrom=0,layoutTarget=0,layoutAt=0,locked=false,canvasResizes=0;
canvas.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(drag){if(showroomModes.has(mode)||mode==='concept')homeYaw+=(e.clientX-lastX)*.008;else yaw+=(e.clientX-lastX)*.012;lastX=e.clientX;}});canvas.addEventListener('pointerup',()=>drag=false);canvas.addEventListener('pointercancel',()=>drag=false);
window.GarageScene={setMode(v){if(mode!==v){if((showroomModes.has(v)&&!showroomModes.has(mode))||v==='concept')homeYaw=3.10;if(v==='concept')conceptView='front';layoutFrom=layout;layoutTarget=v==='garage'?1:0;layoutAt=performance.now()/1000;mode=v;}},setCar(v){vehicle=v;},setLocked(v){locked=v;},thumbnail,layoutState(){return {mode,layout,vehicle,yaw:homeYaw,locked,canvasResizes};},setConceptView(v){conceptView=v;homeYaw=v==='rear'?.08:3.10;},getHomeGrounding(){const g=homeGrounding[vehicle],s=homeScales[vehicle];return {vehicle,yaw:homeYaw,platformTop:HOME_TOP,platformRadius:15.62,bodyRadius:g.radius*s,scale:s,carY:HOME_TOP-g.minY*s,contacts:g.contacts.map(([x,y,z])=>({x:x*s,z:z*s,worldY:HOME_TOP+(y-g.minY)*s}))};},explode(kind='player'){mode='explosion';explosionKind=kind;explodeAt=performance.now()/1000;}};
function draw(id,model=identity(),color=[1,1,1],fade=1){const m=meshes[id];if(!m)return;gl.bindBuffer(gl.ARRAY_BUFFER,m.p);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,m.c);gl.vertexAttribPointer(col,4,gl.FLOAT,false,0,0);if(m.u){gl.enableVertexAttribArray(uvAttribute);gl.bindBuffer(gl.ARRAY_BUFFER,m.u);gl.vertexAttribPointer(uvAttribute,2,gl.FLOAT,false,0,0);}else{gl.disableVertexAttribArray(uvAttribute);gl.vertexAttrib2f(uvAttribute,0,0);}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,m.texture||whiteTexture);gl.uniform1f(texturedUniform,m.texture?1:0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);gl.uniformMatrix4fv(matrix,false,new Float32Array(mul(vp,model)));gl.uniform3fv(tint,color);gl.uniform1f(opacity,fade);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);}
let vp;window.GarageScene.projectionState=()=>({matrix:vp?Array.from(vp):[],world:window.SceneWorld.state()});const rand=n=>((Math.sin(n*127.1+311.7)*43758.5453)%1+1)%1;
const thumbnailCache=new Map();
function thumbnail(id,silhouette=false){
 const cacheKey=id+(silhouette?':silhouette':':color');
 if(thumbnailCache.has(cacheKey))return thumbnailCache.get(cacheKey);
 const width=288,height=154,previousViewport=gl.getParameter(gl.VIEWPORT),previousFramebuffer=gl.getParameter(gl.FRAMEBUFFER_BINDING),previousVP=vp;
 const target=gl.createFramebuffer(),texture=gl.createTexture(),depth=gl.createRenderbuffer();
 gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Thumbnail framebuffer unavailable');
 const grounding=homeGrounding[id],fit=Math.min(1,2/(grounding.maxY-grounding.minY));
 gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);vp=mul(ortho(3.15,1.685),look([5,2.8,7],[0,(grounding.maxY+grounding.minY)*fit/2,0]));draw(id,transform(0,0,0,3.10,fit),silhouette?[0,0,0]:[1,1,1]);
 const pixels=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);gl.bindFramebuffer(gl.FRAMEBUFFER,previousFramebuffer);gl.viewport(...previousViewport);vp=previousVP;gl.deleteFramebuffer(target);gl.deleteTexture(texture);gl.deleteRenderbuffer(depth);
 const imageCanvas=document.createElement('canvas');imageCanvas.width=width;imageCanvas.height=height;const context=imageCanvas.getContext('2d'),data=context.createImageData(width,height);for(let y=0;y<height;y++)data.data.set(pixels.subarray((height-y-1)*width*4,(height-y)*width*4),y*width*4);context.putImageData(data,0,0);const url=imageCanvas.toDataURL();thumbnailCache.set(cacheKey,url);return url;
}
function frame(ms){requestAnimationFrame(frame);if(document.hidden)return;const now=ms/1000,dt=Math.min(.05,now-prev||.016);prev=now;const progress=(window.ReviewMotion?window.ReviewMotion.reduced():reduceMotion.matches)?1:Math.max(0,Math.min(1,(now-layoutAt)/.72));layout=layoutFrom+(layoutTarget-layoutFrom)*(progress*progress*(3-2*progress));window.SceneWorld.setFrame(mode,layout);if(!drag){yaw+=dt*.19;if(showroomModes.has(mode)||mode==='concept')homeYaw+=dt*.075;}const dpr=Math.min(showroomModes.has(mode)?1.25:1.5,devicePixelRatio||1),w=Math.round(viewportWidth*dpr),h=Math.round(viewportHeight*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;canvasResizes++;}gl.viewport(0,0,w,h);if(showroomModes.has(mode)||mode==='concept')gl.clearColor(0,0,0,0);else gl.clearColor(.025,.065,.12,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const aspect=w/h;
 if(mode==='concept'&&conceptView==='race'){
  gl.clearColor(.025,.065,.12,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);vp=mul(ortho(12.5*aspect,12.5),look([14,29,16],[0,0,0]));draw('road');
  draw('hatch',transform(-2.4,.04,0,-.35,1.6));draw('jifeng',transform(2.7,.04,-2.5,-.35,1.6));draw('feiyan',transform(-1.6,.04,-6.7,-.35,1.6));draw('gale',transform(2.7,.04,5.0,-.35,1.6));
 }else if(showroomModes.has(mode)||mode==='concept'){
  const worldGeometry=window.SceneWorld.geometry(),viewAspect=worldGeometry.aspect,fit=Math.min(viewAspect/(16/9),1),shift=identity();shift[12]=-.26*fit;shift[13]=-.55*fit;
  // Projection is fixed while opening panels. The parent layer transforms the
  // backdrop and every foreground pixel together; there is no platform-only pan.
  vp=mul(shift,mul(ortho(12.6*viewAspect/fit,12.6/fit),look([18,8.8,23],[0,0,0])));
  if(showroomModes.has(mode)){const clip=identity(),g=worldGeometry;clip[0]=1/g.factorX;clip[5]=1/g.factorY;clip[12]=(1+2*g.left)/g.factorX-1;clip[13]=1-(1+2*g.top)/g.factorY;vp=mul(clip,vp);}
  draw('homePlatform');
  const s=homeScales[vehicle],g=homeGrounding[vehicle],shadowFrame=transform(0,HOME_TOP+.025,0,homeYaw,s);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  draw('homeShadow',mul(shadowFrame,scaleAxes(1.25,1,2.05)),[1,1,1],.65);for(const [x,,z]of g.contacts)draw('homeShadow',mul(shadowFrame,mul(transform(x,0,z),scaleAxes(.37,1,.43))),[1,1,1],1);
  gl.depthMask(true);gl.disable(gl.BLEND);
  // Keep the real model, wheel contacts and rotation; conceal all original colors.
  draw(vehicle,transform(0,HOME_TOP-g.minY*s,0,homeYaw,s),locked&&mode==='garage'?[0,0,0]:[1,1,1]);
 }else if(mode==='explosion'){
  const t=now-explodeAt,near=explosionKind!=='far',shake=t>=0&&t<.45&&near?Math.sin(t*70)*.10*(1-t/.45):0;vp=mul(ortho(13*aspect,13),look([15+shake,23,18],[0,0,0]));draw('road');const ox=explosionKind==='player'?0:explosionKind==='near'?4:10,oz=explosionKind==='player'?0:explosionKind==='near'?-2:-6;
  draw(vehicle,transform(0,.12,0,.3,1.3),t>=0&&explosionKind==='player'?[.16,.19,.21]:[1,1,1]);if(explosionKind!=='player')draw('jifeng',transform(ox,.12,oz,.3,1.3),t>=0?[.16,.19,.21]:[1,1,1]);
  if(t>=0&&t<2.9){if(t<.14)for(let i=0;i<3;i++)draw('cube',transform(ox,.7+i*.16,oz,0,(2.4-i*.68)*(1-t/.14)),i===2?[1,.93,.55]:[1,.35,.035]);for(let i=0;i<52;i++){const a=i*2.39996+rand(i+37)*.6,v=.9+rand(i+1)*6,vy=3.8+rand(i+91)*4,land=(vy+Math.sqrt(vy*vy+2*10*.3))/10,tau=t-land;let y=.3+vy*t-5*t*t;if(tau>0)y=Math.max(.12,.12+vy*.18*tau-5*tau*tau);const spread=v*(1-Math.exp(-t*1.8))/1.8,size=(.14+rand(i+227)*.2)*.75*Math.max(.2,1-Math.max(0,t-1.55)/1.3),colors=[[1,.34,.025],[1,.14,.015],[1,.64,.075],[.9,.08,.008]],c=colors[i%4].map(x=>x*Math.max(.14,1-Math.max(0,t-1.55)/1.4));const px=ox+Math.cos(a)*spread,pz=oz+Math.sin(a)*spread,spin=t*(i%2?2:-2);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);draw('cube',transform(px,y,pz,spin,size*2),c,.11);gl.depthMask(true);gl.disable(gl.BLEND);draw('cube',transform(px,y,pz,spin,size),c);}}
 }else{
  vp=mul(ortho(15.7*aspect,15.7),look(mode==='home'?[23,10,28]:[23,17,28],[-1,2,0]));draw('room');if(mode==='garage'||mode==='home'){draw('platform',mul(transform(-6,0,2,0,1.65),transform(6,0,-2)));draw(vehicle,transform(-6,.30,2,yaw,4.5));}
  if(mode==='win'||mode==='lose'){const trophy=mode==='win'?'gold':'silver';if(mode==='win'){gl.clear(gl.DEPTH_BUFFER_BIT);draw(trophy,transform(-19,1,9,now*.42,3.7,-.15));}}
 }
}
requestAnimationFrame(frame);
})();
