/* Review asset generator. Body, glazing, lamps and wheels are separate parts.
   Its positions/colors/indices contract can be adapted to Cocos createMesh. */
const fs=require('node:fs'),path=require('node:path');
const output=path.resolve(__dirname,'../../output/review/track-scenes-v1');
const spec={id:'hatch',name:'紧凑掀背 GT',length:4.12,width:1.78,height:1.49,wheelbase:2.48,track:1.50,wheelRadius:.345,wheelWidth:.22,paint:'#dd4834',rim:'#d2dce2',glass:'#253e50'};
const mesh={positions:[],colors:[],indices:[]},parts={};let group='body';
const color=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
function face(p,c,shadeOverride){
 const a=p[0],u=p[1].map((v,i)=>v-a[i]),v=p[2].map((v,i)=>v-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;
 const shade=shadeOverride??(.65+.29*Math.abs(n[1]/l)+.06*Math.abs(n[2]/l)),rgb=color(c).map(x=>Math.round(x*shade));
 const start=mesh.positions.length/3;for(const q of p){mesh.positions.push(...q);mesh.colors.push(...rgb,255);}
 for(let i=1;i<p.length-1;i++)mesh.indices.push(start,start+i,start+i+1);
 parts[group]=(parts[group]||0)+p.length-2;
}
function box(at,size,c){const [x,y,z]=at,[w,h,d]=size,p=(a,b,k)=>[x+a*w/2,y+b*h/2,z+k*d/2];for(const f of [[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]])face(f.map(q=>p(...q)),c);}
function loft(rings,c){face([...rings[0]].reverse(),c);for(let k=1;k<rings.length;k++)for(let i=0;i<rings[k].length;i++){const j=(i+1)%rings[k].length;face([rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i]],c);}face(rings.at(-1),c);}
function rod(a,b,r,c,n=8){const v=b.map((q,i)=>q-a[i]),len=Math.hypot(...v),u=v.map(q=>q/len),cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]],t=cross(u,Math.abs(u[1])<.8?[0,1,0]:[1,0,0]),tl=Math.hypot(...t),s=t.map(q=>q/tl),w=cross(u,s);const ring=p=>Array.from({length:n},(_,i)=>p.map((x,j)=>x+r*(s[j]*Math.cos(i*2*Math.PI/n)+w[j]*Math.sin(i*2*Math.PI/n))));loft([ring(a),ring(b)],c);}
function xRing(x,y,z,inner,outer,c,n=32){for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n,p=(r,t)=>[x,y+Math.sin(t)*r,z+Math.cos(t)*r];face([p(inner,a),p(outer,a),p(outer,b),p(inner,b)],c);}}
function xLathe(x,y,z,profile,c,n=32){const rings=profile.map(([dx,r])=>Array.from({length:n},(_,i)=>[x+dx,y+Math.sin(i*2*Math.PI/n)*r,z+Math.cos(i*2*Math.PI/n)*r]));loft(rings,c);}
const profiles=[[-2.06,.70,.78],[-1.96,.80,.85],[-1.72,.86,.93],[-1.48,.88,.97],[-.80,.89,1.00],[-.35,.89,1.00],[.55,.89,.99],[1.24,.88,.97],[1.72,.85,.91],[1.98,.78,.86],[2.06,.70,.80]];
function section(z){let k=1;while(k<profiles.length-1&&profiles[k][0]<z)k++;const a=profiles[k-1],b=profiles[k],t=(z-a[0])/(b[0]-a[0]);return {w:a[1]+(b[1]-a[1])*t,h:a[2]+(b[2]-a[2])*t};}
const zSamples=new Set(profiles.map(p=>p[0]));for(const axle of [-1.24,1.24])for(let i=0;i<=20;i++)zSamples.add(axle+.397*Math.cos(Math.PI*i/20));
const zs=[...zSamples].sort((a,b)=>a-b),upper=zs.map(z=>{const {w,h}=section(z),low=Math.min(.82,h-.05);return [[-w*.97,low,z],[w*.97,low,z],[w,.88*h,z],[w*.97,h-.055,z],[w*.82,h,z],[-w*.82,h,z],[-w*.97,h-.055,z],[-w,.88*h,z]];});
loft(upper,spec.paint);
function archY(z){let y=.245;for(const axle of [-1.24,1.24]){const d=z-axle;if(Math.abs(d)<.397)y=Math.max(y,.365+Math.sqrt(.397*.397-d*d));}return y;}
for(const side of [-1,1]){
 for(let i=1;i<zs.length;i++){const a=zs[i-1],b=zs[i],sa=section(a),sb=section(b),ya=archY(a),yb=archY(b);face([[side*sa.w*.97,ya,a],[side*sb.w*.97,yb,b],[side*sb.w*.97,Math.min(.82,sb.h-.05),b],[side*sa.w*.97,Math.min(.82,sa.h-.05),a]],spec.paint);}
 for(const axle of [-1.24,1.24])for(let i=0;i<24;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24,p=(t,r)=>{const z=axle+Math.cos(t)*r;return [side*(section(z).w*.976+.002),.365+Math.sin(t)*r,z];};face([p(a,.397),p(b,.397),p(b,.418),p(a,.418)],'#aa3329');}
 box([side*.835,.305,0],[.075,.105,1.55],'#3b3437');
}
box([0,.265,0],[1.28,.18,3.45],'#182a31');
group='bumper-shell';
for(const rows of [[[-2.06,.76,.255,.78],[-1.96,.815,.26,.81],[-1.74,.86,.26,.82]],[[1.73,.85,.255,.83],[1.98,.79,.26,.82],[2.06,.75,.28,.78]]]){
 loft(rows.map(([z,w,b,t])=>[[-w*.86,b,z],[w*.86,b,z],[w,b+.09,z],[w,t-.11,z],[w*.91,t,z],[-w*.91,t,z],[-w,t-.11,z],[-w,b+.09,z]]),spec.paint);
}
group='body';
const cabin=[[-.70,.705,.99],[-.50,.735,1.16],[-.15,.72,1.455],[.12,.72,1.49],[.90,.715,1.475],[1.22,.74,1.40],[1.65,.76,1.035]].map(([z,w,h])=>[[-w,.965,z],[w,.965,z],[w*.97,h-.105,z],[w*.84,h,z],[-w*.84,h,z],[-w*.97,h-.105,z]]);
face([...cabin[0]].reverse(),spec.paint);
for(let k=1;k<cabin.length;k++)for(let i=0;i<6;i++){
 const j=(i+1)%6,windshield=i===3&&(k<=2||k===cabin.length-1),sideGlass=i===1||i===5;
 face([cabin[k-1][i],cabin[k-1][j],cabin[k][j],cabin[k][i]],windshield||sideGlass?spec.glass:spec.paint);
}
face(cabin.at(-1),spec.paint);
group='glazing';
face([[-.696,1.014,-.665],[.696,1.014,-.665],[.598,1.425,-.157],[-.598,1.425,-.157]],spec.glass);
face([[-.62,1.31,-.298],[.62,1.31,-.298],[.595,1.405,-.182],[-.595,1.405,-.182]],'#496273');
face([[-.622,1.397,1.235],[.622,1.397,1.235],[.724,1.077,1.593],[-.724,1.077,1.593]],'#263d4a');
face([[-.65,1.323,1.32],[.65,1.323,1.32],[.68,1.235,1.42],[-.68,1.235,1.42]],'#405a68');
for(const s of [-1,1]){
 face([[s*.744,1.014,-.518],[s*.744,1.014,.395],[s*.637,1.397,.365],[s*.616,1.397,-.105]],spec.glass);
 face([[s*.744,1.014,.477],[s*.754,1.014,1.41],[s*.646,1.36,1.15],[s*.638,1.397,.485]],'#294553');
 face([[s*.638,1.355,-.08],[s*.657,1.30,-.155],[s*.743,1.03,.345],[s*.715,1.125,.345]],'#496674');
 face([[s*.746,1.005,.398],[s*.746,1.005,.48],[s*.638,1.413,.48],[s*.638,1.413,.398]],'#102630');
 face([[s*.727,.983,.398],[s*.727,.983,.48],[s*.700,1.372,.48],[s*.700,1.372,.398]],'#152b35');
 rod([s*.746,1.002,-.52],[s*.755,1.002,1.40],.011,'#647b86');
}
group='body-details';
for(const s of [-1,1]){
 for(const z of [-.62,.45,1.39]){const y0=z>1?.78:.36,w=section(z).w;rod([s*(w*.978+.004),y0,z],[s*(w*.978+.004),.94,z],.0045,'#6d2c27',5);}
 for(const z of [.23,1.05]){const x=s*(section(z).w*.98+.012);box([x,.893,z],[.019,.031,.145],'#bfced4');box([x+s*.004,.89,z],[.023,.014,.103],'#6a7c85');}
 rod([s*.82,1.035,-.48],[s*.965,1.04,-.50],.024,'#1e3038');
 loft([[[s*.935,1.006,-.61],[s*1.015,1.022,-.61],[s*1.025,1.09,-.59],[s*.94,1.10,-.58]],[[s*.94,1.006,-.39],[s*1.012,1.025,-.39],[s*1.025,1.085,-.41],[s*.94,1.10,-.42]]],spec.paint);
 box([s*1.029,1.065,-.48],[.009,.044,.128],'#8dabb9');
 rod([s*.39,.991,-.79],[s*.48,.929,-1.68],.005,'#f16a50');
}
box([0,1.453,1.23],[1.25,.055,.17],spec.paint);
rod([0,1.50,.86],[0,1.56,.97],.015,'#192c35');
rod([-.17,1.11,1.57],[.17,1.14,1.53],.009,'#152933');
group='front-fascia';
const frontStart=mesh.positions.length;
face([[-.41,.793,-2.035],[.41,.793,-2.035],[.35,.51,-2.067],[-.35,.51,-2.067]],'#142b36');
for(const y of [.55,.595,.64,.685,.73,.775])rod([-.37,y,-2.072],[.37,y,-2.072],.006,'#67838d',5);
for(const x of [-.35,.35])rod([x,.53,-2.076],[x*1.10,.774,-2.046],.012,'#b3c7cf');
box([0,.426,-2.071],[1.17,.091,.032],'#152c35');
box([0,.52,-2.084],[.37,.091,.021],'#cbd4d1');
box([0,.52,-2.098],[.29,.012,.005],'#526e78');
for(const s of [-1,1]){
 face([[s*.43,.82,-2.019],[s*.76,.818,-1.981],[s*.79,.684,-1.987],[s*.46,.698,-2.04]],'#152a34');
 face([[s*.47,.791,-2.033],[s*.735,.79,-2.006],[s*.747,.714,-2.01],[s*.49,.726,-2.046]],'#a9c4cf');
 rod([s*.48,.79,-2.049],[s*.744,.78,-2.018],.013,'#e7f4ee');
 rod([s*.744,.78,-2.018],[s*.733,.731,-2.026],.011,'#e7f4ee');
 face([[s*.52,.52,-2.046],[s*.75,.54,-2.011],[s*.70,.37,-2.021],[s*.56,.37,-2.05]],'#1b3039');
 box([s*.63,.421,-2.063],[.105,.022,.014],'#dce6dd');
}
box([0,.832,-2.028],[.066,.045,.012],'#c2d1d7');
for(let i=frontStart+2;i<mesh.positions.length;i+=3)mesh.positions[i]=-2.075+(mesh.positions[i]+2)*.30;
group='rear-fascia';
const rearStart=mesh.positions.length;
for(const s of [-1,1]){
 face([[s*.43,.884,2.011],[s*.76,.861,1.986],[s*.76,.745,2.003],[s*.43,.76,2.034]],'#7d201e');
 rod([s*.46,.84,2.038],[s*.735,.826,2.017],.018,'#f35940');
 rod([s*.46,.775,2.047],[s*.70,.766,2.026],.011,'#e13c31');
 box([s*.58,.375,2.039],[.14,.029,.016],'#e05d41');
 rod([s*.49,.284,2.00],[s*.49,.284,2.105],.057,'#9daeb4',12);rod([s*.49,.284,2.106],[s*.49,.284,2.115],.039,'#12252d',12);
}
box([0,.35,2.033],[1.25,.18,.095],'#23313a');box([0,.67,2.065],[.38,.105,.021],'#c6d1d2');box([0,.67,2.079],[.29,.012,.004],'#526b75');
rod([-.54,.996,1.76],[.54,.996,1.76],.004,'#712c28');
box([0,.9,2.018],[.08,.031,.015],'#bdccd3');
for(let i=rearStart+2;i<mesh.positions.length;i+=3)mesh.positions[i]=2.065+(mesh.positions[i]-2)*.40;
group='wheels';
for(const s of [-1,1])for(const z of [-1.24,1.24]){
 const x=s*.75,y=.365,r=spec.wheelRadius;
 xLathe(x,y,z,[[-.11,.285],[-.093,.33],[-.063,r],[.063,r],[.093,.33],[.11,.285]],'#202a30',36);
 const outer=x+s*.112;xRing(outer,y,z,.236,.286,'#29333b',36);xRing(outer+s*.003,y,z,.218,.248,'#a8bcc9',36);xRing(outer-s*.017,y,z,0,.213,'#485961',32);
 xRing(outer-s*.012,y,z,.09,.196,'#87959b',32);
 for(let i=0;i<18;i++){const a=i*Math.PI/9;rod([outer-s*.01,y+Math.sin(a)*.153,z+Math.cos(a)*.153],[outer-s*.01,y+Math.sin(a)*.17,z+Math.cos(a)*.17],.004,'#3c515b',5);}
 box([outer-s*.005,y+.025,z+.142],[.034,.105,.048],'#b64632');
 for(let i=0;i<5;i++)for(const split of [-1,1]){
  const a=i*2*Math.PI/5+split*.082,b=a+.13,p=(rad,t)=>[outer+s*.014,y+Math.sin(t)*rad,z+Math.cos(t)*rad];
  face([p(.053,a-.105),p(.218,b-.052),p(.226,b+.045),p(.078,a+.095)],spec.rim);
 }
 xRing(outer+s*.018,y,z,0,.065,'#9fb3c2',24);for(let i=0;i<5;i++){const a=i*2*Math.PI/5; xRing(outer+s*.021,y+Math.sin(a)*.046,z+Math.cos(a)*.046,0,.009,'#263d4a',8);}
 for(let i=0;i<24;i++){const a=i*Math.PI/12;rod([x-s*.055,y+Math.sin(a)*.346,z+Math.cos(a)*.346],[x+s*.055,y+Math.sin(a+.035)*.346,z+Math.cos(a+.035)*.346],.003,'#35434a',5);}
}
if(mesh.positions.length/3>=65536)throw Error('Review mesh exceeds WebGL 16-bit vertex limit');
if(!mesh.positions.every(Number.isFinite))throw Error('Invalid mesh coordinate');
const metadata={...spec,dimensions:'4.12m × 1.78m × 1.49m',status:'original compact hatchback study; review only',referenceDirection:'Compact hatchback proportions inspired by Polo / A3; no manufacturer badge',parts,vertices:mesh.positions.length/3,triangles:mesh.indices.length/3,extension:'Edit spec/profiles and independent body, glazing, lamps and wheel modules, or export an external mesh to the same positions/colors/indices contract'};
fs.writeFileSync(path.join(output,'hatch-concept.js'),'window.REVIEW_MODELS.hatch='+JSON.stringify(mesh)+';window.HATCH_CONCEPT='+JSON.stringify(metadata)+';');
fs.writeFileSync(path.join(output,'hatch-concept.json'),JSON.stringify({metadata,mesh}));
fs.writeFileSync(path.join(output,'hatch-concept-spec.json'),JSON.stringify(metadata,null,2));
console.log('Built compact hatch study:',metadata.vertices,'vertices;',metadata.triangles,'triangles');
