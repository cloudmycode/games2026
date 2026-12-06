window.getDriftGearAssets=function(){
 if(!window.DriftGearAssetsReady)window.DriftGearAssetsReady=(async()=>{
  if(typeof DecompressionStream==='function')return JSON.parse(await new Response(new Blob([Uint8Array.from(atob(window.DriftWorkshopModelPack),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  const response=await fetch(window.DriftHomeAssetBase+'workshop/models.json');if(!response.ok)throw Error('Gear models unavailable');return response.json();
 })().catch(error=>{window.DriftGearAssetsReady=null;throw error;});
 return window.DriftGearAssetsReady;
};
