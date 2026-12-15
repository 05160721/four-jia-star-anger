# -*- coding: utf-8 -*-
"""Build the self-contained Stronghold Protocol ban simulator HTML."""
from pathlib import Path
import base64
import json
import math

ROOT = Path(__file__).resolve().parent.parent
HERE = Path(__file__).resolve().parent

DATA_PATH = ROOT / "卫戍协议规程_全干员盟约.json"
AVATAR_PATH = HERE / "avatar-data.json"
TEMPLATE_PATH = HERE / "ban_sim_template.html"
CSS_PATH = HERE / "ban_sim_styles.css"
JS_PATH = HERE / "ban_sim_app.js"
SOLVER_PATH = HERE / "js-lp-solver.global.js"
PROBABILITY_PATH = HERE / "ironhide-probability-data.json"
MANUAL_PROBABILITY_PATH = HERE / "manual-probability-data.json"
RANK_ICON_PATH = HERE / "rank-star-angry.png"
OUT_PATH = ROOT / "卫戍协议规程_ban位模拟器.html"
INDEX_PATH = ROOT / "index.html"

data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
# Compact JSON; escaping "<" keeps </script> from ever appearing in the data block.
data_json = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
avatar_data = json.loads(AVATAR_PATH.read_text(encoding="utf-8"))
avatar_names = list(avatar_data.get("data", {}).keys())
operator_names = [op["name"] for op in data["operators"]]
missing = [name for name in operator_names if name not in avatar_names]
if missing:
    raise SystemExit("Missing avatar data for: " + "、".join(missing))
avatar_json = json.dumps(avatar_data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
probability_data = json.loads(PROBABILITY_PATH.read_text(encoding="utf-8"))
if probability_data.get("source", {}).get("operatorCount") != len(data["operators"]):
    raise SystemExit(
        "Probability data is stale against the current operator roster; "
        "rerun compute_ironhide_probability.mjs."
    )
fixed_minors = {"投资人", "调和", "协防干员", "独行", "绝技"}
expected_ban_configurations = math.comb(len(data["categories"]["major"]), 5) * math.comb(
    len([name for name in data["categories"]["minor"] if name not in fixed_minors]), 5
)
if probability_data.get("source", {}).get("banConfigurations") != expected_ban_configurations:
    raise SystemExit(
        "Probability data does not cover every legal 5+5 ban configuration; "
        "rerun compute_ironhide_probability.mjs."
    )
if set(probability_data.get("variants", {})) != {"0-0"}:
    raise SystemExit(
        "Probability data must contain only the both-off (0-0) carry variant; "
        "rerun compute_ironhide_probability.mjs."
    )
probability_json = json.dumps(probability_data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
manual_probability_data = json.loads(MANUAL_PROBABILITY_PATH.read_text(encoding="utf-8"))
if manual_probability_data.get("source", {}).get("operatorCount") != len(data["operators"]):
    raise SystemExit(
        "Artificial ranking data is stale against the current operator roster; "
        "rerun compute_manual_probability.mjs."
    )
if manual_probability_data.get("source", {}).get("banConfigurations") != expected_ban_configurations:
    raise SystemExit(
        "Artificial ranking data does not cover every legal 5+5 ban configuration; "
        "rerun compute_manual_probability.mjs."
    )
manual_planner = manual_probability_data.get("planner", {})
if (
    manual_probability_data.get("team") != "manual"
    or manual_planner.get("chosenCount") != 7
    or manual_planner.get("ballCount") != 0
    or manual_planner.get("transferEquipmentCount") != 0
):
    raise SystemExit(
        "Artificial ranking data must be the 0-ball, no-transfer-equipment, 7-pick variant; "
        "rerun compute_manual_probability.mjs."
    )
if abs(manual_probability_data.get("probabilitySum", 0) - 7) > 1e-6:
    raise SystemExit(
        "Artificial ranking probabilities must sum to 7; "
        "rerun compute_manual_probability.mjs."
    )
manual_probability_json = json.dumps(manual_probability_data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
if not RANK_ICON_PATH.exists():
    raise SystemExit("Missing rank icon: rank-star-angry.png")
rank_icon_uri = "data:image/png;base64," + base64.b64encode(RANK_ICON_PATH.read_bytes()).decode("ascii")

html = TEMPLATE_PATH.read_text(encoding="utf-8")
html = html.replace("__CSS__", CSS_PATH.read_text(encoding="utf-8"))
html = html.replace("__DATA_JSON__", data_json)
html = html.replace("__AVATAR_JSON__", avatar_json)
html = html.replace("__PROBABILITY_JSON__", probability_json)
html = html.replace("__MANUAL_PROBABILITY_JSON__", manual_probability_json)
html = html.replace("__RANK_ICON_DATA__", rank_icon_uri)
html = html.replace("__SOLVER_JS__", SOLVER_PATH.read_text(encoding="utf-8"))
html = html.replace("__JS__", JS_PATH.read_text(encoding="utf-8"))

OUT_PATH.write_text(html, encoding="utf-8")
INDEX_PATH.write_text(html, encoding="utf-8")
print(f"wrote {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")
print(f"wrote {INDEX_PATH} ({INDEX_PATH.stat().st_size} bytes)")
