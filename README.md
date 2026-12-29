# omnifj 的代码地貌

> 把每一天，垒成一片地貌。

禾明（[omnifj](https://github.com/omnifj)）的 GitHub 代码热力图。基于 [jasonlong/isometric-contributions](https://github.com/jasonlong/isometric-contributions) 的等距像素渲染思路，重新实现为一个独立、响应式、可交互的个人数据观察站。

![omnifj 的代码地貌 — 桌面端首屏](docs/preview-desktop.png)

## 数据速览

| 范围 | 贡献次数 | 活跃天数 | 最长连续 | 单日峰值 |
| --- | ---: | ---: | ---: | ---: |
| 近一年（2025.12.28 — 2026.12.29） | 329 | 127 | 12 天 | 24 次 · 2026.06.16 |
| 2026 | 328 | 126 | 12 天 | 24 次 · 2026.06.16 |
| 2025 | 187 | 136 | 34 天 | 9 次 · 2025.05.05 |
| 2024 | 268 | 196 | 111 天 | 4 次 · 2024.10.16 |

数据快照：**2026-12-29**（Asia/Shanghai）。数据全部来自 GitHub 公开页面与公开 API，页面运行时为纯静态，不需要 Token，也不加载任何第三方脚本或字体。

## 亮点

- **等距像素热力图**：Canvas 2D 逐像素绘制 53 周 × 7 天。每一根像素柱是一天，颜色由绝对贡献次数决定（0 / 1–2 / 3–5 / 6–11 / 12+ 五档）。
- **真的可以转着看**：拖拽旋转与俯仰、悬停让遮挡柱体渐隐、点击固定某一天、方向键按周/逐日探索、`Home` / `End` 跳到首尾、`Esc` 取消；带轻微惯性滑动与 `prefers-reduced-motion` 降级。
- **视图工具**：对数高度、压平、重置；`近一年 / 2026 / 2025 / 2024` 四个范围即时切换，柱高统一按 2024–2026 峰值 24 归一化，因此 2024 的“长而平”和 2026 的“脉冲”可以直接比较。
- **连动的数据叙事**：
  - 年度读数四张卡：贡献、活跃天数、最长连续、单日峰值，切换范围时数字滚动更新；
  - 月度分布：像素砖块柱状图，悬停预览、点选固定，按当前视图峰值月归一化；
  - 一周节奏：周一至周日的分布、最活跃日与“观测手记”；
  - 年度档案：2024 长跑、2025 蓄力、2026 脉冲，点击年份卡片回到地貌并切换视图；
  - 仓库坐标：最近活跃的 6 个非 fork 仓库，以及语言分布、关注数据与 GitHub 入口。
- **编辑感视觉**：暖纸色、松林绿与杏橙；中文标题用思源宋体 Black，数字用 Instrument Serif，标签用 JetBrains Mono；首屏大标题 + 深色等距地貌面板。
- **自托管字体**：仅抽取页面实际用到的 431 个字符，按 `unicode-range` 分片，共约 340 KB；无 Google Fonts / CDN 运行时依赖。
- **无障碍与响应式**：语义化地标、跳转链接、`aria-live` 读数、键盘可操作的图表与月份柱；移动端触控选中、防横向溢出；`prefers-reduced-motion` 下关闭入场与数字滚动动画。桌面端 axe-core（WCAG 2 A/AA）自动审计 0 项违规。

![omnifj 的代码地貌 — 移动端](docs/preview-mobile.png)

## 快速开始

需要 **Node.js 22+**。

```bash
npm install
npm run dev        # 本地开发，默认 http://localhost:5173
npm run build      # 生产构建到 dist/
npm run preview    # 预览 dist/
npm test           # 统计与渲染相关单元测试（node:test）
npm run check      # test + build
```

构建使用相对路径（`base: './'`），`dist/` 可直接部署到 GitHub Pages 项目站点、任意子目录或静态托管服务。

## 数据与同步

- `src/data/contributions.json`：`近一年` 与 `2024 / 2025 / 2026` 三个自然年的逐日贡献。来源是 GitHub 个人主页公开贡献日历 `https://github.com/users/omnifj/contributions`（年度使用 `?from=YYYY-01-01&to=YYYY-12-31`）。
- `src/data/repos.json`：公开仓库元数据，来自 GitHub REST API `GET /users/omnifj/repos`。
- `src/assets/avatar.jpg`：公开 GitHub 头像。

更新数据：

```bash
npm run sync
```

同步脚本会：

1. 抓取近一年、2024、2025、2026 的贡献日历，校验日期连续性并写入 JSON；
2. 抓取仓库信息（过滤掉 fork）、公开资料与头像；
3. 输出各范围的贡献总数与控制台日志。

统计口径：

- 日期全部按 **UTC 自然日** 处理，避免访客时区造成错位；
- “近一年”是抓取当下向前滚动 367 天（53 周）；年度视图按自然年；
- 颜色分级按绝对贡献次数，不随年份变化；
- 柱高统一按 2024–2026 的最大单日贡献 24 次归一化；对数模式仅改变高度映射，不改变颜色与数值；
- 月度砖块高度按当前视图的最活跃月份归一化；
- GitHub 贡献日历显示哪些贡献（例如私有贡献是否计数）由 GitHub 账号设置决定，本项目只读取页面公开呈现的数据。

> 2026 年视图包含 12 月 30、31 日两个尚未到来的占位日（计为 0），与 GitHub 年度日历一致；2023.12.15 是账号的第一笔贡献，未计入 2024–2026 的 783 次合计。

## 交互说明

| 区域 | 操作 |
| --- | --- |
| 等距地貌图 | 拖拽旋转/俯仰；悬停查看日期、次数与档位；点击固定/取消；`←` `→` 按周、`↑` `↓` 逐日；`Home` / `End` 首尾；`Esc` 取消 |
| 图表面板 | 右上切换 `近一年 / 2026 / 2025 / 2024`；“对数”“压平”“重置”改变视角与高度 |
| 年度读数 | 随范围切换更新，数字平滑滚动；卡片附同比徽标 |
| 月度分布 | 悬停或聚焦预览月份，点选固定，`Esc` 取消；再点一次已选月份取消 |
| 年度档案 | 点击年份卡片 → 切到该年地貌并滚动到图表；当前年份卡片以深色高亮 |
| 仓库坐标 | 每个仓库与“查看全部”均跳转 GitHub |

## 项目结构

```text
.
├─ index.html                  # 页面语义结构与文案
├─ public/
│  ├─ favicon.svg              # 等距叠层方块标识
│  └─ og-image.jpg             # 社交分享图
├─ scripts/
│  ├─ sync-contributions.mjs   # GitHub 数据同步（npm run sync）
│  └─ fetch-fonts.mjs          # 字体下载与中文子集化（npm run fetch:fonts）
├─ src/
│  ├─ main.js                  # 入口：视图状态、标签、滚动导航
│  ├─ data.js                  # 数据视图、同比、年度档案与推荐仓库
│  ├─ analytics.js             # 读数、月度/星期图表、档案与仓库渲染
│  ├─ terrain.js               # 热力图交互控制器（悬停、拖拽、键盘、工具）
│  ├─ lib/
│  │  ├─ stats.js              # 纯函数：统计、日期、档位、高度与月度刻度
│  │  └─ terrain-renderer.js   # 等距像素 Canvas 渲染器
│  ├─ assets/                  # 头像与字体子集（含 fonts.generated.css）
│  ├─ data/                    # 同步生成的 JSON 快照
│  └─ style.css                # 设计系统、版式与响应式
├─ tests/stats.test.js         # 12 项单元测试（含真实数据核对）
├─ THIRD_PARTY_NOTICES.md      # 参考项目与字体许可
└─ vite.config.js
```

## 自定义与复用

这是一个围绕 `omnifj` 定制的站点；如果想改成自己的：

1. fork 本仓库，修改 `scripts/sync-contributions.mjs` 顶部的 `LOGIN` 与 `YEARS`；
2. 运行 `npm run sync`，再按需更新 `index.html` 中的姓名、介绍、仓库列表与 SEO 文案；`src/data.js` 顶部的 `FEATURED_REPO_NAMES` 控制“仓库坐标”展示的仓库；
3. 运行 `npm run fetch:fonts`，自动按新文案重新子集化字体（会读取 `index.html` 与 `src/**/*.js` 中出现的所有非 ASCII 字符）；
4. 配色与字体变量集中在 `src/style.css` 顶部的 `:root`。

> 修改文案后请重新运行 `npm run fetch:fonts`，否则新出现的汉字可能回退到系统中文字体。同步脚本按当前日期抓取“近一年”，年度档案目前固定为 2024–2026；跨年后可按需调整。

## 脚本

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器 |
| `npm run build` | 构建生产版本到 `dist/` |
| `npm run preview` | 预览生产构建 |
| `npm run sync` | 重新抓取 GitHub 贡献日历、仓库与头像 |
| `npm run fetch:fonts` | 重新生成自托管字体子集与 `fonts.generated.css` |
| `npm test` | 运行 `node:test` 单元测试 |
| `npm run check` | 测试 + 构建 |

## 实现与致谢

- **等距渲染**：参考 [jasonlong/isometric-contributions](https://github.com/jasonlong/isometric-contributions) 的 `src/renderer.js` 与 `src/chart.js`（MIT，Copyright © 2014 Jason Long）。本项目的 `terrain-renderer.js` 沿用其逐像素等距投影、像素级命中测试与遮挡渐隐思路，并改写为：响应式高 DPI 画布、透明叠加于自定义舞台、鼠标悬停/点击固定/键盘逐日、活动柱最后绘制、跨年共享高度标尺、五档绝对计数配色。`terrain.js` 的交互、惯性、视图工具栏与整站视觉/数据叙事均为本项目新增。
- **字体**（均通过 Google Fonts 获取并本地子集化，遵循 SIL Open Font License 1.1）：
  - Instrument Serif — © 2022 The Instrument Serif Project Authors
  - Noto Serif SC / Noto Sans SC — © 2014–2024 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'
  - Space Grotesk — © 2018 The Space Grotesk Project Authors
  - JetBrains Mono — © 2020 The JetBrains Mono Project Authors
- 数据集：GitHub 贡献日历与 GitHub REST API；所有数据与头像版权归其原作者所有。
- 完整许可文本与说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可

本项目代码以 [MIT License](LICENSE) 开源，Copyright © 2026 omnifj。第三方组件与字体的许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
