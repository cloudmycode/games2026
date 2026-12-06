/* Stage a car-only production release, then atomically commit its verified entry point. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),m=JSON.parse(fs.readFileSync(path.join(root,'output/release',process.argv[2]||'simple-racer-cars-build.json'),'utf8'));
assert(m.archiveHash);assert(/^[a-z0-9-]+$/.test(m.version));
const candidate='release-candidate-'+m.version+'.html';
const stage=`set -eu
live=${m.remote}
stage=${m.stage}
archive=/home/website/play.powerboth.com/${path.basename(m.archive)}
test -d "$live"
test ! -e "$stage"
test ! -e "$live/${candidate}"
test "$(sha256sum "$archive" | cut -d ' ' -f 1)" = ${m.archiveHash}
test "$(sha256sum "$live/index.html" | cut -d ' ' -f 1)" = ${m.previousIndexHash}
test "$(sha256sum "$live/docs/review/track-scenes-v1/index.html" | cut -d ' ' -f 1)" = ${m.previousReviewHash}
mkdir "$stage"
tar -xzf "$archive" -C "$stage"
cd "$stage/assets"
sha256sum -c SHA256SUMS
: > "$stage/new-files.txt"
while IFS= read -r file; do
  case "$file" in *..*|/*|docs/*|sample-preview.html|loading-preview.html) exit 21;; esac
  if test -f "$live/$file"; then
    mkdir -p "$stage/backup/$(dirname "$file")"
    cp -p "$live/$file" "$stage/backup/$file"
  else
    printf '%s\\n' "$file" >> "$stage/new-files.txt"
  fi
  case "$file" in index.html) continue;; esac
  mkdir -p "$live/$(dirname "$file")"
  cp -p "$stage/assets/$file" "$live/$file"
done < "$stage/files.txt"
cp -p "$stage/assets/index.html" "$live/${candidate}"
grep -v '  index.html$' SHA256SUMS > "$stage/immutable-sums.txt"
cd "$live"
sha256sum -c "$stage/immutable-sums.txt"
test "$(sha256sum index.html | cut -d ' ' -f 1)" = ${m.previousIndexHash}
test "$(sha256sum ${candidate} | cut -d ' ' -f 1)" = ${m.indexHash}
printf 'Candidate staged; formal entry remains on the previous version.\\n'
`;
const commit=`set -eu
live=${m.remote}
stage=${m.stage}
cd "$live"
test "$(sha256sum index.html | cut -d ' ' -f 1)" = ${m.previousIndexHash}
test "$(sha256sum docs/review/track-scenes-v1/index.html | cut -d ' ' -f 1)" = ${m.previousReviewHash}
test "$(sha256sum ${candidate} | cut -d ' ' -f 1)" = ${m.indexHash}
sha256sum -c "$stage/immutable-sums.txt"
cp -p "$stage/assets/index.html" .index.${m.version}.tmp
mv .index.${m.version}.tmp index.html
sha256sum -c "$stage/assets/SHA256SUMS"
test "$(sha256sum index.html | cut -d ' ' -f 1)" = ${m.indexHash}
printf 'Published verified game release; backup retained.\\n'
`;
fs.writeFileSync(path.join(root,'temp/stage-'+m.version+'.sh'),stage.replace(/\r/g,''));
fs.writeFileSync(path.join(root,'temp/commit-'+m.version+'.sh'),commit.replace(/\r/g,''));
m.candidateUrl='https://play.powerboth.com/national-drift/'+candidate;m.publicUrl='https://play.powerboth.com/national-drift/?v='+m.version;
fs.writeFileSync(path.join(root,'output/release',process.argv[2]||'simple-racer-cars-build.json'),JSON.stringify(m,null,2));
console.log(JSON.stringify({candidate:m.candidateUrl,formal:m.publicUrl,backup:m.stage+'/backup'}));
