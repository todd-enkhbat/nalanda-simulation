"""Credit the registered photographs and retrieve first upload dates from Commons."""
import argparse
import json
import re
from html import unescape
from pathlib import Path
from statistics import median_low
from urllib.parse import urlencode
import subprocess
import time

parser = argparse.ArgumentParser()
parser.add_argument("dataset", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
lines = (args.dataset / "colmap/txt0/images.txt").read_text().splitlines()
names = {line.split()[-1] for line in lines if line.endswith(".jpg")}
catalog = json.loads((args.dataset / "credits.json").read_text())
photos = []
for entry in catalog:
    if entry["file"] in names:
        photos.append({k: entry[k] for k in ("title", "author", "license", "page")})
        photos[-1]["author"] = unescape(re.sub(r"<[^>]*>", "", entry["author"]))
assert len(names) == len(photos) == 90
cached = {p["title"]: p.get("firstUpload") for p in json.loads(args.output.read_text())} if args.output.exists() else {}
for photo in photos:
    if cached.get(photo["title"]):
        photo["firstUpload"] = cached[photo["title"]]
for start in range(0, len(photos), 8):
    batch = photos[start:start+8]
    if all("firstUpload" in p for p in batch):
        continue
    params = dict(action="query", format="json", prop="imageinfo",
                  titles="|".join(p["title"] for p in batch), iiprop="timestamp", iilimit="max", redirects=1)
    dates = {}
    aliases = {}
    while True:
        url = "https://commons.wikimedia.org/w/api.php?" + urlencode(params)
        response = subprocess.check_output(["curl", "-fsSL", "--retry", "3", "--max-time", "30", url])
        result = json.loads(response)
        for alias in result["query"].get("redirects", []):
            aliases[alias["from"]] = alias["to"]
        for page in result["query"]["pages"].values():
            dates.setdefault(page["title"], []).extend(x["timestamp"] for x in page.get("imageinfo", []))
        if "continue" not in result:
            break
        params.update(result["continue"])
    for photo in batch:
        photo["firstUpload"] = min(dates[aliases.get(photo["title"], photo["title"])])
    args.output.write_text(json.dumps(photos, ensure_ascii=False, indent=2) + "\n")
    time.sleep(2)
args.output.write_text(json.dumps(photos, ensure_ascii=False, indent=2) + "\n")
print("Median first upload year:", median_low(sorted(int(p["firstUpload"][:4]) for p in photos)))
