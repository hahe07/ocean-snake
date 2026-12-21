(function () {
  "use strict";

  const BOARD = 640;
  const COLS = 24;
  const ROWS = 24;
  const CELL = BOARD / COLS;
  const BEST_KEY = "ocean-snake-best";
  const SOUND_KEY = "ocean-snake-sound";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = BOARD * dpr;
  canvas.height = BOARD * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const elements = {
    score: document.getElementById("scoreValue"),
    best: document.getElementById("bestValue"),
    length: document.getElementById("lengthValue"),
    level: document.getElementById("levelValue"),
    startOverlay: document.getElementById("startOverlay"),
    gameOverOverlay: document.getElementById("gameOverOverlay"),
    pauseOverlay: document.getElementById("pauseOverlay"),
    startBtn: document.getElementById("startBtn"),
    restartBtn: document.getElementById("restartBtn"),
    resumeBtn: document.getElementById("resumeBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    restartTopBtn: document.getElementById("restartTopBtn"),
    muteBtn: document.getElementById("muteBtn"),
    finalScore: document.getElementById("finalScore"),
    finalBest: document.getElementById("finalBest")
  };

  let snake = [];
  let direction = { x: 1, y: 0 };
  let directionQueue = [];
  let food = null;
  let score = 0;
  let best = 0;
  let level = 1;
  let stepInterval = 150;
  let state = "ready";
  let accumulator = 0;
  let lastFrame = 0;
  let bubbles = [];
  let soundOn = true;
  let audioCtx = null;

  function loadBest() {
    try {
      const value = Number(localStorage.getItem(BEST_KEY));
      return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
    } catch (error) {
      return 0;
    }
  }

  function saveBest() {
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch (error) {
      // Storage is optional.
    }
  }

  function loadSound() {
    try {
      return localStorage.getItem(SOUND_KEY) !== "off";
    } catch (error) {
      return true;
    }
  }

  function saveSound() {
    try {
      localStorage.setItem(SOUND_KEY, soundOn ? "on" : "off");
    } catch (error) {
      // Storage is optional.
    }
  }

  function updateMuteButton() {
    elements.muteBtn.classList.toggle("is-muted", !soundOn);
    elements.muteBtn.setAttribute("aria-label", soundOn ? "关闭音效" : "打开音效");
    elements.muteBtn.title = soundOn ? "关闭音效" : "打开音效";
  }

  function ensureAudio() {
    if (!soundOn) return null;
    try {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch (error) {
      return null;
    }
  }

  function playTone(frequency, duration, type, volume) {
    const context = ensureAudio();
    if (!context) return;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      oscillator.type = type || "sine";
      oscillator.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(volume || 0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    } catch (error) {
      // Audio is optional.
    }
  }

  function playStartSound() {
    playTone(440, 0.08, "sine", 0.02);
    window.setTimeout(() => playTone(660, 0.12, "sine", 0.02), 90);
  }

  function playEatSound() {
    playTone(720 + Math.min(score, 20) * 18, 0.07, "triangle", 0.03);
  }

  function playOverSound() {
    playTone(160, 0.28, "sawtooth", 0.028);
  }

  function createBubbles() {
    bubbles = Array.from({ length: 24 }, () => ({
      x: Math.random() * BOARD,
      y: Math.random() * BOARD,
      radius: 1 + Math.random() * 3.5,
      speed: 8 + Math.random() * 22,
      alpha: 0.08 + Math.random() * 0.28,
      drift: (Math.random() - 0.5) * 8
    }));
  }

  function updateBubbles(dt) {
    const seconds = dt / 1000;
    for (const bubble of bubbles) {
      bubble.y -= bubble.speed * seconds;
      bubble.x += bubble.drift * seconds;
      if (bubble.y < -12) {
        bubble.y = BOARD + 12;
        bubble.x = Math.random() * BOARD;
      }
    }
  }

  function updateHUD() {
    elements.score.textContent = String(score);
    elements.best.textContent = String(best);
    elements.length.textContent = String(snake.length);
    elements.level.textContent = String(level);
  }

  function setOverlay(name) {
    elements.startOverlay.hidden = name !== "start";
    elements.gameOverOverlay.hidden = name !== "over";
    elements.pauseOverlay.hidden = name !== "pause";
  }

  function spawnFood() {
    const occupied = new Set(snake.map((segment) => `${segment.x},${segment.y}`));
    const free = [];
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        if (!occupied.has(`${x},${y}`)) free.push({ x, y });
      }
    }
    if (!free.length) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  function resetGame() {
    snake = [
      { x: 12, y: 12 },
      { x: 11, y: 12 },
      { x: 10, y: 12 },
      { x: 9, y: 12 }
    ];
    direction = { x: 1, y: 0 };
    directionQueue = [];
    score = 0;
    level = 1;
    stepInterval = 150;
    accumulator = 0;
    state = "ready";
    food = spawnFood();
    updateHUD();
  }

  function startGame() {
    resetGame();
    state = "playing";
    setOverlay(null);
    elements.pauseBtn.textContent = "暂停游戏";
    accumulator = 0;
    playStartSound();
    canvas.focus();
  }

  function gameOver() {
    if (state !== "playing") return;
    state = "over";
    if (score > best) {
      best = score;
      saveBest();
    }
    elements.finalScore.textContent = String(score);
    elements.finalBest.textContent = String(best);
    elements.pauseBtn.textContent = "暂停游戏";
    setOverlay("over");
    updateHUD();
    playOverSound();
  }

  function togglePause() {
    if (state === "ready" || state === "over") {
      startGame();
      return;
    }
    if (state === "playing") {
      state = "paused";
      accumulator = 0;
      setOverlay("pause");
      elements.pauseBtn.textContent = "继续游戏";
    } else if (state === "paused") {
      state = "playing";
      accumulator = 0;
      setOverlay(null);
      elements.pauseBtn.textContent = "暂停游戏";
      canvas.focus();
    }
  }

  function updateLevel() {
    level = Math.min(9, 1 + Math.floor(score / 4));
    stepInterval = Math.max(70, 150 - (level - 1) * 10);
  }

  function setDirection(x, y) {
    if (state !== "playing") return;
    const last = directionQueue.length ? directionQueue[directionQueue.length - 1] : direction;
    if ((x === -last.x && y === -last.y) || (x === last.x && y === last.y)) return;
    directionQueue.push({ x, y });
    if (directionQueue.length > 2) directionQueue.shift();
  }

  function step() {
    if (directionQueue.length) direction = directionQueue.shift();

    const head = snake[0];
    const next = { x: head.x + direction.x, y: head.y + direction.y };

    if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
      gameOver();
      return;
    }

    const willEat = Boolean(food && next.x === food.x && next.y === food.y);
    for (let index = 0; index < snake.length; index += 1) {
      if (!willEat && index === snake.length - 1) continue;
      if (snake[index].x === next.x && snake[index].y === next.y) {
        gameOver();
        return;
      }
    }

    snake.unshift(next);
    if (willEat) {
      score += 1;
      updateLevel();
      food = spawnFood();
      playEatSound();
      if (!food) {
        gameOver();
        return;
      }
    } else {
      snake.pop();
    }
    updateHUD();
  }

  function roundedRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, BOARD, BOARD);
    background.addColorStop(0, "#06283d");
    background.addColorStop(0.55, "#031827");
    background.addColorStop(1, "#020e18");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, BOARD, BOARD);

    const glow = ctx.createRadialGradient(BOARD * 0.5, BOARD * 0.36, 20, BOARD * 0.5, BOARD * 0.36, BOARD * 0.62);
    glow.addColorStop(0, "rgba(45, 212, 191, 0.1)");
    glow.addColorStop(0.6, "rgba(56, 189, 248, 0.03)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, BOARD, BOARD);

    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(114, 214, 203, 0.055)";
    for (let index = 0; index <= COLS; index += 1) {
      const position = index * CELL;
      ctx.beginPath();
      ctx.moveTo(position, 0);
      ctx.lineTo(position, BOARD);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, position);
      ctx.lineTo(BOARD, position);
      ctx.stroke();
    }
  }

  function drawBubbles(dt) {
    updateBubbles(dt);
    for (const bubble of bubbles) {
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(114, 214, 203, ${bubble.alpha})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bubble.x - bubble.radius * 0.3, bubble.y - bubble.radius * 0.3, bubble.radius * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${bubble.alpha * 0.5})`;
      ctx.fill();
    }
  }

  function drawFood(time) {
    if (!food) return;
    const centerX = (food.x + 0.5) * CELL;
    const centerY = (food.y + 0.5) * CELL;
    const pulse = 0.84 + Math.sin(time / 240) * 0.12;
    const radius = CELL * 0.34 * pulse;

    ctx.save();
    ctx.shadowColor = "rgba(251, 146, 60, 0.85)";
    ctx.shadowBlur = 18 * pulse;
    const gradient = ctx.createRadialGradient(centerX - 3, centerY - 3, 1, centerX, centerY, radius * 1.4);
    gradient.addColorStop(0, "#fff7d6");
    gradient.addColorStop(0.4, "#fbbf24");
    gradient.addColorStop(1, "#fb923c");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.55, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawSnake() {
    for (let index = snake.length - 1; index >= 0; index -= 1) {
      const segment = snake[index];
      const progress = snake.length > 1 ? 1 - index / (snake.length - 1) : 1;
      const size = CELL - 4;
      const x = segment.x * CELL + 2;
      const y = segment.y * CELL + 2;

      ctx.save();
      if (index === 0) {
        ctx.shadowColor = "rgba(114, 214, 203, 0.75)";
        ctx.shadowBlur = 16;
      }
      ctx.fillStyle = index === 0
        ? "#c7f9f3"
        : `rgba(45, 212, 191, ${0.48 + progress * 0.42})`;
      roundedRect(x, y, size, size, index === 0 ? 8 : 6);
      ctx.fill();
      ctx.restore();

      if (index > 0 && index % 3 === 0) {
        ctx.beginPath();
        ctx.arc(x + size * 0.5, y + size * 0.5, 2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(3, 25, 36, 0.25)";
        ctx.fill();
      }
    }

    const head = snake[0];
    const headX = head.x * CELL + CELL * 0.5;
    const headY = head.y * CELL + CELL * 0.5;
    const perpendicular = { x: -direction.y, y: direction.x };
    const eyeOffset = CELL * 0.17;
    const forward = CELL * 0.14;

    for (const side of [-1, 1]) {
      const eyeX = headX + direction.x * forward + perpendicular.x * eyeOffset * side;
      const eyeY = headY + direction.y * forward + perpendicular.y * eyeOffset * side;
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = "#f8fffe";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(eyeX + direction.x * 1.4, eyeY + direction.y * 1.4, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = "#04202f";
      ctx.fill();
    }
  }

  function render(time, dt) {
    ctx.clearRect(0, 0, BOARD, BOARD);
    drawBackground();
    drawBubbles(dt || 16);
    if (food) drawFood(time);
    drawSnake();
  }

  function loop(time) {
    if (!lastFrame) lastFrame = time;
    const dt = Math.min(60, time - lastFrame);
    lastFrame = time;

    if (state === "playing") {
      accumulator += dt;
      while (accumulator >= stepInterval) {
        accumulator -= stepInterval;
        step();
        if (state !== "playing") break;
      }
    }

    render(time, dt);
    window.requestAnimationFrame(loop);
  }

  function handleKeydown(event) {
    const key = event.key;
    const keyMap = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      w: [0, -1],
      W: [0, -1],
      s: [0, 1],
      S: [0, 1],
      a: [-1, 0],
      A: [-1, 0],
      d: [1, 0],
      D: [1, 0]
    };

    if (keyMap[key]) {
      event.preventDefault();
      if (state === "playing") setDirection(keyMap[key][0], keyMap[key][1]);
      return;
    }

    if (key === " " || key === "Spacebar") {
      event.preventDefault();
      if (state === "ready" || state === "over") startGame();
      else togglePause();
      return;
    }

    if (key === "Enter") {
      if (state === "ready" || state === "over") startGame();
      return;
    }

    if (key === "p" || key === "P") {
      event.preventDefault();
      if (state === "playing" || state === "paused") togglePause();
    }
  }

  function bindButton(button, handler) {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      handler();
      canvas.focus();
    });
  }

  function init() {
    best = loadBest();
    soundOn = loadSound();
    updateMuteButton();
    createBubbles();
    resetGame();
    setOverlay("start");
    elements.pauseBtn.textContent = "暂停游戏";

    bindButton(elements.startBtn, startGame);
    bindButton(elements.restartBtn, startGame);
    bindButton(elements.restartTopBtn, startGame);
    bindButton(elements.resumeBtn, togglePause);
    bindButton(elements.pauseBtn, togglePause);

    elements.muteBtn.addEventListener("click", () => {
      soundOn = !soundOn;
      saveSound();
      updateMuteButton();
      if (soundOn) playTone(520, 0.08, "sine", 0.02);
      canvas.focus();
    });

    document.querySelectorAll("[data-dir]").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        const map = {
          up: [0, -1],
          down: [0, 1],
          left: [-1, 0],
          right: [1, 0]
        };
        const pair = map[button.dataset.dir];
        if (pair) setDirection(pair[0], pair[1]);
        canvas.focus();
      });
    });

    document.addEventListener("keydown", handleKeydown);

    let pointerStart = null;
    canvas.addEventListener("pointerdown", (event) => {
      canvas.focus();
      pointerStart = { x: event.clientX, y: event.clientY };
    });
    canvas.addEventListener("pointerup", (event) => {
      if (!pointerStart) return;
      const dx = event.clientX - pointerStart.x;
      const dy = event.clientY - pointerStart.y;
      pointerStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) setDirection(dx > 0 ? 1 : -1, 0);
      else setDirection(0, dy > 0 ? 1 : -1);
    });
    canvas.addEventListener("pointercancel", () => {
      pointerStart = null;
    });

    window.requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
