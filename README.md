# DexPiano Project Page

静态学术项目页，部署目录为 `dist/`，无构建步骤。所有视频、字体和图表数据随页面存放。入口是 `dist/index.html`。

## 本地预览

在仓库根目录运行 `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`，然后访问 http://127.0.0.1:8080/ 。测试长视频随机跳转时建议使用支持 HTTP Range 的静态服务器。也可直接打开本地 HTML。

## 内容维护

- 主片 `dist/assets/minute-waltz.mp4` 保留 1080 × 1080 上下双机位和原音轨。首屏通过 CSS 选取机位，优先尝试有声播放，浏览器不允许时静音播放并提示点击开声。各播放器互斥发声。Full video 从头播放完整画面，展开按钮保留时间。更换主片时需检查画幅、封面及 `waveform.js` 中按时长均分的 480 个 RMS 采样点。
- 画廊入口为 `#gallery`。`dist/program.js` 的 `window.repertoire` 按轮播顺序设置原片目录、曲名、署名、作品信息、选段起点（秒）及可选的未完成标记。每首对应 `dist/assets/repertoire/` 内的 60 秒 MP4 及方形 JPG，均为上侧面、下正面，共用一条录音。默认正面为主、侧面在右上角的小窗中实时显示。点小窗或 Front、Side 互换视角，保留播放时间和音轨。上下双画面仅在打开原片后显示。支持菜单选曲、缩略图方向键、左右滑动及 Autoplay next。
- Full video 从头播放整曲，关闭后回到原选段。Nocturne、PianiCast_Adeline 录制中途保护停，标为 Partial take。首曲全片复用首屏文件。其他原片本地按 `dist/assets/full/<原片目录>/merge.mp4` 放置，仅供本机预览，已忽略。正式发布时将 `program.js` 的 fullBase 指向托管原片的公开目录（以 / 结尾），留空的公开地址会隐藏对应入口。不要把整个本地 dist 拷贝上线。
- 摘要下方的 teaser 来自论文草稿图 1。主片与实拍 RL 演示来自不同录像。
- `#learning` 是真机 model-based RL 的入口。选曲器统一控制逐轮回放、实测图表和可选的个案短片。普通演奏画廊和真机 RL 的曲目清单相互独立。
- 录入新曲时，在 `dist/program.js` 的 `window.rlSessions` 数组添加一项。piece、composer 为显示名，videos 从 R00 起按轮次给出路径，poster 为封面，duration 和 passageSeconds 单位为秒，start 为首次选中位置（默认 0）。metrics 只引用该场对应数据，脚本在 program.js 前加载。没有数据或个案时省略 metrics 或 study，页面会隐藏对应区域。切换时停止旧回放并重置 A/B、时间位置和轮次。
- `#case-study` 的 18 秒实拍短片采用同一场 Minute Waltz 的 R00、R05 和 R30。开头和结尾保留相机同期声，三联画面按 0.1 倍速播放，关键处定格，慢镜段静音。没有合成中间动作。短片和轮次录像均使用手部和琴键区域裁切。
- `#rounds` 是一场真机训练的完整记录。R00 为基线，R01 至 R30 对应更新后的演奏。每轮取前 30 秒，使用摄像机音频与实测 MIDI 起音核对。交互区按选中时间窗对比首轮或前一轮，Follow passage 从基线起依次播放同一段。两秒一行的热力图始终相对 R00，变化以百分点计。论文的三场平均与此处的单场结果分开报告。
- `dist/program.js` 的每个会话中 videos 数组顺序必须对应真实轮次。更换时核实录像、曲目、时长、评分来源和时钟，勿混合不同场次。`#passages` 指向分段热力图。公开数据 `dist/assets/waltz-rl/metrics.js` 从同场真机原始记录按 60 Hz、每 120 步汇总 88 键的 TP、FP、FN，逐轮与实测日志核对后发布。旧本地文件 `dist/rounds.js` 不加载、不提交。其他曲目可省略指标，页面会隐藏对应图表。
- `window.roundData.rounds` 中每轮的 f1、precision、cov（召回率）使用百分数，tp、fp、fn 为键帧计数。segments 依次按两秒时段、轮次排列，每格为 [TP, FP, FN]。全程指标使用原始计数计算。
- `dist/fonts/` 内含 DM Sans 和 OFL 许可。站点统计仅在正式域名加载。

## 发布

仓库 https://github.com/TyrionWuYue/DexPiano-Page 的 main 分支推送网站或工作流改动会触发 GitHub Pages。发布前确认作者顺序、论文公开状态和所有素材。线上地址为 https://tyrionwuyue.github.io/DexPiano-Page/ 。
