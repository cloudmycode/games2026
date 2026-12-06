#!/usr/bin/env bash
set -euo pipefail
umask 022
release="$1"
archive_hash="$2"
index_hash="$3"
file_count="$4"
case "$release" in jizhantuwei-[0-9]*-[a-f0-9]*) ;; *) exit 10 ;; esac
root='/home/website/play.powerboth.com/public'
target="$root/jizhantuwei"
archive="/tmp/$release.tar.gz"
backups='/home/website/play.powerboth.com/releases'
[ "$(readlink -f -- "$root")" = "$root" ]
[ -d "$target" ] && [ "$(readlink -f -- "$target")" = "$target" ]
[ "$(sha256sum -- "$archive" | cut -d ' ' -f 1)" = "$archive_hash" ]
stage=$(mktemp -d "$root/.jizhantuwei-stage-XXXXXXXX")
case "$stage" in "$root"/.jizhantuwei-stage-*) ;; *) exit 11 ;; esac
tar -xzf "$archive" -C "$stage" --no-same-owner
[ "$(find "$stage" -type f | wc -l)" -eq "$file_count" ]
(cd "$stage" && sha256sum --check --status release-checksums.sha256)
[ "$(sha256sum -- "$stage/index.html" | cut -d ' ' -f 1)" = "$index_hash" ]
# Retain older hashed files so already-open clients can complete pending loads.
cp -an -- "$target/." "$stage/"
find "$stage" -type d -exec chmod 755 {} +
find "$stage" -type f -exec chmod 644 {} +
mkdir -p -- "$backups"
[ "$(readlink -f -- "$backups")" = "$backups" ]
backup="$backups/before-$release"
[ ! -e "$backup" ]
python3 - "$stage" "$target" "$backup" <<'PY'
import ctypes, os, sys
stage, target, backup = sys.argv[1:]
root = '/home/website/play.powerboth.com/public'
assert os.path.realpath(stage).startswith(root + '/.jizhantuwei-stage-')
assert os.path.realpath(target) == root + '/jizhantuwei'
assert os.path.realpath(backup).startswith('/home/website/play.powerboth.com/releases/before-jizhantuwei-')
libc = ctypes.CDLL(None, use_errno=True)
exchange = getattr(libc, 'renameat2', None)
if exchange is not None and exchange(-100, os.fsencode(stage), -100, os.fsencode(target), 2) == 0:
    os.rename(stage, backup)
else:
    os.rename(target, backup)
    try:
        os.rename(stage, target)
    except BaseException:
        os.rename(backup, target)
        raise
print('Published:', target)
print('Previous release backup:', backup)
PY
(cd "$target" && sha256sum --check --status release-checksums.sha256)
sha256sum -- "$target/index.html"
