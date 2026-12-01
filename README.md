# 雾岛求生 · Fog Island Survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/1556301539-dot/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/1556301539-dot/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

原创 Canvas 2D 生存游戏：雾海中央的小岛，只有你、石斧，和三天时间。

**v2（2026-12-01）**：地面改用平滑噪声（消除棋盘格）、湖岸加泡沫边、雾狼夜里眼睛发光、灯塔光束加亮加宽、玩家脚下微光、4 张截图重新摆拍；自测的狼靠近断言改为确定性出生（之前出生点随机落在篝火光圈内会 flaky）。

## 玩法

雾岛是一座程序化生成的岛屿：草地、树林、岩石、湖泊与沙滩，每局地形由种子决定。昼夜循环约 90 秒一天——白天采集建造，夜里雾气变浓、视野缩小，雾狼从雾中走来。

- **生存数值**：生命、饥饿、体力。饥饿随时间下降，吃浆果、烤鱼、烤肉恢复；跑动与砍伐消耗体力。
- **采集 → 建造链**：砍树得木头、采石得石头 → 造篝火（夜晚回血、雾狼不敢靠近火光）→ 造木墙、木屋 → 打造长矛。湖边可以钓鱼，生鱼生肉在篝火旁烤熟。
- **威胁**：夜晚刷新的雾狼（靠近会掉血，火光圈外徘徊），白天零星出没的野猪（靠近会冲撞）。
- **目标**：左上角任务线「活过 3 天并点亮灯塔」。活到第 3 天，带 8 木头 4 石头到北岸灯塔按 E 点亮，即胜利。

## 操作

| 按键 / 鼠标 | 作用 |
| --- | --- |
| WASD / 方向键 | 移动 |
| Shift | 跑（消耗体力） |
| 鼠标点击 | 采集 / 攻击（点远处会自动走过去）；点地面移动 |
| 数字键 1–4 | 切换工具：空手 / 石斧 / 石镐 / 长矛 |
| E | 互动（烤制食物 / 点亮灯塔 / 采浆果） |
| B 或 Tab | 打开 / 关闭合成建造菜单（菜单里按 1–4 选配方，点地面放置） |
| Q | 吃东西（优先浆果，其次烤鱼、烤肉）；也可以直接点背包格子 |
| M | 开关音效 |
| R | 结算画面后重新开始 |

## 表现

- 昼夜光照：夜晚压暗、篝火与灯塔打出暖色光晕，雾随昼夜浓淡漂移
- 粒子：砍树木屑、碎石、篝火火星、受击反馈
- 音效：WebAudio 振荡器现场合成（砍击、拾取、狼嚎、篝火噼啪），零外部音频文件
- 镜头跟随玩家；点击采集支持自动寻路

## 运行

纯静态文件，零网络引用，桌面 Chrome 打开即玩：

```sh
python3 -m http.server -d game 8080
```

打开 http://localhost:8080 ，点任意处或按 Enter 开始。

摆拍（截图用）：`?shot=day|night|build|lighthouse&seed=1` 直接进入确定性画面；
自测：`?selftest=1` 会用真实操作路径跑一遍砍树、采石、造篝火、刷狼、点灯塔，并在页面上打出 PASS/FAIL。

## 文件结构

```
main.ts                  # 提交程序（Node 22+，仅标准库）：复制 game/ 与 screenshots/，写 dossier.json
vendor/makefun-game.ts   # kit 自带，照原样复制
game/
  index.html             # 入口（1280×800 Canvas）
  src/
    config.js            # 常量、物品、工具、配方、昼夜曲线
    random.js            # 确定性随机（mulberry32 + 坐标哈希）
    world.js             # 雾岛地形生成与碰撞
    entities.js          # 玩家、雾狼、野猪、粒子、飘字
    input.js             # 键盘 + 鼠标
    audio.js             # WebAudio 合成音效
    render.js            # 世界、光照、雾效渲染
    hud.js               # 任务线、昼夜盘、状态条、背包、建造菜单、结算画面
    shots.js             # ?shot= 摆拍状态
    main.js              # 主循环、玩法逻辑、自测驱动
screenshots/             # 4 张真实渲染截图
```

MIT License。
