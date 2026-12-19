<h1 align="center"><img src="src/mark.svg" width="38" alt=""> RUSHLINE</h1>

<p align="center">
  <strong>Find your line. Own the race.</strong><br>
  用 Three.js 构建的单人 3D 街机赛车。下载一个 HTML 文件，断网也能跑完全程。
</p>

<p align="center">
  <a href="https://john-1010-cmd.github.io/RUSHLINE/"><strong>在线试玩</strong></a> ·
  <a href="index.html">离线版</a> ·
  <a href="docs/guide.md">玩家指南</a> ·
  <a href="#技术实现">技术实现</a> ·
  <a href="#本地开发">本地开发</a> ·
  <a href="README.en.md">English</a>
</p>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/rushline.jpg">
  <img src="docs/rushline.webp" alt="RUSHLINE 实机录像。红色逐风 GT 沿海岸公路漂移换线，从第六名追到第一名。" width="100%">
</picture>

## 跑你的第一场比赛

从 [`index.html` 文件页](index.html)下载原始文件，用支持 WebGL 2 的 Chrome 或 Edge 打开。无需安装 Node.js 或启动服务器。

先按 **Q / E** 选车，按 **Enter** 确认。接着选赛道，按 **V** 切换实景预览，用 **1 / 2 / 3** 选择人机难度。再次按 **Enter** 开赛。

按住 **W** 起步，用 **A / D** 转向，按 **S** 刹车。停稳后继续按住刹车可倒车，挂入 **R** 挡后按油门可恢复前进。入弯时按住 **空格** 配合方向键漂移，回正后按 **Shift** 释放氮气。拿到攻击道具后按 **F** 使用，**Esc** 暂停。

**第一圈追对手，第二圈追自己。** 蔚蓝海岸（Azure Coast）单圈 5.31 公里。你和 5 名 AI 车手从海边发车，穿过隧道，驶上跨海大桥，绕过风电场。跑完第一圈，[幽灵车](docs/ghost.jpg)会重现你的最快圈。比较入弯和出弯时的时间差，就知道这条走线省了多少时间。

### [夜雨高速 · Night Express](https://john-1010-cmd.github.io/RUSHLINE/?track=night)

[![夜雨高速实机画面，五辆对手车驶向高架弯道，路面映出车灯和沿途的灯光](docs/night-express.jpg)](https://john-1010-cmd.github.io/RUSHLINE/?track=night)

夜雨高速每圈 **6.21 公里**，跑两圈。起步靠左补满氮气，驶上斜拉桥后，连续两段加速带分列左右。

### 赤岩峡谷 · Crimson Ridge

[![赤岩峡谷选图界面，夕阳下的发车区和完整赛道轮廓](docs/crimson-ridge.jpg)](docs/crimson-ridge.jpg)

主路单圈 **8.40 公里**。长弧尽头连着急弯，穿过红岩峡口，赛道还会收窄。遇到[分岔](docs/ridge-fork.jpg)时，自己判断是抢补给还是走更短的路线。对准[飞坡](docs/ridge-jump.jpg)起跳，空中也能开氮气延长飞跃距离。

**新秀**保留原有难度。**职业**对手会更早变线抢道具，**大师**过弯更快，也更常抢占近道。三条赛道共用车库和难度设置，分别保存完赛时间、技巧分和最快圈幽灵车。

[试听原创配乐《TIDELINE》](docs/tideline.wav)　第一次换车时能听到和弦与拨弦，发车后鼓点和贝斯加入。点右上角的音符或按 **M** 可单独开关音乐，暂停后可调音量。

## 手机横屏试玩

[![横屏触控界面，左侧滑动转向，右侧是刹车踏板和氮气键](docs/mobile.jpg)](docs/mobile.jpg)

横过手机即可进入[选车台](docs/mobile-showroom.jpg)，单指旋转，双指缩放。比赛默认自动油门。左拇指按住方向键转向，滑到两键之间可回正。高速转向时按下橙色刹车踏板可漂移，出弯后按住蓝色氮气键加速。点右上角「自动油门」可切换手动驾驶、画质和镜头，也可调节总音量和音乐音量。切出游戏或转为竖屏时比赛暂停，点「继续比赛」后倒数三秒再出发。

[直接在线试玩](https://john-1010-cmd.github.io/RUSHLINE/)或在局域网调试。手机和电脑连接同一 Wi-Fi 后，在电脑上运行 `npm run dev:lan`，用手机浏览器打开终端打印的局域网地址。[触控操作](docs/guide.md#手机横屏) · [移动端验收记录](docs/mobile-review.md)

## 选车与走线

[![四款赛车在夜间展台的珍珠白纯色侧视图](docs/lineup.jpg)](docs/lineup.jpg)

四款车都换成珍珠白，方便看轮廓。[选车台](docs/start.jpg)会随车型更新造型特色、口号与调校后的性能参数。

| 车型 | 造型特色 | 展台文案 |
| --- | --- | --- |
| [逐风 GT](docs/gt-profile.jpg) | 弧顶轿跑 | 一道长弧，驭风千里。 |
| [飞隼 R2](docs/r2-profile.jpg) | 拉力掀背 | 生得方正，偏爱弯道。 |
| 极光 X | 楔形超跑 | 贴地而行，破风而出。 |
| 雷鸣 V8 | 宽肩溜背 | 长机盖下，雷声将至。 |

- **先试车。** 按 **Q / E** 在逐风 GT、飞隼 R2、极光 X 和雷鸣 V8 之间切换。拖动车身旋转，按 **V** 进入特写，滚轮最多放大 5 倍。选「侧面」或按 **5**，换车时保持同一视角。
- **再调车。** 按 **T** 更换轮毂、尾翼和拉花。选择「纯色」可以隐藏车号和图案。连续弯里想更晚刹车，可以试试山路调校。想在大桥上拉开距离，可以换竞速调校。每款车单独保存方案。
- **落后时选好路线。** 对手刚拿走干扰脉冲，2 秒后原处就会补上。前车以 200 km/h 行驶时，5 秒能跑约 278 米，仍在 400 米射程内。留一点氮气，等它减速时超车。

按 **V** 进入特写，按 **2** 对比[四车前灯](docs/headlights.jpg)，按 **4** 查看[尾灯与排气口](docs/taillights.jpg)。在夜雨高速上按住 **Shift**，可以看到[氮气尾焰和湿路倒影](docs/nitro.jpg)。

[日间展台](docs/turntable.jpg) · [轮毂与制动细节](docs/macro.jpg) · [车库改装](docs/garage.jpg) · [道具与补给规则](docs/guide.md#补给与走线)

## 技术实现

| 设计问题 | 实现与源码 |
| --- | --- |
| 转向时如何让车头先入弯？ | [主循环](src/main.js)以 1/120 秒为固定步长推进模拟。[驾驶模型](src/driving.js)用前轮转角、车速和轴距计算车身转动，单独维护行驶方向，让后轮在漂移结束后逐渐恢复抓地。 |
| AI 怎么判断该入弯还是抢道具？ | [赛道](src/track.js)沿闭合的 Catmull–Rom 曲线约每半米采样一次，记录切线、坡度和曲率。[AI 车手](src/rivals.js)预判前方弯道，再结合变线距离、库存和补给时间选线。 |
| 两辆车几乎同时压过一个道具，谁拿到？ | [拾取判定](src/driving.js)计算每辆车的车头在当前模拟步内进入拾取区的时刻，最早抵达且能携带的车获得道具。[补给计时](src/features.js)由全场共享，加速带则一直留在赛道上。 |
| 幽灵车怎么显示实时差距？ | [单圈回放](src/laps.js)每秒记录 10 次里程、横向位置、车头朝向和轮角。回放按时间插值，比较圈速时按里程二分查找，得到两次通过同一位置的时间差。 |
| 手指滑过两个按键时怎样避免卡住方向？ | [触控模块](src/touch.js)按触点分别记录起始按键和当前按键，滑动时重新判断位置。手指离开、取消或失去捕获后释放对应的输入，另一只手仍可操作。 |
| 一个 HTML 文件如何容纳整场比赛？ | 代码生成[车身](src/car.js)、[轮组](src/wheels.js)和[赛道](src/road.js)，用 Web Audio 合成[音效](src/audio.js)和[配乐](src/music.js)。[构建脚本](build.mjs)用 esbuild 打包脚本，再内嵌样式、图标、字体和第三方许可。 |

[车身曲面](src/coachwork.js)让车漆、玻璃和饰条沿同一轮廓弯曲。[选车台](src/studio.js)按日夜切换布光，用镜像相机把车身倒影投到台面上。镜头静止后跳过重复绘制。比赛时[渲染器](src/scene.js)根据帧率调整分辨率，简化轮组和远处的对手。[雨夜路面](src/expressway.js)用着色器表现灯光在水膜中的倒影，车轮后方则有随车速变化的[水雾](src/rain.js)。

## 本地开发

在项目根目录执行以下命令。已用 Node.js 24 验证。

```sh
npm ci
npm run dev
```

打开终端打印的地址，默认是 [127.0.0.1:4177](http://127.0.0.1:4177/)，可用环境变量 `PORT` 指定端口。修改 `src/` 后会自动构建，刷新浏览器查看结果。每次构建都会覆盖 `index.html`。

| 命令 | 用途 |
| --- | --- |
| `npm run dev:lan` | 在局域网中提供游戏页面，供同一网络的手机访问。仅在可信网络中使用，按 Ctrl+C 停止。 |
| `npm test` | 运行 [Node.js 测试](test)，覆盖四款车的两圈模拟、碰撞与护盾、道具争抢、幽灵回放、转台取景、横屏触控和配乐播放。 |
| `npm run build` | 重新生成可单独分发的 `index.html`。 |

[选车台实机验收记录](docs/showroom-review.md) · [玩家指南与完整键位](docs/guide.md)

**运行环境与存档**　游戏界面为简体中文，支持桌面键盘和横屏触控。驾驶设置、改装、个人纪录和最快圈轨迹保存在当前浏览器，离线文件与本地服务的存档可能分开。

**第三方资源**　Three.js 使用 MIT 许可，Barlow Condensed 字体使用 SIL Open Font License。两份许可全文均保留在构建产物末尾。
