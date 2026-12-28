# DexPiano Project Page

静态学术项目页，部署目录为 `dist/`，本地预览无需构建。所有视频、字体和图表数据随页面存放。入口是 `dist/index.html`。

## 本地预览

在仓库根目录运行 `python3 scripts/preview.py`（需 Node.js 和 Python aiohttp），访问 http://127.0.0.1:8080/#rounds 。每次打开都用与发布相同的脚本生成页面，HTML 不缓存，视频支持 HTTP Range。仅检查静态源文件时也可使用 `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist`。

## 内容维护

- 主片 `dist/assets/minute-waltz.mp4` 保留 1080 × 1080 上下双机位和原音轨。首屏通过 CSS 选取机位，优先尝试有声播放，浏览器不允许时静音播放并提示点击开声。各播放器互斥发声。Full video 从头播放完整画面，展开按钮保留时间。更换主片时需检查画幅、封面及 `waveform.js` 中按时长均分的 480 个 RMS 采样点。
- 画廊入口为 `#gallery`。`dist/program.js` 的 `window.repertoire` 按轮播顺序设置原片目录、曲名、署名、作品信息、选段起点（秒）及可选的未完成标记。每首对应 `dist/assets/repertoire/` 内按乐句截取的 MP4 及方形 JPG，均为上侧面、下正面，共用一条录音。切曲时按组内编号设置主镜头，奇数曲默认正面，偶数曲默认侧面，另一视角在右上角的小窗中实时显示。点小窗或 Front、Side 互换视角，保留播放时间和音轨。画廊仅提供选段，不加载原片。Repertoire 按策略训练时是否见过该曲分为互斥的 Seen in training（默认）和 Zero-shot 两组。录入时核对训练曲单，未参与训练的曲目加 Zero-shot 标记。切组时清空搜索，选中新组首曲并保留播放或暂停状态。上一首、下一首、滑动和连播均在所选分组内循环。节目单支持按曲名、作曲家和作品编号搜索，按 Enter 选中首条匹配，Esc 关闭搜索。可用方向键选曲、左右滑动视频换曲或开启 Autoplay next。
- Gallery 中 `renderedSustain` 标记的 15 段保留同次演奏的电钢琴立体声内录。根据该次实测 MIDI 松键事件与策略第 57 维输出（≥ 0.5 表示踏下），用录音中各音的谐波延长尾音，换踏板和同音重击时衰减。踏板效果为后期处理，真机未实际踩踏。视频流沿用原片。更换素材时同步核对该清单，避免误标。
- `#world-model` 说明世界模型的前向预测和策略优化过程。`#abstract` 仍可定位到这里。
- `dist/fk/index.html` 是经授权公开的单指交互示例成品，内嵌 Three.js 和手部网格。示例使用合成触键样本演示按键预测，并用简化的位姿优化展示梯度方向。图中的准确率与损失仅属于该示例。发布构建会检查模拟器入口和文件。`dist/local-fk/` 仅供本地制作，原始分析材料及生成工具不随网站发布。
- `#learning` 是真机 model-based RL 的入口。选曲器统一控制逐轮回放、实测图表和可选的个案短片。普通演奏画廊和真机 RL 的曲目清单相互独立。
- 录入新曲时，在 `dist/program.js` 的 `window.rlSessions` 数组添加一项。id 用作唯一的 URL 锚点。piece、composer 为显示名，videos 从 R00 起按轮次给出路径，poster 为封面，duration 和 passageSeconds 单位为秒，start 为首次选中位置（默认 0）。metrics 只引用该场对应数据，脚本在 program.js 前加载。没有数据或个案时省略 metrics 或 study，页面会隐藏对应区域。切换时停止旧回放并重置 A/B、时间位置和轮次。
- `#winter-wind-case` 直达《冬风》的 16 秒短片。R00、R02、R05 在同一处对比。目标右手起音位于第 2983、2989、2995 帧（60 Hz），与三轮真机 MIDI note-on 对照，命中数依次为 1、2、3。首尾取 R00 和 R05 的 48–51.5 秒原速演奏及钢琴直录音频，中间同步慢放 49.6–50.1 秒并定格，慢放无声。
- `#case-study` 或 `#minute-waltz-case` 的 18 秒实拍短片采用同一场 Minute Waltz 的 R00、R05 和 R30。开头和结尾保留相机同期声，三联画面按 0.1 倍速播放，关键处定格，慢镜段静音。没有合成中间动作。短片和轮次录像均使用手部和琴键区域裁切。
- `#winter-wind` 直达 Winter Wind 的独立真机会话。R00–R05 每轮 60 秒，默认对比 38–40 秒。六段视频按原相机同期声与各轮电钢琴直录音频匹配，使用对应轮次的琴内录音。评分按同轮真实 MIDI 和目标键状态每 120 步计数，与 60 秒日志总计核对。数据见 `dist/assets/winter-wind-rl/metrics.js`。
- `#rounds` 默认展示 `#minute-waltz`。R00 为基线，R01 至 R30 对应更新后的演奏。每轮取前 30 秒，使用摄像机音频与实测 MIDI 起音核对。交互区按选中时间窗对比首轮或前一轮，Play all rounds 从基线起依次播放同一段。两秒一行的热力图始终相对 R00，变化以百分点计。论文的三场平均与此处的单场结果分开报告。
- `dist/program.js` 的每个会话中 videos 数组顺序必须对应真实轮次。更换时核实录像、曲目、时长、评分来源和时钟，勿混合不同场次。`#passages` 指向分段热力图。公开数据 `dist/assets/waltz-rl/metrics.js` 从同场真机原始记录按 60 Hz、每 120 步汇总 88 键的 TP、FP、FN，逐轮与实测日志核对后发布。旧本地文件 `dist/rounds.js` 不加载、不提交。其他曲目可省略指标，页面会隐藏对应图表。
- `window.roundData.rounds` 中每轮的 f1、precision、cov（召回率）使用百分数，tp、fp、fn 为键帧计数。segments 依次按两秒时段、轮次排列，每格为 [TP, FP, FN]。全程指标使用原始计数计算。
- `#retargeting` 位于真机 RL 之后。人手与 Sharpa 上的相同颜色表示相互对应的手指。悬停或轻触任一侧的手指可单独查看映射。演示沿用全页的可见性与减少动态效果设置，静音循环，无播放控件。`dist/assets/retargeting/` 中的 mapped.mp4 将上色与原色双屏上下拼接，fingers.json 保存同步的手指轮廓与指尖投影，opening.webp 提供静态预览。三者需配套更新。
- `dist/fonts/` 内含 DM Sans 和 OFL 许可。站点统计仅在正式域名加载。

## 发布

发布时，GitHub Actions 运行 `node scripts/render-page.mjs`，把样式和本地脚本按依赖顺序内嵌到部署用 HTML 中，减少首次访问的请求。编辑时仍维护 `dist/` 下的独立源文件。画廊接近视口时预载首曲，开启连播且当前播放缓冲充足时最多预备一首。省流量、2G 和减少动态效果模式下关闭预加载。

仓库 https://github.com/TyrionWuYue/DexPiano-Page 的 main 分支推送网站或工作流改动会触发 GitHub Pages。发布前确认作者顺序、论文公开状态和所有素材。线上地址为 https://tyrionwuyue.github.io/DexPiano-Page/ 。
