"""
Download the photographs in a Wikimedia Commons category (at a moderate size) with their authors and licences, for
structure-from-motion and a Gaussian-splat capture of today's ruins.

  python3 tools/splat/fetch_commons.py "Stupa of Sariputta" library/private/splat/temple3

Writes images/*.jpg and credits.json (title, author, licence, url) — every image used must be credited.
"""
import json, os, sys, time, urllib.parse, urllib.request

CAT, OUT = sys.argv[1], sys.argv[2]
WIDTH = 1600
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "nalanda-heritage-reconstruction/1.0 (research script)"}
os.makedirs(os.path.join(OUT, "images"), exist_ok=True)


def get(params):
    url = API + "?" + urllib.parse.urlencode({**params, "format": "json"})
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return json.load(r)


files, cont = [], {}
while True:
    d = get({"action": "query", "generator": "categorymembers", "gcmtitle": "Category:" + CAT, "gcmtype": "file", "gcmlimit": 50,
             "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": WIDTH, **cont})
    for p in d.get("query", {}).get("pages", {}).values():
        ii = (p.get("imageinfo") or [{}])[0]
        if ii.get("mime") != "image/jpeg":
            continue
        md = ii.get("extmetadata", {})
        files.append({"title": p["title"], "url": ii.get("thumburl") or ii.get("url"), "page": ii.get("descriptionurl"),
                      "author": md.get("Artist", {}).get("value", ""), "license": md.get("LicenseShortName", {}).get("value", ""),
                      "w": ii.get("width"), "h": ii.get("height")})
    if "continue" not in d:
        break
    cont = d["continue"]

ok = []
for i, f in enumerate(files):
    name = f"{i:04d}.jpg"
    path = os.path.join(OUT, "images", name)
    if not os.path.exists(path):
        try:
            with urllib.request.urlopen(urllib.request.Request(f["url"], headers=UA), timeout=120) as r, open(path, "wb") as w:
                w.write(r.read())
            time.sleep(0.3)
        except Exception as e:
            print("skip", f["title"], e)
            continue
    f["file"] = name
    ok.append(f)
json.dump(ok, open(os.path.join(OUT, "credits.json"), "w"), indent=1)
print("downloaded", len(ok), "of", len(files))
