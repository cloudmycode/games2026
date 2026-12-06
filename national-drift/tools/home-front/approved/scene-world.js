/* One physical layer for backdrop + ground/platform + live car. Overscan is
   painted once on resize so pulling the entire scene back never reveals edges. */
(()=>{
const stage=document.querySelector('#stage'),world=document.querySelector('#scene-world'),canvas=document.querySelector('#scenery-canvas'),context=canvas.getContext('2d');
const L=.16,T=.16,R=.32,B=.34,FX=1+L+R,FY=1+T+B;
const image=new Image();let width=stage.clientWidth,height=stage.clientHeight,layout=0,lastKey='',lastMatrix='',readyResolve;
const ready=new Promise(r=>readyResolve=r);
const modes=new Set(['home','garage','options']);let mode='home';
function paint(){
 if(!image.naturalWidth)return;
 const dpr=Math.min(1.25,devicePixelRatio||1),w=Math.max(1,Math.round(stage.clientWidth*dpr)),h=Math.max(1,Math.round(stage.clientHeight*dpr)),key=w+'x'+h;if(key===lastKey)return;lastKey=key;
 width=stage.clientWidth;height=stage.clientHeight;
 const view=document.createElement('canvas');view.width=w;view.height=h;const c=view.getContext('2d',{willReadFrequently:true}),scale=Math.max(w/image.naturalWidth,h/image.naturalHeight)*1.08,iw=image.naturalWidth*scale,ih=image.naturalHeight*scale;
 c.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);
 canvas.width=Math.ceil(w*FX);canvas.height=Math.ceil(h*FY);const ox=L*w,oy=T*h,right=ox+w,bottom=oy+h;
 context.fillStyle='#3b6384';context.fillRect(0,0,canvas.width,canvas.height);
 // The frame beyond the visible image is ceiling / wall / floor, not another
 // unscaled showroom. Edge colours continue into that off-screen space.
 context.drawImage(view,0,0,w,1,ox,0,w,oy+1);context.drawImage(view,0,0,1,h,0,oy,ox+1,h);context.drawImage(view,w-1,0,1,h,right-1,oy,canvas.width-right+1,h);
 for(const [x,y,sx,sy]of [[0,0,0,0],[right,0,w-1,0],[0,bottom,0,h-1],[right,bottom,w-1,h-1]]){const p=c.getImageData(sx,sy,1,1).data;context.fillStyle='rgb('+p[0]+','+p[1]+','+p[2]+')';context.fillRect(x,y,x===0?ox:canvas.width-right,y===0?oy:canvas.height-bottom);}
 // Continue the matte floor and its existing seam directions below the crop.
 const edge=c.getImageData(0,h-2,w,1).data,lum=x=>edge[x*4]*.2126+edge[x*4+1]*.7152+edge[x*4+2]*.0722,sorted=Array.from({length:w},(_,x)=>lum(x)).sort((a,b)=>a-b),median=sorted[Math.floor(w/2)],gradient=context.createLinearGradient(ox,0,right,0);
 for(let i=0;i<=16;i++){const x=Math.round(i*(w-1)/16),rgb=[0,0,0];let n=0;for(let j=Math.max(0,x-12);j<=Math.min(w-1,x+12);j++)if(lum(j)>median*.88){for(let k=0;k<3;k++)rgb[k]+=edge[j*4+k];n++;}const col=n?rgb.map(q=>Math.round(q/n)):[60,100,134];gradient.addColorStop(i/16,'rgb('+col.join(',')+')');}
 context.fillStyle=gradient;context.fillRect(0,bottom-1,canvas.width,canvas.height-bottom+1);
 const rowData=y=>c.getImageData(0,y,w,1).data;
 function seams(row){const points=[];let start=-1;for(let x=1;x<w-1;x++){const v=row[x*4]*.2126+row[x*4+1]*.7152+row[x*4+2]*.0722;if(v<median*.88){if(start<0)start=x;}else if(start>=0){if(x-start<=18)points.push((x+start)/2);start=-1;}}return points;}
 const below=seams(edge),delta=Math.max(14,Math.round(h*.035)),above=seams(rowData(h-2-delta));context.strokeStyle='rgba(32,66,91,.5)';context.lineWidth=Math.max(1,w/1100);
 for(const x of below){const prior=above.reduce((a,b)=>Math.abs(b-x)<Math.abs(a-x)?b:a,Infinity),slope=Number.isFinite(prior)&&Math.abs(prior-x)<w*.04?(x-prior)/delta:(x-w*.52)/(h*.42);context.beginPath();context.moveTo(ox+x,bottom-1);context.lineTo(ox+x+slope*(canvas.height-bottom),canvas.height);context.stroke();}
 for(const f of [.145,.325]){const y=bottom+h*f;if(y<canvas.height){context.beginPath();context.moveTo(0,y);context.lineTo(canvas.width,y);context.stroke();}}
 context.drawImage(view,ox,oy,w,h);world.classList.add('scenery-ready');
}
function apply(){
 if(!modes.has(mode)){if(lastMatrix!=='none'){world.style.transform='none';lastMatrix='none';}return;}
 const s=12.6/(12.6+4*layout),tx=(.37-.06*layout)-s*.37,ty=(.775-.165*layout)-s*.775;
 const matrix='matrix('+[s,0,0,s,tx*width,ty*height].join(',')+')';if(matrix!==lastMatrix){world.style.transform=matrix;lastMatrix=matrix;}
}
window.SceneWorld={ready,setFrame(v,p){mode=v;layout=p;apply();},geometry(){return {left:L,top:T,factorX:FX,factorY:FY,aspect:width/height};},state(){return {mode,layout,matrix:getComputedStyle(world).transform,backgroundParent:canvas.parentElement.parentElement.id,foregroundParent:document.querySelector('#scene3d').parentElement.id};}};
image.onload=()=>{paint();readyResolve(true);};image.onerror=()=>readyResolve(false);image.src='home-showroom-pixel-v3.webp';new ResizeObserver(()=>{width=stage.clientWidth;height=stage.clientHeight;paint();apply();}).observe(stage);
})();
