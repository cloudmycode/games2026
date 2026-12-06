const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const m=JSON.parse(fs.readFileSync('output/car-trial/manifest.json'));
assert(/^[a-f0-9]{64}$/.test(m.hash));assert(/^[a-f0-9]{64}$/.test(m.productionIndexHash));
const stage='/home/website/play.powerboth.com/.national-drift-'+m.version;
const live='/home/website/play.powerboth.com/public/national-drift';
const candidate='cars-trial-candidate-'+m.version+'.html';
const verify=`test "$(sha256sum "$live/index.html" | cut -d ' ' -f 1)" = ${m.productionIndexHash}`;
const script=`set -eu
live=${live}
stage=${stage}
${verify}
test "$(sha256sum "$stage/cars-trial.html" | cut -d ' ' -f 1)" = ${m.hash}
test ! -e "$live/${candidate}"
cp "$stage/cars-trial.html" "$live/.${candidate}.tmp"
chmod 644 "$live/.${candidate}.tmp"
mv "$live/.${candidate}.tmp" "$live/${candidate}"
${verify}
printf 'Independent car trial candidate staged; production entry unchanged.\\n'
`;
const commit=`set -eu
live=${live}
stage=${stage}
${verify}
test "$(sha256sum "$live/${candidate}" | cut -d ' ' -f 1)" = ${m.hash}
if test -f "$live/cars-trial.html"; then cp -p "$live/cars-trial.html" "$stage/previous-cars-trial.html"; fi
cp "$live/${candidate}" "$live/.cars-trial.tmp"
chmod 644 "$live/.cars-trial.tmp"
mv "$live/.cars-trial.tmp" "$live/cars-trial.html"
${verify}
test "$(sha256sum "$live/cars-trial.html" | cut -d ' ' -f 1)" = ${m.hash}
printf 'Published independent 14-car trial; production entry unchanged.\\n'
`;
fs.writeFileSync('temp/stage-car-trial.sh',script.replace(/\r/g,''));fs.writeFileSync('temp/commit-car-trial.sh',commit.replace(/\r/g,''));
m.stage=stage;m.candidateUrl='https://play.powerboth.com/national-drift/'+candidate;fs.writeFileSync('output/car-trial/manifest.json',JSON.stringify(m,null,2));
console.log(JSON.stringify({stage,candidate:m.candidateUrl,public:m.publicUrl}));
