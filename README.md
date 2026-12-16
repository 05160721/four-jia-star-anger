# 卫戍协议·规程 ban 位模拟器

[![在线试玩](https://img.shields.io/badge/在线试玩-GitHub%20Pages-6fe8cf?style=flat-square)](https://05160721.github.io/four-jia-star-anger/)
[![License: MIT](https://img.shields.io/badge/license-MIT-ffd27a?style=flat-square)](LICENSE)

**把 5 + 5 禁用位，变成一套可以计算的最优阵容。**

单文件离线网页工具，面向《明日方舟》卫戍协议·规程的 ban 位与配队规划：支持 145 条干员记录、机械队 / 人工队双规划器、0–8 颗转职球、任意盟约占位和「⭐😡指数排行榜」。

> **在线试玩**：<https://05160721.github.io/four-jia-star-anger/>  
> **GitHub 仓库**：<https://github.com/05160721/four-jia-star-anger>  
> **下载单文件**：<https://github.com/05160721/four-jia-star-anger/releases/download/v1.2.0/ban-simulator.html>（[Release 页面](https://github.com/05160721/four-jia-star-anger/releases/tag/v1.2.0)）

![模拟器总览](assets/overview.png)

## 宣传视频

[![宣传视频](assets/promo-poster.png)](assets/promo.mp4)

40 秒 · 1920×1080 · 原创配乐 · [播放 / 下载](assets/promo.mp4)

## 功能一览

- **5 核心 + 5 附加 ban 位**：实时反显未禁干员、禁用干员和完整可用池。
- **机械队规划**：魔王 + 暴躁铁皮 + 6 名自选干员，自动分配暴躁装备、备选栏转职球、成本阈值和推荐球数；备选栏不会重复暴躁铁皮已装备的转职装备。
- **装备阶数与获取勾选**：暴躁铁皮装备槽和装备备选栏每件装备都会标注阶数（如「2阶」；维多利亚的维式重锤系列显示「1–6阶」），旁边有「已拿到」勾选框；勾选状态按当前 ban 位保存在本机。
- **人工队规划**：魔王 + 7 名自选干员，所有干员 2 个装备槽，0–8 球，默认 0 球；不启用暴躁铁皮策略，所有转职装备直接进入备选栏。
- **任意盟约占位**：当一个位置只是为了补一个盟约、且该干员不带装备时，不再伪装成某个具体干员，直接显示「叙拉古」并标注「任意叙拉古人即可」。实际可选任意当前可用的叙拉古干员，预算按该盟约最低价计入。
- **⭐😡指数排行榜**：机械队榜 + 人工队榜双榜，基于全部 **116,424** 个合法 5+5 ban 位组合等权统计。
- **双榜口径可切换**：人工队榜按 0 球、无转职装备、不计购入成本的口径计算；只补一个盟约的席位，概率按所有可用该盟约干员分摊。
- **单文件离线**：最终交付就是一个 HTML；不依赖服务器、数据库或网络。
- **移动端适配**：390px 宽度下无横向溢出。

## 截图

### 机械队

![机械队](assets/mechanical.png)

### 人工队与任意盟约占位

![人工队](assets/manual-wildcard.png)

### ⭐😡指数排行榜 · 人工队

![人工队指数排行榜](assets/ranking-manual.png)

## 快速开始

1. 打开 [index.html](index.html)（或发布版的 `卫戍协议规程_ban位模拟器.html`）。
2. 在左侧勾满 5 个核心盟约与 5 个附加盟约。
3. 在右侧切换「本局反显 / 机械队 / 人工队 / ⭐😡指数排行榜」。
4. 机械队和人工队可直接调整默认携带开关、转职球数量；排行榜可切换机械队榜 / 人工队榜。

不需要安装依赖，不需要启动本地服务。

## 规划口径

### 干员与数据

- 145 条参战记录：142 条预设 / 原型记录、2 条特殊支援单位、1 条按需求补充的可自带干员「弑君者」。
- 10 个核心盟约（3 人激活），16 个附加盟约；其中 5 个附加盟约不进入禁用池。
- 取数时间：2026-12-14 左右；数据源与免责声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 装备阶数按当前规程装备数据整理；「维式重锤（任一）」包含 1–6 阶各重锤变体，界面会显示为「1–6阶」。

### 机械队

- 魔王（调和 +1）+ 暴躁铁皮（基础【协防干员】+1、6 装备槽）+ 6 名自选干员。
- 暴躁自用球 1 颗，其余追求转职球进入备选栏；转职球总数 1–8 颗。
- 暴躁转职池为 10 核心 + 精准 / 迅捷 / 灵巧 / 聚合 / 奥术。
- 暴躁铁皮装备栏与备选栏不会选择同一种转职装备；如果该装备由暴躁携带，备选栏会避开它，避免出现「暴躁 1 件 + 备选 2 件」共 3 件的需求。未被暴躁携带的同种装备最多给两名队友各一件。
- 预算：**其余六人 + 转职球 ≤ 30 金**；魔王与暴躁固定位、装备本身的额外价格不计入。每颗球 3 金。
- 先最大化可计分盟约总数，再按「灵巧 → 核心 → 其他」比较；同分优先总球数更少。

### 人工队

- 魔王（调和 +1）+ 7 名自选干员；不启用暴躁铁皮策略。
- 魔王和 7 名自选干员都只有 2 个装备槽：最多 1 颗转职球 + 1 件转职装备。
- 转职球默认 0 颗，可调 0–8 颗；所有转职装备都直接写入备选栏。
- 默认携带开关：华法琳 / 阿米娅 / 凛御银灰，初始关闭；被 ban 时开关禁用并保持关闭。
- 预算：**七人 + 转职球 ≤ 30 金**；魔王固定位与装备本身的额外价格不计入。每颗球 3 金。

### 任意盟约占位

当某个自选位满足下面三个条件时，会被泛化为盟约占位：

1. 该干员唯一必需的贡献是把一个盟约补到激活；
2. 该干员不带任何转职装备；
3. 该干员不是被默认携带开关强制上阵的干员。

显示方式为「叙拉古」+「任意叙拉古人即可」，成本按当前可用该盟约干员的最低价计入预算。若该位还承担装备或多条必需盟约，仍显示具体干员，避免给出无法照搬的方案。

### ⭐😡指数排行榜

- **机械队榜**：沿用改版前的单球 + 5 件暴躁转职装备口径，携带开关全关，魔王以 100% 计入；结果由 `compute_ironhide_probability.mjs` 生成。
- **人工队榜**：全量 116,424 个 ban 位，0 球、无转职装备、不计购入成本，魔王以 100% 计入；只补一个盟约的席位概率会分摊给当前所有可用该盟约干员。结果由 `compute_manual_probability.mjs` 生成。
- 人工队榜的榜单概率与规划器的「任意盟约占位」规则一致。

## 开发

### 构建单文件 HTML

依赖 Python 3：

```powershell
python ban-simulator/build_ban_simulator.py
```

会同时生成：

- `卫戍协议规程_ban位模拟器.html`
- `index.html`（同名内容，供 GitHub Pages / 直接双击使用）

### 重算排行榜

机械队榜和人工队榜都是全量枚举计算，耗时较长：

```powershell
# 机械队榜
$env:PROB_WORKERS = 12
node ban-simulator/compute_ironhide_probability.mjs

# 人工队榜
$env:PROB_WORKERS = 12
node ban-simulator/compute_manual_probability.mjs
```

### 回归测试

测试使用 Chrome DevTools Protocol，需要先启动带 9226 调试端口的 Chrome，再运行脚本：

```powershell
chrome --headless=new --disable-gpu --remote-debugging-port=9226 about:blank

node ban-simulator/cdp_test.mjs
node ban-simulator/cdp_manual_test.mjs
node ban-simulator/cdp_planner_test.mjs
node ban-simulator/cdp_ball_test.mjs
node ban-simulator/cdp_probability_test.mjs
node ban-simulator/cdp_wildcard_test.mjs
```

测试会读取仓库根目录的 HTML 和数据；可用环境变量 `CDP_PORT` 与 `SIM_FILE_URL` 覆盖默认值。Chrome 端口、HTML 路径等由 `ban-simulator/test_config.mjs` 统一管理。

### 重建宣传视频

宣传片工程在 `promo-video/`，使用 Remotion 4：

```powershell
cd promo-video
npm install
npm run render
```

配乐由 `python generate_music.py` 原创合成；想要调整配乐，重新生成后再渲染即可。预览工程可使用 `npm run studio`。

### 目录结构

```text
.
├─ index.html                       # 可直接打开的单文件
├─ 卫戍协议规程_ban位模拟器.html      # 同名交付文件
├─ 卫戍协议规程_全干员盟约.json/.md/.xlsx
├─ build_covenants.py               # 盟约表生成脚本
├─ ban-simulator/
│  ├─ ban_sim_template.html         # 页面模板
│  ├─ ban_sim_styles.css            # 样式
│  ├─ ban_sim_app.js                # 求解器与界面逻辑
│  ├─ build_ban_simulator.py        # 单文件打包
│  ├─ avatar-source/                # 干员头像源图
│  ├─ avatar-data.json              # 内嵌头像数据
│  ├─ ironhide-probability-data.json
│  ├─ manual-probability-data.json
│  ├─ compute_*.mjs                 # 排行榜全量计算
│  └─ cdp_*_test.mjs                # CDP 回归测试
├─ assets/                          # README 与发布用截图/宣传片
│  ├─ promo.mp4                     # 40 秒 1080p 宣传视频
│  └─ promo-poster.png
├─ promo-video/                     # Remotion 宣传片工程
│  ├─ src/                          # 视频分镜与动画
│  ├─ public/                       # 视频素材与原创配乐
│  └─ generate_music.py             # 配乐生成脚本
├─ README.md
├─ LICENSE
└─ THIRD_PARTY_NOTICES.md
```

## 声明

- 本项目是非官方、非商业的同人工具，与 Hypergryph、Studio Montagne 或 PRTS Wiki 没有关联。
- 游戏名称、干员名、头像、盟约名称及衍生数据的权利归各自权利人所有；本项目只在同人工具范围内使用。
- 本项目源码使用 MIT 许可；游戏素材不适用 MIT 许可。详见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

---

## English summary

An offline, single-file ban-slot simulator for *Arknights: Stronghold Protocol*. It supports the 5+5 ban phase, mechanical-team and artificial-team planners, 0–8 transfer balls, wildcard covenant placeholders, and two fully enumerated ranking pages. Open `index.html` directly in a browser; no server or network connection is required. A 40-second 1080p promo video with an original synthesized soundtrack is available in `assets/promo.mp4`. Code is MIT-licensed; game assets remain the property of their respective rights holders.
