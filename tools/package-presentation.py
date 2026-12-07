"""Package the verified production world for a local, disconnected presentation."""
from hashlib import sha256
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parent.parent
world = root / "apps/world/dist"
manifest = json.loads((world / "edition.json").read_text())
out = root / "dist"
out.mkdir(exist_ok=True)
destination = out / f"Walk-Nalanda-{manifest['revision']}.zip"
instructions = """Walk Nālandā | Professor demonstration

Extract the entire archive into a folder. In that folder run

  python3 -m http.server 5198 --bind 127.0.0.1 --directory world

On Windows with the Python launcher, use py -3 in place of python3.
Open http://127.0.0.1:5198/ in a WebGL 2 capable browser. Keep the local
server running during the presentation. All assets used in the route are
in the world folder. This also works while disconnected from the internet.
External publications require a connection. Browser saves are specific
to the browser profile and address.

The campus opens at the north entrance to Temple 3 at 12:37. Press T by a
resident to begin a conversation. The student walk and the translators’
table open at /?visit=morning and /?visit=library. See docs/PRESENTATION.md.
Open http://127.0.0.1:5198/comparison/index.html to compare both editions.
"""
with NamedTemporaryFile(dir=out, suffix=".partial", delete=False) as tmp:
    partial = Path(tmp.name)
try:
    with ZipFile(partial, "w", ZIP_DEFLATED, compresslevel=5) as archive:
        archive.writestr("START-HERE.txt", instructions)
        for name in manifest["files"]:
            data = (world / name).read_bytes()
            if sha256(data).hexdigest() != manifest["checksums"][name]:
                raise ValueError(f"Production file changed since build: {name}")
            archive.writestr("world/" + name, data)
        for name in ("edition.json", "edition-worker.js"):
            archive.write(world / name, "world/" + name)
        for name in ("ATTRIBUTION.md", "docs/PRESENTATION.md", "docs/RECONSTRUCTION_METHOD.md",
                     "docs/corrections.json", "docs/media/nalanda-lesson.png", "research_notes/overlay_1922-23.md"):
            if name in ("docs/PRESENTATION.md", "docs/RECONSTRUCTION_METHOD.md"):
                # The offline photographs are already shipped with the world.
                article = (root / name).read_text(encoding="utf-8")
                archive.writestr(name, article.replace("(media/walk-comparison/", "(../world/comparison/"))
            else:
                archive.write(root / name, name)
    with ZipFile(partial) as archive:
        failure = archive.testzip()
        if failure:
            raise ValueError(f"Archive verification failed for {failure}")
    os.replace(partial, destination)
    print(destination)
finally:
    partial.unlink(missing_ok=True)
