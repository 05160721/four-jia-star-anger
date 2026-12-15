# -*- coding: utf-8 -*-
"""Convert the downloaded PRTS operator avatars to embedded WebP data URIs."""
from pathlib import Path
from io import BytesIO
import base64
import json
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
HERE = Path(__file__).resolve().parent
DATA_PATH = ROOT / "卫戍协议规程_全干员盟约.json"
SOURCE_DIR = HERE / "avatar-source"
OUT = HERE / "avatar-data.json"
SIZE = 120
QUALITY = 82

data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
operators = data["operators"]
avatars = {}
total_bytes = 0
missing = []

for index, op in enumerate(operators):
    source = SOURCE_DIR / f"{index:03d}.png"
    if not source.exists():
        missing.append(op["name"])
        continue
    with Image.open(source) as image:
        image = image.convert("RGBA")
        if image.size != (SIZE, SIZE):
            image = image.resize((SIZE, SIZE), Image.Resampling.LANCZOS)
        buffer = BytesIO()
        image.save(buffer, "WEBP", quality=QUALITY, method=4)
        raw = buffer.getvalue()
    total_bytes += len(raw)
    avatars[op["name"]] = "data:image/webp;base64," + base64.b64encode(raw).decode("ascii")

if missing:
    print("Missing avatars for:", ", ".join(missing), file=sys.stderr)
    raise SystemExit(1)

OUT.write_text(json.dumps({
    "size": SIZE,
    "operatorCount": len(avatars),
    "data": avatars,
}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

print(f"avatars: {len(avatars)}")
print(f"webp bytes total: {total_bytes:,} (avg {total_bytes / len(avatars):,.0f})")
print(f"json bytes: {OUT.stat().st_size:,}")
