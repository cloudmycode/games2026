"""Create the verified incremental archive with Unicode document names intact."""
import hashlib
import json
import pathlib
import tarfile
import sys

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "output/release"
manifest_file = out / (sys.argv[1] if len(sys.argv) > 1 else "results-build.json")
manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
package = out / ("results-package-" + manifest["version"])
archive = out / manifest.get("archiveFile", "national-drift-results-20261114.tar.gz")
with tarfile.open(archive, "w:gz") as tar:
    tar.add(package / "files.txt", arcname="files.txt")
    tar.add(package / "assets/SHA256SUMS", arcname="assets/SHA256SUMS")
    for entry in manifest["changed"]:
        tar.add(package / "assets" / entry["name"], arcname="assets/" + entry["name"])
manifest["archive"] = str(archive)
manifest["archiveHash"] = hashlib.sha256(archive.read_bytes()).hexdigest()
manifest_file.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({"archive": str(archive), "MiB": archive.stat().st_size / 1048576, "sha256": manifest["archiveHash"]}))
