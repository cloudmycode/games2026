/* Test-only audio mirror for recording the actual Cocos mix together with the canvas. */
module.exports=`(()=>{
const Native=window.AudioContext||window.webkitAudioContext;if(!Native)return;
window.__nativeAudioContext=Native;window.__raceAudioContexts=[];
class CapturedAudioContext extends Native{constructor(...args){super(...args);this.__raceCapture=this.createMediaStreamDestination();window.__raceAudioContexts.push(this);}}
const connect=AudioNode.prototype.connect;AudioNode.prototype.connect=function(destination,...args){const result=connect.call(this,destination,...args);if(destination===this.context.destination&&this.context.__raceCapture)connect.call(this,this.context.__raceCapture);return result;};
window.AudioContext=CapturedAudioContext;if(window.webkitAudioContext)window.webkitAudioContext=CapturedAudioContext;
})();`;
