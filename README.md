# 儿歌听读台 · Kids Song Hub

灵感来自《我用 WorkBuddy 做了个儿歌听读台：99 首歌，一个 HTML 文件搞定》，基于 **React + Vite + TypeScript + Tailwind CSS** 重构，完整兼容 **Google AI Studio Build** 免费部署与分享。

## 核心功能（6 大模块 + 多源整合 + 小爱联动）

1. **今日要听（自动顺延 + 中英均衡）**
   - 按日期种子稳定生成每日推荐儿歌（刷新页面不会变空）；“全部”模式下自动中英均衡推荐。
   - 昨日未听完的曲目自动顺延到今日，并采用**红色卡片醒目标记**。
   - 支持一键连播今日任务、调整每日数量（4 / 6 / 8 / 10 首）、换一批。
2. **播放台（音视频双模 + 歌词/拼音阅读）**
   - 音频 / 视频无缝切换，自动保留播放进度。
   - 5 种播放模式：单曲停止、顺序连播、列表循环、单曲循环、随机播放。
   - 支持倍速（0.75x / 1x / 1.25x）、定时关闭（15 / 30 / 45 分钟）。
   - 英文儿歌内置 **中英歌词 / 纯英歌词**，中文儿歌内置 **拼音注音 / 纯汉字**；挂载原版 PDF 后自动内嵌阅读；无本地素材时自动按语种启用中/英文浏览器语音朗读演示（Web Speech API），开箱即播。
   - 已集成 `Media Session API`，支持蓝牙音箱/手机锁屏切歌与曲目显示。
3. **曲库与视频库（159 首内置 + 自建自动导入）**
   - 内置 **60 首经典中文儿歌（C01–C60）** + **99 首经典英文儿歌（01–99）**，顶部可一键切换 **全部 / 中文 / 英文**。
   - 挂载本地文件夹或导入 `catalog.json` 时，额外未匹配的中文/英文音视频会自动作为「自建曲目」导入可播。
   - 视频墙基于 `IntersectionObserver` **懒加载首帧封面**，不会一次性吃掉几个 GB 流量/内存。
4. **分级曲库与分级视频库**
   - 完整复刻 8 个教学阶段（问候与常规、身体与动作、情绪与礼貌、生活自理、认知类、动物食物天气、交通玩具游戏、节日季节），中英文均完整覆盖 8 个阶段。
   - 4 个独立搜索框均支持 **中文名、英文名、拼音、序号（01 / C01）** 模糊匹配。
5. **收藏与进度（本地持久化 + 导入导出）**
   - 记录收藏、单曲播放次数、最近播放、连续打卡天数、8 阶段进度条。
   - 所有数据保存在浏览器 `localStorage`，支持 **导出 JSON 备份 / 导入 JSON 恢复**。
6. **多源素材整合与小爱音箱联动**
   - **本地文件夹模式**：通过 `<input webkitdirectory>` 一键选择硬盘/移动硬盘/已挂载的 NAS 目录，零上传，自动输出音频/视频/PDF 数量与体积盘点报告。
   - **NAS / 网盘远程源**：支持导入 `scripts/scan_media.py` 生成的 `catalog.json` 清单，或配置统一 Base URL + 文件名模板，内置 **单点链接实测**（自动检测 2 小时过期签名参数、HTTPS 混合内容与 CORS）。
   - **小爱音箱联动**：既支持蓝牙直连零配置播放，也支持对接飞牛 NAS 上部署的 `XiaoMusic` 一键投送或语音点播。

---

## 本地运行

```bash
npm install
npm run dev
```

构建生产包：

```bash
npm run build
npm run preview
```

---

## 免费发布到 Google AI Studio

本项目根目录已内置 Google AI Studio Build 所需的 `metadata.json`、`package.json`、`package-lock.json` 和 `vite.config.ts`。

1. 将本目录推送到你的 GitHub 仓库（公开或已授权的私有仓库）：
   ```bash
   git init
   git add .
   git commit -m "feat: initial kids song hub"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```
2. 打开 [Google AI Studio](https://aistudio.google.com/)，进入左侧 **Build** 模式。
3. 在提示框点击 **`+`** → 选择 **Import from GitHub**，填入上面的仓库地址并导入。
4. 等待 AI Studio 自动安装依赖并打开右侧预览窗，确认界面可交互、点击「今日要听」可朗读演示。
5. 点击右上角 **Share / Publish**，按提示发布即可获得免费的 `ai.studio` 在线分享链接！

---

## 整合网盘 + 硬盘 + 飞牛 NAS（统一播放 + 小爱音箱）

因为你的素材分散在网盘、硬盘和飞牛 NAS（fnOS）中，推荐用以下**低成本、零过期链接**的统一架构：

1. **统一目录聚合**：在飞牛 NAS 上用 Docker 部署 **OpenList**（或 AList），把阿里云盘/夸克网盘/115 等挂载成统一 WebDAV 目录，同时把移动硬盘上的儿歌拷进 NAS 的共享目录，统一汇到一个目录（例如 `/vol1/kids-songs/`）。
2. **生成索引清单**（自动处理中文、空格、`&`、全角问号编码）：
   ```bash
   python scripts/scan_media.py /path/to/kids-songs \
     --base-url https://你的NAS媒体域名/kids-songs \
     --output catalog.json \
     --m3u playlist.m3u
   ```
3. **网页端加载**：在「儿歌听读台」点击右上角 **素材源与小爱** → 选择「本地/挂载盘」直接选文件夹，或者在「NAS / 网盘远程源」上传/加载 `catalog.json`（推荐先用内置「单点链接实测」测 1 首 MP3，确保不是 2 小时过期的签名直链且已开启 CORS）。
4. **小爱音箱双路径**：
   - **最简单（零配置）**：喊“小爱同学，打开蓝牙”，手机连上小爱后打开本网页直接播，支持锁屏切歌。
   - **最省心（语音点播 + 网页投送）**：在飞牛 NAS 上用 Docker 部署 **XiaoMusic**，将它的音乐目录指向同一个 `/vol1/kids-songs/`。这样既可以直接喊“小爱同学，播放歌曲 XXX”，也可以在网页播放台点击 **「投送小爱」**。
   - *提示*：由于 Google AI Studio 发布的网页是 HTTPS，若从网页直接调用 XiaoMusic API，请给 XiaoMusic 配置一个 HTTPS 反代域名并允许 CORS，避免浏览器拦截混合内容（Mixed Content）。

---

## 目录结构

```text
kids-song-hub/
├── metadata.json             # Google AI Studio Build 配置
├── package.json              # 依赖与脚本
├── vite.config.ts            # Vite 配置
├── scripts/
│   └── scan_media.py         # 零依赖 Python 媒体扫描器（生成 catalog.json / .m3u）
└── src/
    ├── App.tsx               # 主应用状态与路由
    ├── types.ts              # 完整 TypeScript 类型
    ├── data/
    │   ├── stages.ts         # 8 大教学阶段配置
    │   ├── songs.ts          # 99 首英文儿歌与总导出（159 首）
    │   └── zhSongs.ts        # 60 首经典中文儿歌（含拼音注音歌词）
    ├── hooks/
    │   └── usePlayer.ts      # 音视频双模播放器 + TTS 朗读降级 + Media Session
    ├── utils/
    │   ├── storage.ts        # 持久化、日期种子、昨日顺延、导入导出
    │   ├── mediaMatcher.ts   # 四类文件自动配对、路径编码、单点实测
    │   ├── speechPlayer.ts   # Web Speech API 演示朗读引擎
    │   └── xiaoai.ts         # 小爱音箱 XiaoMusic 联动工具
    └── components/           # 6 大模块 UI 与弹窗
```
