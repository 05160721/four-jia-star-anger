# -*- coding: utf-8 -*-
"""Build the 卫戍协议·规程 operator-covenant workbook.

Data source (retrieved 2026-12-14):
  https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/干员数据库
  https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/盟约报告
Plus the user-supplied 可自带干员「弑君者」 (2026-12-15).
"""
from pathlib import Path
from collections import defaultdict, OrderedDict
import json

import xlsxwriter

OUT = Path(__file__).resolve().parent

# tier, operator, covenants (official DB order), special note
ROWS = [
    # Ⅰ
    (1, "折桠", ["乌萨斯", "不屈"], ""),
    (1, "艾丝黛尔", ["萨尔贡", "独行"], ""),
    (1, "幽灵鲨", ["阿戈尔", "不屈"], ""),
    (1, "野鬃", ["卡西米尔", "助力"], ""),
    (1, "慕斯", ["维多利亚"], ""),
    (1, "角峰", ["谢拉格", "坚守"], ""),
    (1, "灰喉", ["精准"], ""),
    (1, "深靛", ["伊比利亚"], ""),
    (1, "卡达", ["奥术", "灵巧"], ""),
    (1, "摆渡人", ["坚守", "不屈"], ""),
    (1, "夏栎", ["助力"], ""),
    (1, "杰克", ["突袭"], ""),
    (1, "霜叶", ["灵巧"], ""),
    (1, "拜松", ["炎", "坚守"], ""),
    (1, "褐果", ["聚合"], ""),
    (1, "烈夏", ["乌萨斯"], ""),
    (1, "陨星", ["迅捷", "灵巧"], ""),
    (1, "拉普兰德", ["叙拉古", "独行"], ""),
    (1, "地灵", ["莱塔尼亚", "独行"], ""),
    (1, "镜匠", ["协防干员"], ""),
    # Ⅱ
    (2, "折光", ["莱塔尼亚", "精准"], ""),
    (2, "蓝毒", ["伊比利亚"], ""),
    (2, "泡泡", ["萨尔贡", "坚守"], ""),
    (2, "莎草", ["萨尔贡", "聚合"], ""),
    (2, "雪猎", ["谢拉格", "精准"], ""),
    (2, "砾", ["卡西米尔", "不屈"], ""),
    (2, "复奏", ["莱塔尼亚", "叙拉古", "奇迹"], ""),
    (2, "奥斯塔", ["叙拉古"], ""),
    (2, "Miss.Christine", ["维多利亚", "奥术"], ""),
    (2, "哈洛德", ["维多利亚", "谢拉格"], ""),
    (2, "云迹", ["灵巧", "奇迹"], ""),
    (2, "蛇屠箱", ["坚守"], ""),
    (2, "波登可", ["聚合", "迅捷"], ""),
    (2, "承曦格雷伊", ["精准", "灵巧"], ""),
    (2, "锡人", ["投资人"], ""),
    (2, "宴", ["不屈"], ""),
    (2, "渡桥", ["远见"], ""),
    (2, "星极", ["奇迹"], ""),
    (2, "瑰盐", ["伊比利亚", "聚合"], ""),
    (2, "真理", ["乌萨斯", "奥术"], ""),
    (2, "铸铁", ["突袭"], ""),
    (2, "星源", ["助力", "奇迹"], ""),
    (2, "安哲拉", ["阿戈尔", "助力"], ""),
    (2, "截云", ["炎", "精准"], ""),
    # Ⅲ
    (3, "车尔尼", ["莱塔尼亚", "坚守"], ""),
    (3, "卡涅利安", ["莱塔尼亚", "萨尔贡", "迅捷"], ""),
    (3, "乌啾", ["乌萨斯", "聚合"], ""),
    (3, "海沫", ["伊比利亚", "灵巧"], ""),
    (3, "旅骨", ["伊比利亚", "精准"], ""),
    (3, "风絮", ["炎", "聚合"], ""),
    (3, "极光", ["谢拉格"], ""),
    (3, "耶拉", ["谢拉格", "奇迹"], ""),
    (3, "初雪", ["谢拉格", "协防干员", "迅捷"], ""),
    (3, "深巡", ["阿戈尔", "坚守"], ""),
    (3, "斯卡蒂", ["阿戈尔", "突袭"], ""),
    (3, "瑕光", ["卡西米尔", "突袭"], ""),
    (3, "忍冬", ["叙拉古", "迅捷"], ""),
    (3, "伺夜", ["叙拉古", "精准"], ""),
    (3, "水灯心", ["维多利亚", "独行", "灵巧"], ""),
    (3, "空弦", ["精准", "远见"], ""),
    (3, "吉星", ["奇迹"], ""),
    (3, "伊桑", ["奥术", "突袭"], ""),
    (3, "罗比菈塔", ["坚守", "助力"], ""),
    (3, "历阵锐枪芬", ["卡西米尔", "远见"], ""),
    (3, "凯瑟琳", ["维多利亚", "远见"], ""),
    (3, "盟约·辅助干员", ["调和"], "特殊支援单位"),
    (3, "风丸", ["不屈"], ""),
    (3, "至简", ["萨尔贡"], ""),
    (3, "奥尔佳", ["乌萨斯", "灵巧"], ""),
    (3, "青枳", ["坚守", "迅捷"], ""),
    (3, "诗怀雅", ["炎"], ""),
    # Ⅳ
    (4, "黑键", ["莱塔尼亚"], ""),
    (4, "艾雅法拉", ["莱塔尼亚", "奥术"], ""),
    (4, "赫拉格", ["乌萨斯", "突袭"], ""),
    (4, "维伊", ["乌萨斯"], ""),
    (4, "温蒂", ["伊比利亚", "坚守"], ""),
    (4, "流明", ["伊比利亚", "聚合"], ""),
    (4, "余", ["炎"], ""),
    (4, "森蚺", ["萨尔贡", "不屈"], ""),
    (4, "灵知", ["谢拉格"], ""),
    (4, "归溟幽灵鲨", ["阿戈尔"], ""),
    (4, "水月", ["阿戈尔", "灵巧"], ""),
    (4, "远牙", ["卡西米尔", "精准"], ""),
    (4, "玛恩纳", ["卡西米尔"], ""),
    (4, "涤火杰西卡", ["维多利亚", "坚守"], ""),
    (4, "白铁", ["维多利亚", "助力"], ""),
    (4, "斥罪", ["叙拉古", "不屈"], ""),
    (4, "W", ["迅捷"], ""),
    (4, "霍尔海雅", ["奥术", "精准"], ""),
    (4, "山", ["投资人"], ""),
    (4, "淬羽赫默", ["助力"], ""),
    (4, "赫德雷", ["突袭"], ""),
    (4, "夜莺", ["聚合", "协防干员"], ""),
    (4, "仇白", ["炎", "灵巧"], ""),
    (4, "异客", ["萨尔贡", "奥术"], ""),
    (4, "安洁莉娜", ["叙拉古", "奇迹"], ""),
    (4, "华法琳", ["灵巧", "聚合"], ""),
    (4, "寒檀", ["远见"], ""),
    # Ⅴ
    (5, "纯烬艾雅法拉", ["聚合", "莱塔尼亚", "远见"], ""),
    (5, "怒潮凛冬", ["乌萨斯", "奇迹"], ""),
    (5, "艾丽妮", ["伊比利亚", "独行"], ""),
    (5, "棘刺", ["伊比利亚", "奥术"], ""),
    (5, "黍", ["炎", "远见"], ""),
    (5, "佩佩", ["萨尔贡", "灵巧"], ""),
    (5, "圣聆初雪", ["谢拉格", "奥术"], ""),
    (5, "凛御银灰", ["谢拉格", "灵巧", "投资人"], ""),
    (5, "歌蕾蒂娅", ["阿戈尔"], ""),
    (5, "乌尔比安", ["阿戈尔"], ""),
    (5, "薇薇安娜", ["莱塔尼亚", "卡西米尔", "奥术"], ""),
    (5, "铃兰", ["叙拉古", "聚合"], ""),
    (5, "贝洛内", ["叙拉古", "突袭"], ""),
    (5, "维娜·维多利亚", ["维多利亚", "奇迹"], ""),
    (5, "迷迭香", ["精准", "助力"], ""),
    (5, "隐德来希", ["灵巧", "不屈"], ""),
    (5, "塞雷娅", ["坚守", "协防干员"], ""),
    (5, "溯光星源", ["奥术", "迅捷"], ""),
    (5, "老鲤", ["投资人", "炎"], ""),
    (5, "Mon3tr", ["协防干员"], ""),
    (5, "可露希尔", ["投资人"], ""),
    (5, "“暴躁铁皮”", ["协防干员"], "特殊支援单位"),
    (5, "鸿雪", ["萨尔贡", "精准"], ""),
    (5, "焰尾", ["卡西米尔", "迅捷"], ""),
    (5, "冻河", ["乌萨斯", "迅捷"], ""),
    (5, "阿米娅(医疗)", ["奇迹"], "医疗形态"),
    # Ⅵ
    (6, "引星棘刺", ["伊比利亚", "迅捷"], ""),
    (6, "烛煌", ["炎", "维多利亚", "迅捷"], ""),
    (6, "浊心斯卡蒂", ["阿戈尔", "聚合"], ""),
    (6, "克莱门莎", ["阿戈尔"], ""),
    (6, "耀骑士临光", ["卡西米尔", "突袭"], ""),
    (6, "荒芜拉普兰德", ["叙拉古", "奥术"], ""),
    (6, "酒神", ["维多利亚"], ""),
    (6, "逻各斯", ["奥术", "远见"], ""),
    (6, "真言", ["萨尔贡"], ""),
    (6, "妮芙", ["迅捷", "远见"], ""),
    (6, "遥", ["聚合", "奇迹"], ""),
    (6, "魔王", ["调和"], ""),
    (6, "史尔特尔", ["突袭", "不屈"], ""),
    (6, "锏", ["卡西米尔", "谢拉格", "莱塔尼亚"], ""),
    (6, "机械师", ["协防干员", "坚守"], ""),
    (6, "塔露拉", ["乌萨斯", "奥术", "协防干员"], ""),
    (6, "夕", ["炎", "奥术"], ""),
    (6, "缪尔赛思", ["协防干员"], ""),
    (6, "蕾缪安", ["精准", "迅捷"], ""),
    (6, "帕拉斯", ["灵巧", "助力"], ""),
    # User-supplied 可自带干员, outside the PRTS preset roster.
    (6, "弑君者", ["叙拉古", "乌萨斯"], "可自带干员"),
]

# Paired prototype operators (from the same database). They inherit the
# covenants and traits of the paired preset operator.
PROTO = {
    "卡涅利安": "Pith(卫戍协议)",
    "斯卡蒂": "Sharp(卫戍协议)",
    "瑕光": "预备干员-重装(卫戍协议)",
    "忍冬": "郁金香(卫戍协议)",
    "空弦": "Stormeye(卫戍协议)",
    "黑键": "Pith(卫戍协议)",
    "艾雅法拉": "预备干员-术师(卫戍协议)",
    "赫拉格": "预备干员-近卫(卫戍协议)",
    "温蒂": "Misery(卫戍协议)",
    "余": "Mechanist(卫戍协议)",
    "森蚺": "Sharp(卫戍协议)",
    "灵知": "Raidian(卫戍协议)",
    "归溟幽灵鲨": "Misery(卫戍协议)",
    "水月": "Misery(卫戍协议)",
    "远牙": "Stormeye(卫戍协议)",
    "玛恩纳": "领主·Sharp",
    "涤火杰西卡": "Mechanist(卫戍协议)",
    "白铁": "Raidian(卫戍协议)",
    "斥罪": "Mechanist(卫戍协议)",
    "W": "Stormeye(卫戍协议)",
    "霍尔海雅": "Pith(卫戍协议)",
    "山": "预备干员-近卫(卫戍协议)",
    "赫德雷": "Sharp(卫戍协议)",
    "夜莺": "Touch(卫戍协议)",
    "仇白": "Sharp(卫戍协议)",
    "异客": "Pith(卫戍协议)",
    "安洁莉娜": "Raidian(卫戍协议)",
    "纯烬艾雅法拉": "Touch(卫戍协议)",
    "怒潮凛冬": "领主·Sharp",
    "艾丽妮": "预备干员-近卫(卫戍协议)",
    "棘刺": "领主·Sharp",
    "黍": "Mechanist(卫戍协议)",
    "佩佩": "Sharp(卫戍协议)",
    "圣聆初雪": "Pith(卫戍协议)",
    "凛御银灰": "郁金香(卫戍协议)",
    "乌尔比安": "预备干员-近卫(卫戍协议)",
    "薇薇安娜": "郁金香(卫戍协议)",
    "铃兰": "Raidian(卫戍协议)",
    "贝洛内": "Sharp(卫戍协议)",
    "维娜·维多利亚": "领主·Sharp",
    "迷迭香": "Stormeye(卫戍协议)",
    "隐德来希": "Sharp(卫戍协议)",
    "塞雷娅": "Mechanist(卫戍协议)",
    "老鲤": "Misery(卫戍协议)",
    "Mon3tr": "Touch(卫戍协议)",
    "可露希尔": "郁金香(卫戍协议)",
    "鸿雪": "Stormeye(卫戍协议)",
    "焰尾": "预备干员-先锋(卫戍协议)",
    "冻河": "Stormeye(卫戍协议)",
    "引星棘刺": "Misery(卫戍协议)",
    "烛煌": "预备干员-术师(卫戍协议)",
    "浊心斯卡蒂": "Raidian(卫戍协议)",
    "克莱门莎": "领主·Sharp",
    "耀骑士临光": "预备干员-近卫(卫戍协议)",
    "荒芜拉普兰德": "Pith(卫戍协议)",
    "酒神": "Raidian(卫戍协议)",
    "逻各斯": "Pith(卫戍协议)",
    "真言": "预备干员-术师(卫戍协议)",
    "妮芙": "预备干员-术师(卫戍协议)",
    "遥": "Raidian(卫戍协议)",
    "史尔特尔": "Sharp(卫戍协议)",
    "锏": "Sharp(卫戍协议)",
    "塔露拉": "Sharp(卫戍协议)",
    "夕": "Pith(卫戍协议)",
    "缪尔赛思": "郁金香(卫戍协议)",
    "蕾缪安": "Stormeye(卫戍协议)",
    "帕拉斯": "Mechanist(卫戍协议)",
}

MAJOR = ["炎", "萨尔贡", "维多利亚", "谢拉格", "阿戈尔", "叙拉古",
         "卡西米尔", "乌萨斯", "伊比利亚", "莱塔尼亚"]
MINOR = ["精准", "迅捷", "灵巧", "坚守", "助力", "远见", "奇迹", "投资人",
         "突袭", "不屈", "调和", "协防干员", "独行", "绝技", "聚合", "奥术"]

MAJOR_ORDER = {name: i for i, name in enumerate(MAJOR)}
MINOR_ORDER = {name: i for i, name in enumerate(MINOR)}

ACTIVATION = {name: 3 for name in MAJOR}
ACTIVATION.update({
    "精准": 2, "迅捷": 2, "灵巧": 2, "坚守": 2, "助力": 2,
    "远见": 2, "奇迹": 2, "投资人": 3, "突袭": 2, "不屈": 2,
    "调和": 1, "协防干员": 2, "独行": 1, "绝技": 2, "聚合": 2, "奥术": 2,
})

ROMAN = {1: "Ⅰ", 2: "Ⅱ", 3: "Ⅲ", 4: "Ⅳ", 5: "Ⅴ", 6: "Ⅵ"}

# Expected small-covenant roster sizes from the 盟约报告 page.
EXPECTED_MINOR_COUNTS = {
    "精准": 13, "迅捷": 14, "灵巧": 15, "坚守": 13, "助力": 9,
    "远见": 9, "奇迹": 11, "投资人": 5, "突袭": 10, "不屈": 10,
    "调和": 2, "协防干员": 9, "独行": 5, "绝技": 0, "聚合": 13, "奥术": 15,
}

# ---------------------------------------------------------------------------
# Validate data
# ---------------------------------------------------------------------------
assert len(ROWS) == 145, len(ROWS)
names = [r[1] for r in ROWS]
assert len(set(names)) == 145, [n for n in names if names.count(n) > 1]
assert len(PROTO) == 67, len(PROTO)
assert set(PROTO).issubset(set(names)), set(PROTO) - set(names)
assert len(set(PROTO.values())) == 13, sorted(set(PROTO.values()))
all_covs = set(MAJOR) | set(MINOR)
for _, name, covs, _ in ROWS:
    assert 1 <= len(covs) <= 3, (name, covs)
    assert all(c in all_covs for c in covs), (name, covs)
    assert len(set(covs)) == len(covs), (name, covs)

tier_counts = defaultdict(int)
for tier, _, _, _ in ROWS:
    tier_counts[tier] += 1
assert dict(sorted(tier_counts.items())) == {1: 20, 2: 24, 3: 27, 4: 27, 5: 26, 6: 21}

major_members = {c: [] for c in MAJOR}
minor_members = {c: [] for c in MINOR}
for idx, (tier, name, covs, note) in enumerate(ROWS):
    for c in covs:
        item = (tier, idx, name, note)
        if c in major_members:
            major_members[c].append(item)
        elif c in minor_members:
            minor_members[c].append(item)
        else:
            raise AssertionError(c)

expected_major = {c: 10 for c in MAJOR}
expected_major["叙拉古"] += 1
expected_major["乌萨斯"] += 1
assert {k: len(v) for k, v in major_members.items()} == expected_major, {k: len(v) for k, v in major_members.items()}
actual_minor = {k: len(v) for k, v in minor_members.items()}
assert actual_minor == EXPECTED_MINOR_COUNTS, actual_minor
assert sum(len(v) for v in major_members.values()) == 102
assert sum(len(v) for v in minor_members.values()) == 153
assert sum(1 for _, _, covs, _ in ROWS if not any(c in MAJOR for c in covs)) > 0

major_relation_counts = [sum(1 for c in covs if c in MAJOR) for _, _, covs, _ in ROWS]
minor_relation_counts = [sum(1 for c in covs if c in MINOR) for _, _, covs, _ in ROWS]


def tier_label(tier, note):
    label = ROMAN[tier]
    if note == "特殊支援单位":
        label += "（特殊）"
    return label


def fmt_members(items, include_tier=True):
    parts = []
    for tier, idx, name, note in sorted(items, key=lambda x: (x[0], x[1])):
        if include_tier:
            parts.append(f"{name}{tier_label(tier, note)}")
        else:
            parts.append(name)
    return "、".join(parts)


def join_no_empty(values):
    vals = [v for v in values if v]
    return "、".join(vals) if vals else "—"


# ---------------------------------------------------------------------------
# Markdown report
# ---------------------------------------------------------------------------
md = []
md.append("# 卫戍协议·规程｜全干员盟约提取")
md.append("")
md.append("> 口径：**大盟约 = 核心盟约**，**小盟约 = 附加盟约**。"
          "数据取自 PRTS 本期「规程·序列Ⅰ」的干员数据库与盟约报告（2026-12-14 获取；"
          "页面最后更新记录为 2026/12/02 1.0.1）；另含用户指定补充的可自带干员「弑君者」。")
md.append("")
md.append(f"- 参战记录：**{len(ROWS)}** 条（142 条预设/原型记录 + 2 条特殊支援单位 + 1 条可自带干员）；其中 **{len(PROTO)}** 条记录另配对了原型干员（原型与预设干员盟约相同），涉及 13 个原型干员名字")
md.append("- 除按用户指定补充的可自带干员「弑君者」外，其余自选编队额外加入的非预设 6★ 干员不在本表")
md.append(f"- 大盟约（核心）：**{len(MAJOR)}** 个，每个均为 3 人激活；预设数据每核心 10 名成员，计入弑君者后「叙拉古」「乌萨斯」各 11 名")
md.append(f"- 小盟约（附加）：**{len(MINOR)}** 个，其中「绝技」无固定所属干员")
md.append(f"- 盟约归属关系：大盟约 {sum(major_relation_counts)} 条 + 小盟约 {sum(minor_relation_counts)} 条 = **{sum(major_relation_counts) + sum(minor_relation_counts)}** 条")
md.append("")
md.append("## 一、大盟约（核心盟约）")
md.append("")
md.append("| 大盟约 | 激活人数 | 干员（按等阶） |")
md.append("| --- | ---: | --- |")
for c in MAJOR:
    md.append(f"| **{c}** | 3 | {fmt_members(major_members[c])} |")
md.append("")
md.append("## 二、小盟约（附加盟约）")
md.append("")
md.append("| 小盟约 | 激活人数 | 干员（按等阶） | 备注 |")
md.append("| --- | ---: | --- | --- |")
for c in MINOR:
    if c == "绝技":
        md.append("| **绝技** | 2 | — | 无固定所属干员；所有干员的精锐状态均可激活 |")
    elif c == "调和":
        md.append(f"| **调和** | 1 | {fmt_members(minor_members[c])} | 含特殊支援单位 |")
    elif c == "协防干员":
        md.append(f"| **协防干员** | 2 | {fmt_members(minor_members[c])} | 含特殊支援单位「“暴躁铁皮”」 |")
    else:
        md.append(f"| **{c}** | {ACTIVATION[c]} | {fmt_members(minor_members[c])} | |")
md.append("")
md.append("## 三、按干员速查（大/小盟约分开）")
md.append("")
md.append("| 等阶 | 干员 | 对应原型 | 大盟约（核心） | 小盟约（附加） | 备注 |")
md.append("| --- | --- | --- | --- | --- | --- |")
for tier, name, covs, note in ROWS:
    maj = [c for c in covs if c in MAJOR]
    mino = [c for c in covs if c in MINOR]
    notes = []
    if note:
        notes.append(note)
    if not maj:
        notes.append("无核心盟约")
    if not mino:
        notes.append("无附加盟约")
    md.append(f"| {tier_label(tier, note).replace('（特殊）', '')} | {name} | {PROTO.get(name, '—')} | {join_no_empty(maj)} | {join_no_empty(mino)} | {'；'.join(notes)} |")
md.append("")
md.append("## 四、预设—原型对照")
md.append("")
md.append("原型干员继承其对应预设干员的盟约与特质；下表为存在原型配对的 67 条记录。")
md.append("")
md.append("| 等阶 | 预设干员 | 对应原型 | 大盟约（核心） | 小盟约（附加） |")
md.append("| --- | --- | --- | --- | --- |")
for tier, name, covs, note in ROWS:
    if name not in PROTO:
        continue
    maj = [c for c in covs if c in MAJOR]
    mino = [c for c in covs if c in MINOR]
    md.append(f"| {tier_label(tier, note).replace('（特殊）', '')} | {name} | {PROTO[name]} | {join_no_empty(maj)} | {join_no_empty(mino)} |")
md.append("")
md.append("## 说明")
md.append("")
md.append("- 干员数据库含 **2 名特殊支援单位**：「盟约·辅助干员」（Ⅲ，调和）与「“暴躁铁皮”」（Ⅴ，协防干员），故 Ⅲ、Ⅴ 阶人数各含 1 名特殊单位。")
md.append("- 另按用户指定补充 **1 名可自带干员「弑君者」**（Ⅵ，叙拉古/乌萨斯双核心，无附加盟约）；其不在 PRTS 预设干员数据库中。")
md.append("- 67 条预设记录另有配对的 **原型干员**（共 13 个原型名字）；原型继承对应预设干员的盟约与特质，因此未在分组名单中重复计入，详见第四节。")
md.append("- **51 名干员没有大盟约**（只拥有附加盟约），另有 **22 名干员没有小盟约**（只拥有大盟约）；速查表中均以「—」表示。")
md.append("- 「阿米娅(医疗)」在干员数据库中显示为「阿米娅」，主页默认干员名单标为医疗形态；本表按医疗形态列名。")
md.append("- 除上述可自带干员「弑君者」外，其余自选编队的非预设 6★ 干员不在本表；按规则其只获得 1 个核心盟约（按实际阵营归属），若该核心盟约未载入则获得「协防干员」。")
md.append("- 来源：")
md.append("  - [卫戍协议·规程/PRTS盟约记录/干员数据库](https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/干员数据库)")
md.append("  - [卫戍协议·规程/PRTS盟约记录/盟约报告](https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/盟约报告)")
md.append("  - [卫戍协议·规程/更新记录](https://prts.wiki/w/卫戍协议·规程/更新记录)")
md.append("")
(OUT / "卫戍协议规程_全干员盟约.md").write_text("\n".join(md), encoding="utf-8")


# ---------------------------------------------------------------------------
# XLSX
# ---------------------------------------------------------------------------
xlsx_path = OUT / "卫戍协议规程_全干员盟约.xlsx"
wb = xlsxwriter.Workbook(str(xlsx_path))
wb.set_properties({
    "title": "卫戍协议·规程 全干员盟约",
    "subject": "大盟约（核心盟约）与小盟约（附加盟约）",
    "author": "整理自 PRTS",
    "comments": "PRTS 数据获取日期 2026-12-14；含用户指定补充的可自带干员「弑君者」（2026-12-15）；本期为规程·序列Ⅰ",
})

F_TITLE = wb.add_format({"bold": True, "font_size": 14, "font_color": "#163B36"})
F_HEADER = wb.add_format({
    "bold": True, "font_color": "#FFFFFF", "bg_color": "#12615A",
    "border": 1, "border_color": "#B7D6D1", "align": "center",
    "valign": "vcenter", "text_wrap": True,
})
F_CELL = wb.add_format({
    "border": 1, "border_color": "#D9E8E5", "valign": "vcenter",
    "text_wrap": True, "font_color": "#1F2D2B",
})
F_CENTER = wb.add_format({
    "border": 1, "border_color": "#D9E8E5", "valign": "vcenter",
    "align": "center", "font_color": "#1F2D2B",
})
F_MAJOR = wb.add_format({
    "border": 1, "border_color": "#D9E8E5", "valign": "vcenter",
    "text_wrap": True, "font_color": "#8A5200", "bg_color": "#FFF4E0",
})
F_MINOR = wb.add_format({
    "border": 1, "border_color": "#D9E8E5", "valign": "vcenter",
    "text_wrap": True, "font_color": "#0E5377", "bg_color": "#E9F6FC",
})
F_MUTED = wb.add_format({
    "border": 1, "border_color": "#D9E8E5", "valign": "vcenter",
    "text_wrap": True, "font_color": "#6B7B78",
})
F_LABEL = wb.add_format({"bold": True, "font_color": "#12615A", "bg_color": "#E8F3F1", "border": 1, "border_color": "#C9E2DD", "valign": "top", "text_wrap": True})
F_NOTE = wb.add_format({"text_wrap": True, "valign": "top", "font_color": "#334441"})
F_BIG = wb.add_format({"bold": True, "font_color": "#8A5200", "bg_color": "#FFF4E0", "border": 1, "border_color": "#E6D2AF", "align": "center", "valign": "vcenter", "text_wrap": True})
F_SMALLBK = wb.add_format({"bold": True, "font_color": "#0E5377", "bg_color": "#E9F6FC", "border": 1, "border_color": "#C9E2ED", "align": "center", "valign": "vcenter", "text_wrap": True})

# ---- Sheet: 总表 ----
ws = wb.add_worksheet("总表")
headers = ["序号", "等阶", "干员", "对应原型", "大盟约（核心）", "小盟约（附加）", "备注"]
ws.freeze_panes(1, 3)
ws.autofilter(0, 0, len(ROWS), len(headers) - 1)
for col, h in enumerate(headers):
    ws.write(0, col, h, F_HEADER)
ws.set_row(0, 30)
for i, (tier, name, covs, note) in enumerate(ROWS, start=1):
    maj = [c for c in covs if c in MAJOR]
    mino = [c for c in covs if c in MINOR]
    notes = []
    if note:
        notes.append(note)
    if not maj:
        notes.append("无核心盟约")
    if not mino:
        notes.append("无附加盟约")
    row = i
    ws.write(row, 0, i, F_CENTER)
    ws.write(row, 1, tier_label(tier, note).replace("（特殊）", ""), F_CENTER)
    ws.write(row, 2, name, F_CELL)
    ws.write(row, 3, PROTO.get(name, "—"), F_MUTED)
    ws.write(row, 4, join_no_empty(maj), F_MAJOR if maj else F_MUTED)
    ws.write(row, 5, join_no_empty(mino), F_MINOR if mino else F_MUTED)
    ws.write(row, 6, "；".join(notes), F_MUTED)
    ws.set_row(row, 20)
ws.set_column(0, 0, 8)
ws.set_column(1, 1, 7)
ws.set_column(2, 2, 19)
ws.set_column(3, 3, 26)
ws.set_column(4, 4, 30)
ws.set_column(5, 5, 34)
ws.set_column(6, 6, 21)

# ---- Sheet: 大盟约 ----
ws = wb.add_worksheet("大盟约")
headers = ["大盟约", "激活人数", "干员数", "盟约所属干员（按等阶）"]
ws.freeze_panes(1, 0)
ws.autofilter(0, 0, len(MAJOR), len(headers) - 1)
for col, h in enumerate(headers):
    ws.write(0, col, h, F_HEADER)
ws.set_row(0, 30)
for row, c in enumerate(MAJOR, start=1):
    ws.write(row, 0, c, F_BIG)
    ws.write(row, 1, 3, F_CENTER)
    ws.write(row, 2, len(major_members[c]), F_CENTER)
    ws.write(row, 3, fmt_members(major_members[c]), F_CELL)
    ws.set_row(row, 28)
ws.set_column(0, 0, 14)
ws.set_column(1, 2, 11)
ws.set_column(3, 3, 110)

# ---- Sheet: 小盟约 ----
ws = wb.add_worksheet("小盟约")
headers = ["小盟约", "激活人数", "干员数", "盟约所属干员（按等阶）", "备注"]
ws.freeze_panes(1, 0)
ws.autofilter(0, 0, len(MINOR), len(headers) - 1)
for col, h in enumerate(headers):
    ws.write(0, col, h, F_HEADER)
ws.set_row(0, 30)
for row, c in enumerate(MINOR, start=1):
    ws.write(row, 0, c, F_SMALLBK)
    ws.write(row, 1, ACTIVATION[c], F_CENTER)
    ws.write(row, 2, len(minor_members[c]), F_CENTER)
    if c == "绝技":
        ws.write(row, 3, "—", F_MUTED)
        ws.write(row, 4, "无固定所属干员；所有干员的精锐状态均可激活（同名可重复计数）", F_MUTED)
    else:
        ws.write(row, 3, fmt_members(minor_members[c]), F_CELL)
        if c == "调和":
            ws.write(row, 4, "含特殊支援单位「盟约·辅助干员」", F_MUTED)
        elif c == "协防干员":
            ws.write(row, 4, "含特殊支援单位「“暴躁铁皮”」", F_MUTED)
        else:
            ws.write(row, 4, "", F_MUTED)
    ws.set_row(row, 28)
ws.set_column(0, 0, 14)
ws.set_column(1, 2, 11)
ws.set_column(3, 3, 110)
ws.set_column(4, 4, 35)

# ---- Sheet: 盟约明细 ----
ws = wb.add_worksheet("盟约明细")
headers = ["序号", "盟约类别", "盟约", "激活人数", "等阶", "干员"]
ws.freeze_panes(1, 0)
rows_detail = []
for c in MAJOR:
    for tier, idx, name, note in sorted(major_members[c], key=lambda x: (x[0], x[1])):
        rows_detail.append(("大（核心）", c, 3, tier, name, note))
for c in MINOR:
    for tier, idx, name, note in sorted(minor_members[c], key=lambda x: (x[0], x[1])):
        rows_detail.append(("小（附加）", c, ACTIVATION[c], tier, name, note))
ws.autofilter(0, 0, len(rows_detail), len(headers) - 1)
for col, h in enumerate(headers):
    ws.write(0, col, h, F_HEADER)
ws.set_row(0, 30)
for row, (kind, c, act, tier, name, note) in enumerate(rows_detail, start=1):
    ws.write(row, 0, row, F_CENTER)
    ws.write(row, 1, kind, F_BIG if kind.startswith("大") else F_SMALLBK)
    ws.write(row, 2, c, F_CELL)
    ws.write(row, 3, act, F_CENTER)
    ws.write(row, 4, tier_label(tier, note).replace("（特殊）", ""), F_CENTER)
    ws.write(row, 5, name, F_CELL)
    ws.set_row(row, 19)
ws.set_column(0, 0, 8)
ws.set_column(1, 1, 13)
ws.set_column(2, 2, 14)
ws.set_column(3, 3, 10)
ws.set_column(4, 4, 7)
ws.set_column(5, 5, 20)

# ---- Sheet: 原型对照 ----
ws = wb.add_worksheet("原型对照")
headers = ["序号", "等阶", "预设干员", "对应原型干员", "大盟约（核心）", "小盟约（附加）"]
ws.freeze_panes(1, 0)
proto_rows = [
    (tier, name, covs, note)
    for tier, name, covs, note in ROWS
    if name in PROTO
]
ws.autofilter(0, 0, len(proto_rows), len(headers) - 1)
for col, h in enumerate(headers):
    ws.write(0, col, h, F_HEADER)
ws.set_row(0, 30)
for row, (tier, name, covs, note) in enumerate(proto_rows, start=1):
    maj = [c for c in covs if c in MAJOR]
    mino = [c for c in covs if c in MINOR]
    ws.write(row, 0, row, F_CENTER)
    ws.write(row, 1, tier_label(tier, note).replace("（特殊）", ""), F_CENTER)
    ws.write(row, 2, name, F_CELL)
    ws.write(row, 3, PROTO[name], F_CELL)
    ws.write(row, 4, join_no_empty(maj), F_MAJOR if maj else F_MUTED)
    ws.write(row, 5, join_no_empty(mino), F_MINOR if mino else F_MUTED)
    ws.set_row(row, 20)
ws.set_column(0, 0, 8)
ws.set_column(1, 1, 7)
ws.set_column(2, 2, 19)
ws.set_column(3, 3, 29)
ws.set_column(4, 4, 30)
ws.set_column(5, 5, 34)

# ---- Sheet: 说明 ----
ws = wb.add_worksheet("说明")
ws.hide_gridlines(2)
ws.set_column(0, 0, 22)
ws.set_column(1, 1, 110)
ws.write(0, 0, "卫戍协议·规程｜全干员盟约", F_TITLE)
notes = [
    ("数据口径", "本期为「卫戍协议·规程」序列Ⅰ。大盟约＝官方「核心盟约」，小盟约＝官方「附加盟约」。"),
    ("干员范围", "PRTS 干员数据库中的 142 条预设/原型记录 + 2 条特殊支援单位，另加用户指定补充的 1 条可自带干员「弑君者」，共 145 条参战记录。含「盟约·辅助干员」「“暴躁铁皮”」与「弑君者」。"),
    ("不含范围", "除按用户指定补充的「弑君者」外，其余自选编队额外加入的非预设 6★ 干员不在本表；按规则其只获得 1 个核心盟约（按实际阵营归属），若核心盟约未载入则获得「协防干员」。"),
    ("数量统计", "参战记录 145 条；核心盟约 10 个（每个 3 人激活；预设数据每核心 10 人，计入弑君者后「叙拉古」「乌萨斯」各 11 人）；附加盟约 16 个；归属关系 255 条（核心 102 + 附加 153）。"),
    ("原型干员", "145 条记录中，67 条另有配对的「原型干员」，涉及 13 个原型名字（Pith、Sharp、Stormeye、Misery、Mechanist、Raidian、Touch、领主·Sharp、郁金香、预备干员-先锋/近卫/术师/重装）。原型干员继承对应预设干员的盟约与特质，未在分组名单中重复计数；详见「原型对照」表。"),
    ("绝技", "无固定所属干员；由在场精锐干员激活（2 名精锐激活第一档，5 名激活第二档；同名可重复计数）。"),
    ("等阶与特殊单位", "Ⅲ阶的「盟约·辅助干员」（调和）与Ⅴ阶的「“暴躁铁皮”」（协防干员）为特殊支援单位；Ⅵ阶另有可自带干员「弑君者」（叙拉古/乌萨斯双核心，无附加盟约，不属于 PRTS 预设数据库）。"),
    ("有无缺失", "51 名干员没有大盟约（只拥有附加盟约，如灰喉、杰克、锡人、星极、山、W、Mon3tr、可露希尔等）；22 名干员没有小盟约（只拥有大盟约，如慕斯、深靛、黑键、酒神、锏、弑君者等）。总表对应列以「—」表示，可直接筛选。"),
    ("阿米娅", "干员数据库写为「阿米娅」，主页干员名单为「阿米娅(医疗)」；本表按医疗形态列名。"),
    ("版本与日期", "PRTS 数据获取：2026-12-14；可自带干员「弑君者」按用户资料于 2026-12-15 补充。更新记录最新一条：2026/12/02「调整 1.0.1」。"),
    ("来源", "PRTS：卫戍协议·规程/PRTS盟约记录/干员数据库；盟约报告；更新记录；另含用户补充的弑君者。"),
]
for r, (label, text) in enumerate(notes, start=2):
    ws.write(r, 0, label, F_LABEL)
    ws.write(r, 1, text, F_NOTE)
    ws.set_row(r, 36 if len(text) > 60 else 26)
ws.write_url(13, 0, "https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/干员数据库", F_NOTE, "干员数据库")
ws.write_url(13, 1, "https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/盟约报告", F_NOTE, "盟约报告")
ws.write_url(14, 0, "https://prts.wiki/w/卫戍协议·规程/更新记录", F_NOTE, "更新记录")
ws.write(14, 1, "注：链接来自 PRTS，内容可能随版本继续更新。", F_NOTE)

wb.close()

# Also write a compact JSON for reuse.
payload = {
    "source": {
        "database": "https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/干员数据库",
        "report": "https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录/盟约报告",
        "update_log": "https://prts.wiki/w/卫戍协议·规程/更新记录",
        "retrieved": "2026-12-14",
        "latest_update": "2026/12/02 调整 1.0.1",
        "supplement": "含用户指定补充的可自带干员「弑君者」（叙拉古/乌萨斯双核心，无附加盟约，2026-12-15）；除该例外外的自选编队干员未收录。",
    },
    "categories": {"major": MAJOR, "minor": MINOR},
    "activation": ACTIVATION,
    "operators": [
        {
            "tier": tier,
            "name": name,
            "prototype": PROTO.get(name),
            "major": [c for c in covs if c in MAJOR],
            "minor": [c for c in covs if c in MINOR],
            "note": note,
        }
        for tier, name, covs, note in ROWS
    ],
    "counts": {
        "operators": len(ROWS),
        "major_covenants": len(MAJOR),
        "minor_covenants": len(MINOR),
        "major_relations": sum(major_relation_counts),
        "minor_relations": sum(minor_relation_counts),
        "tier_counts": dict(sorted(tier_counts.items())),
        "minor_member_counts": actual_minor,
        "prototype_pairs": len(PROTO),
        "distinct_prototype_names": len(set(PROTO.values())),
    },
}
(OUT / "卫戍协议规程_全干员盟约.json").write_text(
    json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
)

print("OK")
print("operators:", len(ROWS))
print("tier counts:", dict(sorted(tier_counts.items())))
print("major relations:", sum(major_relation_counts), "minor relations:", sum(minor_relation_counts))
print("minor member counts:", actual_minor)
print("xlsx:", xlsx_path)
