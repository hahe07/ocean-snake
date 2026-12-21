# 深海贪吃蛇 · Deep Sea Snake

一个基于 Canvas 的海洋主题贪吃蛇小游戏，使用原生 HTML、CSS 和 JavaScript 完成。

在线访问：<https://hahe07.github.io/ocean-snake/>

## 功能

- Canvas 游戏画面：深海底色、网格、气泡、发光能量和渐变蛇身。
- 游戏循环：使用 `requestAnimationFrame` 与时间累积器控制移动节奏。
- 操作方式：方向键、WASD、屏幕方向键、触屏滑动。
- 计分与等级：吃能量得分，速度逐级加快，显示长度与等级。
- 最高分：使用 `localStorage` 保存历史最高分。
- 音效：Web Audio API 合成简单音效，可一键静音。
- 响应式：桌面端和移动端均可游玩，支持触屏。
- 睡眠与暂停：Space / P 暂停与继续，Enter 开始或重新开始。

## 本地运行

直接双击 `index.html` 即可打开；也可以启动静态服务器：

```bash
python -m http.server 8080
```

然后访问 <http://127.0.0.1:8080/>。

## 目录结构

```text
ocean-snake/
├─ index.html
├─ assets/
│  ├─ css/style.css
│  ├─ img/favicon.svg
│  └─ js/game.js
└─ README.md
```

## 主要实现

- 游戏状态：`ready / playing / paused / over` 四态管理。
- 蛇的移动：基于网格的队列移动、方向队列防反向、食物生成与碰撞检测。
- 碰撞判定：边界碰撞与自身碰撞；移动蛇身时特殊处理尾巴格子。
- 绘制：Canvas 路径、渐变、阴影、气泡粒子和圆角矩形。
- 交互：键盘事件、Pointer 事件滑动和屏幕方向键。
- 音效：AudioContext 合成音，首次交互后启动。
- 本地存储：最高分与音效开关。
