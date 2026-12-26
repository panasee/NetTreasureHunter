# 第 3 期 · 一位作者能带你走多远

2026-12-26。打开[精选网站](../build/index.html)，选择顶部的「宝藏地图」。首次从分支最多的一站开始，本期是「会换展的字符柜」。也可以从任意作品详情进入地图。左侧是当前站，选右侧任意一条说明就能换站。小屏改为上下排列。

## 三条实际发现路径

1. [Downpour](https://downpour.games/) → [作者作品页](https://v21.io/) → [Display Case](https://taper.badquar.to/7/display_case.html) → [Taper 第七期](https://taper.badquar.to/7/index.html) → [A snowball’s chance in Hanoi](https://taper.badquar.to/7/snowballs_chance_in_hanoi.html)。真正改变方向的一步是打开刊物目录。同一篇作品既能把人带到作者的其他创作，也能带到另一位作者笔下的河内塔。地图上两者分别写作同一作者、同刊作品。河内塔作者名采用作品页和刊物目录的 Fagerburg，[介绍页](https://taper.badquar.to/7/about.html)另拼作 Fagerberg。
2. [铁盖殿堂](https://osampo2001.sakura.ne.jp/futa/futa.html) → [FACES](https://osampo2001.sakura.ne.jp/faces/faces.html) → [墙上有脸](https://osampo2001.sakura.ne.jp/faces/wall1.html)。同一个相册站，切换顶部栏目就从市政设施跳到替建筑编台词。再去看[自宅博物馆](https://dailyportalz.jp/kiji/home-museum-route-signs)是编辑联想，地图用虚线表达。
3. [沙粒猎人](https://thesandhunter.com/) → [作者汇总页](https://thehibiscushunter.com/hunter) → [扶桑花地图](https://thehibiscushunter.com/)。同一位作者既记录沙子，也让人把想看的花串成路线。地图用同作者关系连接两站，原始发现路径保留中间页。

另两条直链来自[虚拟示波器](https://academo.org/demos/virtual-oscilloscope/)文首和[西班牙市镇游戏](https://pueblo.plazuela.es/)页脚。前者带到[频谱分析器](https://academo.org/demos/spectrum-analyzer/)，后者带到[谚语练习](https://refranes.plazuela.es/)。从老入口出发时，顶部栏目、开发者署名、页脚、刊物目录都值得各看一次。

## 样本和核验范围

|登记批次|尝试|取得页面|已读或实测|精选|实测|
|---|---:|---:|---:|---:|---:|
|[创作与网络刊物](../data/candidates/trail_art.jsonl)|8|6|5|4|3|
|[非英语个人站与游戏](../data/candidates/trail_languages.jsonl)|4|4|4|2|1|
|[科学与自然](../data/candidates/trail_science.jsonl)|2|2|2|2|1|
|合计|14|12|11|8|5|

只统计登记为候选的地址，未把每个中间目录或作者页都列成独立作品。由 Agent 定向选择，阅读工具可能提供缓存，未对全部出链随机抽样。14 条与此前登记及队列无规范地址重合，不能据此估计一般网页的重复率或入选概率。阅读、查验与开发并行，未单独计量每个来源的人工用时。原有队列离线重建，未增加自动访问源。

- Display Case 实际看到陈列变化，停手后仍在变，不能据此说点击会换展。河内塔从三段开场文字变成三列移动的词，没有等完整循环。[Soft Landscapes](https://vbuckenham.com/softlandscapes/)从初始黑屏等到浅蓝天空与灰紫山脊。这三项的实测是浏览器内的动态作品观看，未推断底层算法。
- 从 [Refranero](https://refranes.plazuela.es/refranero) 打开[赠马谚语](https://refranes.plazuela.es/refran/a-caballo-regalado)核实西语释义、对应英语和例句。实测限词典查阅，未提交每日游戏答案。西语面包谚语见[另一词条](https://refranes.plazuela.es/refran/a-falta-de-pan)。
- 扶桑花地图最初只显示加载提示，浏览器稍后出现花朵聚合。地图范围过大时 Flower Walk 提示先放大。选择 Encinitas 附近的花簇后，列表当次有 130 朵。选择两朵后点击 Walk these，出现约 0.9 英里的两站预览，随后 End walk 关闭。距离是直线估计。未调用个人定位、打开外部导航、保存或公布路线，未实地查看。两个从已读补测的条目均保留 firstReview。
- [Frog Chorus](https://frogchorus.com/) 仅核对[共同创作者的说明](https://v21.io/blog/announcing-frog-chorus)与原站。发声会影响池塘里的其他人，未发送。示波器关联的频谱工具未播放录音，FACES 阅读了第一辑图注。三项标为已读。
- 两次阅读工具受阻、一个页面只有署名等信息，均未精选。其余未入选包含同站相近专题和未核实交互的作品。每条保留具体理由。

本轮后累计登记 400 个独立地址，加独立队列 134 个，合计 534。登记内有 206 个最初的线索还未尝试。194 个尝试中 158 个曾取得页面，135 个读到内容或实测。70 个精选来自 62 个主机名，其中 14 个有明确的实测范围。详见[累计表](counts.md)与[图册](treasures.md)。

## 地图如何表达关系

[路线底稿](../data/catalog/routes.json)的「关联」每对只写一次，from 和 to 引用候选文件名与一基行号。构建时按稳定 id 生成双向导航，原始发现路径仍独立保留。

- 实线 12 组。5 组原站链接、5 组同一作者、1 组同刊作品、1 组同一档案。每条保存 proof、verified、note。点“依据”去证据页。原站链接反向标为来源回溯，不能推断对方一定设有回链。
- 虚线 73 组。7 组有说明的跨题联想，66 组仅凭主题连接。主题环原有 70 组相邻对，4 组与有据关系重合，地图只显示证据更明确的那种。85 组关系可以到达全部 70 站。只保留实线时有不少孤立点，连通性来自编辑补充，不能当成互联网实际链接密度。
- [构建器](../build.py)检查端点、重复、自连、类型、日期与地址。它不会替代人工核对页面含义。项目移动时须更新证据，保留原 id。程序未做全网自动发现或大规模图检索。
- [地图](../src/site/atlas.js)每次只展示一跳，站名和前后箭头可折返。回退后走新分支会替换原前进路径。关闭地图后可从顶栏继续。另选卡片或重抽开始新路线，刷新清空。地图可走出原筛选，随机仍受原有筛选限制。个人足迹只记主动点击“前往原站”，查看详情、查看关系和打开证据都不计入。

## 验收

1. 独立审阅发现双向边上有三句只适合单向阅读的文案，还发现把声音地图的检索词当成已证实内容的风险，已改成可双向阅读的比较。关系测试检查所有前后向类型、无自连和全图可达，另测错误输入、回退改道与重开。
2. 浏览器由字符柜进入 Downpour 和找猫作品，再回退改选蛙鸣池塘，前进按钮随之禁用。进入详情收藏，继续到声音明信片，再退回仍显示已收藏。测试收藏夹 1 项，足迹 0 项，之后取消临时收藏。另从 FACES 反向到井盖相册，关闭地图仍保留「新到」8 项。查看过桌面和 375 像素宽截图，未做手机真机测试。
3. 二次构建后复核 70 项、仅看实测 14 项、新到加“谚语”只余 1 项，核对花朵行程和谚语查阅的说明。临时本机服务已关闭。按 README 运行 18 个 Python 测试和 4 个 Node 测试。未启用调度、云模型或发布。

下次优先记录用户在哪条关系上首次遇到未知作品，以及哪些线索值得再走。等有足够反馈，再比较“同作者”和“跨题联想”两类路径的实际收益。
