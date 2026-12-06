const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),m=JSON.parse(fs.readFileSync(path.join(root,'output/release',process.argv[2]||'results-build.json'),'utf8'));
if(!m.archiveHash)throw Error('Archive the release first.');
const script=`set -eu
live=${m.remote}
stage=${m.stage}
archive=/home/website/play.powerboth.com/${path.basename(m.archive)}
test -d "$live"
test ! -e "$stage"
test "$(sha256sum "$archive" | cut -d ' ' -f 1)" = ${m.archiveHash}
test "$(sha256sum "$live/index.html" | cut -d ' ' -f 1)" = ${m.previousIndexHash}
test "$(sha256sum "$live/docs/review/track-scenes-v1/index.html" | cut -d ' ' -f 1)" = ${m.previousReviewHash}
mkdir -p "$stage"
tar -xzf "$archive" -C "$stage"
cd "$stage/assets"
sha256sum -c SHA256SUMS
while IFS= read -r file; do
  case "$file" in *..*|/*) exit 21;; esac
  if test -f "$live/$file"; then
    mkdir -p "$stage/backup/$(dirname "$file")"
    cp -p "$live/$file" "$stage/backup/$file"
  fi
  case "$file" in index.html|docs/review/track-scenes-v1/index.html) continue;; esac
  mkdir -p "$live/$(dirname "$file")"
  cp -p "$stage/assets/$file" "$live/$file"
done < "$stage/files.txt"
cp -p "$stage/assets/index.html" "$live/.index.results-20261114.tmp"
mv "$live/.index.results-20261114.tmp" "$live/index.html"
cp -p "$stage/assets/docs/review/track-scenes-v1/index.html" "$live/docs/review/track-scenes-v1/.index.results-20261114.tmp"
mv "$live/docs/review/track-scenes-v1/.index.results-20261114.tmp" "$live/docs/review/track-scenes-v1/index.html"
cd "$live"
sha256sum -c "$stage/assets/SHA256SUMS"
test "$(sha256sum index.html | cut -d ' ' -f 1)" = ${m.indexHash}
printf 'Published results release with verified files and previous-file backups.\\n'
`;
fs.writeFileSync(path.join(root,'temp/publish-'+m.version+'.sh'),script);console.log('Wrote verified publish script for '+m.version);
