/* Physical new-save campaign, including all current tasks, purchases and reloads. */
const {execFileSync}=require('node:child_process');
execFileSync(process.execPath,['E:/Develop/Game/Tools/resources/app.asar.unpacked/node_modules/typescript/lib/tsc.js','assets/scripts/RaceSession.ts','assets/scripts/RaceProgression.ts','--target','ES2020','--module','commonjs','--outDir','temp/playthrough-fixed','--skipLibCheck'],{stdio:'inherit',windowsHide:true});
execFileSync(process.execPath,['tools/test-complete-career.cjs','2026'],{stdio:'inherit',windowsHide:true});
