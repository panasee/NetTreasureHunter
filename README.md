# Internet Treasure Hunter · 互联网寻宝

**[在线探索 ↗](https://panasee.github.io/NetTreasureHunter/)** · 无需登录。收藏和足迹留在浏览器，GitHub Pages 会为安全目的记录访客 IP。[托管说明](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection)

AI 辅助发现、整理和核查。每条资源标明核查范围，第三方内容权利归各自权利人。链接失效、内容纠错或权利问题请通过 [Issues](https://github.com/panasee/NetTreasureHunter/issues) 反馈，请勿公开个人信息。

没有搜索词也能出发。从一张日本井盖图鉴、一块公交点阵牌或一段会分岔的小说开始，看看是谁做的、为什么有趣、哪一步已经验证，再沿另一条线索走下去。

**第 3 期 · 2026-12-26**　累计登记 400 条 · 尝试核查 194 条 · 135 条读到实质内容 · 70 条精选 · 14 项有实际操作或动态呈现记录。其余 56 条精选注明未实测。另有 134 条线索在独立队列等待复核。

第一次打开，试试 **宝藏地图 → 把手机相册变成分支故事 → 只许蛙鸣的池塘**。按上一站，换一条路去找玛德琳。想从街头开始，就点 **新到 → 墙上那张脸在想什么 → 宝藏地图**，沿着来源回到井盖图鉴。

## 现在开始

**推荐在 Windows 双击 [start.cmd](start.cmd)**。它用本机 Python 重新构建并在默认浏览器打开 [本机阅读器](http://127.0.0.1:18743/)。使用时保留命令窗口，结束按 Ctrl+C。无后台常驻、定时任务、云端账号或付费 API。若该端口已被占用，程序会报错，请先检查是否已打开阅读器。

也可以直接打开 [build/index.html](build/index.html)。这个单文件包含全部精选文字、索引、插图和交互，离线可读，原站仍需联网。build 已被 Git 忽略，从源码重新取得项目时请先构建。

1. 按 **随机发现**，先读具体玩法与核验范围，再选择是否前往原站。
2. 选择 **新到**、**优先体验**、**意外发现** 或 **仅看实测**。按 / 搜索中英文，点标签，或者按语言、类型、分类和路线组合筛选。随机只从当前结果中抽取。
3. 从详情打开 **宝藏地图**，实线可查原站依据，虚线为编辑联想或主题路线。点分支继续，点站名、左右箭头回退或前进。地图可跨出筛选，关闭后原条件保留。当前路线仅保留至刷新、重抽或从列表另选起点。**今日发现**每天提供 3 条不同路线。
4. 点击书签收藏。**足迹**只记录点击“前往原站”的时间，不等于已加载或完成体验。
5. 详情里点 **有惊喜** 或 **值得再访**，打开 **今日发现** 看选取理由。也可以标记 **早就知道**、**稍后体验** 或 **不感兴趣**。在顶栏 **标记** 里找到作品，再点同一项即可撤销。不感兴趣的项目仍可主动搜索。

**个性化** 默认开启，只改变今日发现的选取。没有明确反馈时保持原轮换。开关在今日发现页，关闭后仍尊重隐藏。标记、收藏、足迹和开关均留在当前浏览器。网站不会把收藏或点击自动推断为喜欢。[了解规则和测试](docs/preferences.md)

**备份**　请固定使用同一浏览器、同一启动方式。文件版和本机地址的记录分开，移动文件、无痕浏览或清浏览器数据都可能使收藏不可用。右上角数据图标可导出 JSON，在新位置选择“合并备份”。兼容旧版备份。标记逐项取最近操作，个性化开关保留本机设置。合并取收藏并集，旧备份可能恢复取消过的收藏。不要同时在多个窗口编辑。

## 构建与复查

Python 3.10+，仅标准库。Windows 启动器优先使用本机 ProgramData 下的 Miniconda 解释器，其他环境用 PATH 的 python。Node 仅用于前端逻辑测试。

```powershell
python -B -X utf8 build.py
python -B -X utf8 build.py --serve --open
```

可选导出一个新 SQLite 快照，目标文件不能已存在。快照只有目录和证据，不含浏览器个人记录。

```powershell
python -B -X utf8 build.py --export "$env:TEMP\treasure-01.sqlite"
python -B -X utf8 -m unittest discover -s tests -v
node --test tests/library.test.js
```

## 从结果到依据

|想看什么|入口|
|---|---|
|8 项新到、15 项优先体验、5 项意外发现和其余精选|[精选图册](docs/treasures.md) · [精选 JSON](data/catalog/resources.json)|
|产品设计、20 个起点、准入和评价|[产品与筛选](docs/product.md) · [原始首轮构想](docs/first-milestone.md)|
|同类产品、学术文献、长尾发现策略|[研究综述与资料链接](docs/research.md)|
|七种发现方法的实测结果与局限|[首轮实验](docs/experiment.md) · [首轮统计](docs/first-counts.md) · [累计复算](docs/counts.md)|
|手动增量发现、第二期核查和测试|[实验与验收](docs/round2.md) · 采集记录和待核查页仅在本地生成|
|沿作者和作品继续探索、关系依据与地图测试|[第 3 期实验](docs/round3.md) · [路线与关系](data/catalog/routes.json)|
|每个入口的原始证据，包括未入选项|[候选事件](data/candidates/) · [多语](docs/languages-log.md) · [科学](docs/science-log.md) · [独立网络](docs/indie-log.md)|
|数据库、OneDrive 边界、维护和路线图|[架构设计](docs/architecture.md)|
|质量审查与测试|[审查一](docs/review-1.md) · [审查二](docs/review-2.md) · [验收报告](docs/validation.md)|

## 继续采集

日常浏览无需采集。要查看线索，直接打开 [build/inbox.html](build/inbox.html)。离线重建队列只需第一条命令。第二条会联网访问[指定公开来源](data/discovery/seeds.json)，手动执行一次后退出。

```powershell
python -B -X utf8 discover.py
python -B -X utf8 discover.py --fetch
```

仅在确认站点当前规则允许时使用联网命令，一次只在一台机器运行。保存每次来源差异，重建 [inbox.jsonl](data/discovery/inbox.jsonl) 和独立待核查页。若有失败会打印来源并以非零状态退出，原先成功的记录保留。程序不自动访问候选外链、评价或发布。阅读、交互与推荐取舍由人或本轮 Agent 完成。没有定时巡检和付费模型调用。

- [data/candidates/](data/candidates/) 保存来源、原始与最终地址、访问条件、核验和判断。下一批用新的 JSONL 文件追加，沿用现有字段和实际日期。不要重排旧行，路线引用文件名和行号。
- 精选须至少读到支持推荐的一手材料。提供中文名、标签、具体玩法和未测范围，在 [routes.json](data/catalog/routes.json) 的一条主题路线中加入记录号。推荐分组可不选。每条路线至少三个不同资源。新批沿用 [第 3 期样例](data/candidates/trail_science.jsonl)，edition 填下一期的正整数。最高精选期号对应“新到”。为新分支补充[证据与关系类型](docs/round3.md)。
- 入选与淘汰都要登记来源、核查结果和理由。重新运行离线 discover.py 后，已登记地址和确认的跳转地址会移出队列。勿直接编辑生成的 inbox 文件。
- [src/collector/](src/collector/) 负责已有目录解析、校验和归并，[src/site/](src/site/) 负责离线页面。运行构建后复查 [tests/](tests/) 和页面。生成的 resources.json、counts.md、treasures.md 和 HTML 会更新，请编辑源数据。
