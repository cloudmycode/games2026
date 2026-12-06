const fs=require('node:fs'),path=require('node:path');
module.exports=function(options={}){
 const dir=path.resolve(__dirname,'../../output/review/track-scenes-v1');
 const file=path.join(dir,'index.html');let html=fs.readFileSync(file,'utf8');
 html=html.replace(/href="\.\.\/\.\.\/\.\.\/\?v=[^"]+"/,'href="../../../?v=20261114-results"');
 html=html.replace(/<div class="review-note">[\s\S]*?<\/div>/,'<div class="review-note">首页、车库、选项、配件库，以及赛道内结算与奖励解锁均已接入正式网页版。冲线或损毁后先展示结果4秒，再依次展示金币和新解锁内容；新存档首战无武器，首次进入前三开放AK购买资格。此处保留已确认的交互稿供对照，不修改正式游戏存档。新车型样车、方块爆炸及三关精确场景布置仍为评审内容。</div>');
 html=html.replace('review-v4.js?v=results-workshop-v4h','review-v4.js?v=results-integrated-v4i');
 fs.writeFileSync(file,html);
 const script=path.join(dir,'review-v4.js');fs.writeFileSync(script,fs.readFileSync(script,'utf8').replace('本轮仅为效果稿。','比赛结算与奖励解锁已接入正式网页版；此处保留交互稿供对照。'));
 if(options.pixelWorkshop||fs.existsSync(path.resolve(__dirname,'../../output/release/pixel-workshop-published.json'))){
  html=html.replace('?v=20261114-results','?v=20261114-pixel-workshop').replace(/<div class="review-note">[\s\S]*?<\/div>/,'<div class="review-note">首页、车库、选项、最终版配件库、赛道内结算与奖励解锁，以及52颗小方块爆炸均已接入正式网页版。配件库保留连续镜头、直立弧形车名、统一金币和已安装标识；玩家及近处敌车爆炸会短促震屏。此处保留已确认的交互稿供对照，不修改正式游戏存档。新车型样车和三关精确场景布置仍为评审内容。</div>').replace('review-v4.js?v=results-integrated-v4i','review-v4.js?v=pixel-workshop-integrated-v4j');fs.writeFileSync(file,html);
 }
 if(options.reviewAlignment||fs.existsSync(path.resolve(__dirname,'../../output/release/review-alignment-published.json'))){
  html=html.replace(/href="\.\.\/\.\.\/\.\.\/\?v=[^"]+"/,'href="../../../?v=20261114-review-alignment"').replace(/<div class="review-note">[\s\S]*?<\/div>/,'<div class="review-note">已按实录对照接入四项修订：方块整边长对齐确认稿、保留焦黑赛车残骸、左侧整车指标增加下一级预览，以及升级成功时原预览原位转为实心。首页、配件库、比赛结算和解锁继续使用正式存档。此处保留最终交互稿供对照，不修改游戏进度；新车型样车和三关精确场景布置仍为评审内容。</div>');fs.writeFileSync(file,html);
 }
 if(options.largeParticles||fs.existsSync(path.resolve(__dirname,'../../output/release/large-particles-published.json'))){
  html=html.replace(/href="\.\.\/\.\.\/\.\.\/\?v=[^"]+"/,'href="../../../?v=20261114-large-particles"').replace(/<div class="review-note">[\s\S]*?<\/div>/,'<div class="review-note">正式网页版按最新实录反馈恢复大粒子爆炸，保留焦黑赛车残骸、近处短促震屏、左侧整车下一级半透明预览，以及升级原位转实。此处保留最终交互稿作参考，爆炸粒子大小以正式版最新反馈为准。演示不修改游戏进度。</div>');fs.writeFileSync(file,html);
 }
 if(options.metricUnification||fs.existsSync(path.resolve(__dirname,'../../output/release/metric-unification-published.json'))){
  html=html.replace(/href="\.\.\/\.\.\/\.\.\/\?v=[^"]+"/,'href="../../../?v=20261114-metric-unification"').replace(/<div class="review-note">[\s\S]*?<\/div>/,'<div class="review-note">正式网页版已统一车库和配件库左右两侧的12格刻度，保留部分格精度；切换分类、配件时指标从零依次填充，再展示半透明下一级预览。升级原位转实、大粒子爆炸和焦黑残骸继续保留。此处保留交互稿作参考，正式版以最新实装和文档为准；演示不修改游戏进度。</div>');fs.writeFileSync(file,html);
 }
 if(options.raceContinuity||fs.existsSync(path.resolve(__dirname,'../../output/release/race-continuity-published.json'))){
  html=html.replace(/href="\.\.\/\.\.\/\.\.\/\?v=[^"]+"/,'href="../../../?v=20261114-race-continuity"').replace(/<div class="review-note">[\s\S]*?<\/div>/,'<div class="review-note">正式网页版已修复玩家损毁期间电脑车暂停的问题：爆炸只停止被毁车辆，其他赛车继续行驶、冲线与缓停，在途子弹和补给判定持续更新。大粒子爆炸、焦黑残骸、统一指标刻度和半透明升级预览继续保留。此处保留交互稿供对照，演示不修改游戏进度。</div>');fs.writeFileSync(file,html);
 }
 if(options.threeStageQa||fs.existsSync(path.resolve(__dirname,'../../output/release/three-stage-qa-published.json'))){
  html=html.replace(/href="\.\.\/\.\.\/\.\.\/\?v=[^"]+"/,'href="../../../?v=20261114-three-stage-qa"').replace(/<div class="review-note">[\s\S]*?<\/div>/,'<div class="review-note">正式网页版完成三关成长与结算验收：胜利烟花在排名上方直接绽放，三类解锁弹窗统一收窄；下一关不再意外弹出首次驾驶教学。盘山公路电脑车优化窄桥速度与外线转向，保持实体驾驶及避让。首战无武器、金币购买资格、统一指标与半透明升级预览继续保留。此处保留交互稿作参考，演示不修改存档。</div>');fs.writeFileSync(file,html);
 }
};
if(require.main===module)module.exports();
