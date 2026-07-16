const runtime = window.GAME_SITE_CONFIG || {};
const gameConfig = runtime.game || {};
const storageKey = gameConfig.localStorageKey || "vexle_daily_draw";

const palette = [
  ["Red", "#d7141a"],
  ["White", "#ffffff"],
  ["Blue", "#13338b"],
  ["Sky", "#4ea3dd"],
  ["Yellow", "#fcd116"],
  ["Green", "#0a8a3e"],
  ["Black", "#111111"],
  ["Orange", "#f77f00"]
];

const flags = [
  { code: "fr", country: "France", draw: (ctx, w, h) => vertical(ctx, w, h, ["#002395", "#ffffff", "#ed2939"]) },
  { code: "de", country: "Germany", draw: (ctx, w, h) => horizontal(ctx, w, h, ["#000000", "#dd0000", "#ffce00"]) },
  { code: "it", country: "Italy", draw: (ctx, w, h) => vertical(ctx, w, h, ["#009246", "#ffffff", "#ce2b37"]) },
  { code: "be", country: "Belgium", draw: (ctx, w, h) => vertical(ctx, w, h, ["#000000", "#ffe936", "#ef3340"]) },
  { code: "ie", country: "Ireland", draw: (ctx, w, h) => vertical(ctx, w, h, ["#169b62", "#ffffff", "#ff883e"]) },
  { code: "nl", country: "Netherlands", draw: (ctx, w, h) => horizontal(ctx, w, h, ["#ae1c28", "#ffffff", "#21468b"]) },
  { code: "at", country: "Austria", draw: (ctx, w, h) => horizontal(ctx, w, h, ["#ed2939", "#ffffff", "#ed2939"]) },
  { code: "ua", country: "Ukraine", draw: (ctx, w, h) => horizontal(ctx, w, h, ["#0057b7", "#ffd700"]) },
  { code: "pl", country: "Poland", draw: (ctx, w, h) => horizontal(ctx, w, h, ["#ffffff", "#dc143c"]) },
  { code: "jp", country: "Japan", draw: (ctx, w, h) => disc(ctx, w, h, "#ffffff", "#bc002d", 0.28) },
  { code: "bd", country: "Bangladesh", draw: (ctx, w, h) => disc(ctx, w, h, "#006a4e", "#f42a41", 0.3, -0.07) },
  { code: "se", country: "Sweden", draw: (ctx, w, h) => nordic(ctx, w, h, "#006aa7", "#fecc00") },
  { code: "fi", country: "Finland", draw: (ctx, w, h) => nordic(ctx, w, h, "#ffffff", "#002f6c") },
  { code: "dk", country: "Denmark", draw: (ctx, w, h) => nordic(ctx, w, h, "#c8102e", "#ffffff") },
  { code: "cz", country: "Czechia", draw: (ctx, w, h) => czechia(ctx, w, h) },
  { code: "ng", country: "Nigeria", draw: (ctx, w, h) => vertical(ctx, w, h, ["#008751", "#ffffff", "#008751"]) }
];

const elements = {
  countryName: document.querySelector("#countryName"),
  statusLine: document.querySelector("#statusLine"),
  canvas: document.querySelector("#drawCanvas"),
  palette: document.querySelector("#palette"),
  customColor: document.querySelector("#customColor"),
  brushSize: document.querySelector("#brushSize"),
  sizeValue: document.querySelector("#sizeValue"),
  revealButton: document.querySelector("#revealButton"),
  practiceButton: document.querySelector("#practiceButton"),
  resultPanel: document.querySelector("#resultPanel"),
  yourResult: document.querySelector("#yourResult"),
  answerResult: document.querySelector("#answerResult"),
  answerCaption: document.querySelector("#answerCaption"),
  matchScore: document.querySelector("#matchScore"),
  scoreMessage: document.querySelector("#scoreMessage"),
  todayScore: document.querySelector("#todayScore"),
  bestScore: document.querySelector("#bestScore"),
  streakCount: document.querySelector("#streakCount")
};

const ctx = elements.canvas.getContext("2d", { willReadFrequently: true });
const state = {
  color: palette[0][1],
  tool: "brush",
  size: 16,
  drawing: false,
  start: null,
  last: null,
  snapshot: null,
  history: [],
  flag: null,
  mode: "daily",
  dailyKey: todayKey(),
  store: readStore()
};

function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function readStore() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "{}");
  } catch {
    return {};
  }
}

function writeStore() {
  localStorage.setItem(storageKey, JSON.stringify(state.store));
}

function dailyIndex() {
  const start = Date.UTC(2026, 0, 1);
  const [year, month, day] = state.dailyKey.split("-").map(Number);
  const now = Date.UTC(year, month - 1, day);
  return Math.floor((now - start) / 86400000) % flags.length;
}

function pickFlag(mode) {
  if (mode === "daily") return flags[(dailyIndex() + flags.length) % flags.length];
  let next = flags[Math.floor(Math.random() * flags.length)];
  if (state.flag && flags.length > 1) {
    while (next.code === state.flag.code) next = flags[Math.floor(Math.random() * flags.length)];
  }
  return next;
}

function setup() {
  renderPalette();
  bindEvents();
  startGame("daily");
}

function startGame(mode) {
  state.mode = mode;
  state.flag = pickFlag(mode);
  elements.countryName.textContent = state.flag.country;
  elements.answerCaption.textContent = state.flag.country;
  resetResultPanel();
  elements.revealButton.disabled = false;
  clearCanvas(false);
  loadDailyResult();
  updateStats();
}

function resetResultPanel() {
  elements.resultPanel.classList.add("hidden");
  elements.matchScore.textContent = "0%";
  elements.scoreMessage.textContent = "Ready for the next one.";
  elements.answerCaption.textContent = state.flag?.country || "";

  [elements.yourResult, elements.answerResult].forEach((canvas) => {
    const targetCtx = canvas.getContext("2d");
    targetCtx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.closest(".result-preview")?.classList.add("is-empty");
  });
}

function renderPalette() {
  elements.palette.innerHTML = "";
  palette.forEach(([name, color]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `swatch${color === state.color ? " is-active" : ""}`;
    button.style.background = color;
    button.setAttribute("aria-label", name);
    button.title = name;
    button.addEventListener("click", () => setColor(color));
    elements.palette.append(button);
  });
}

function bindEvents() {
  document.querySelectorAll("[data-tool]").forEach((button) => {
    button.addEventListener("click", () => setTool(button.dataset.tool));
  });
  document.querySelector("[data-action='undo']").addEventListener("click", undo);
  document.querySelector("[data-action='clear']").addEventListener("click", () => clearCanvas(true));
  elements.customColor.addEventListener("input", (event) => setColor(event.target.value));
  elements.brushSize.addEventListener("input", (event) => {
    state.size = Number(event.target.value);
    elements.sizeValue.textContent = state.size;
  });
  elements.revealButton.addEventListener("click", reveal);
  elements.practiceButton.addEventListener("click", () => startGame("practice"));

  elements.canvas.addEventListener("pointerdown", pointerDown);
  elements.canvas.addEventListener("pointermove", pointerMove);
  window.addEventListener("pointerup", pointerUp);
  window.addEventListener("keydown", handleKeys);
}

function setColor(color) {
  state.color = color;
  elements.customColor.value = color;
  renderPalette();
}

function setTool(tool) {
  state.tool = tool;
  document.querySelectorAll("[data-tool]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tool === tool);
  });
}

function pushHistory() {
  state.history.push(ctx.getImageData(0, 0, elements.canvas.width, elements.canvas.height));
  if (state.history.length > 25) state.history.shift();
}

function undo() {
  const previous = state.history.pop();
  if (!previous) return;
  ctx.putImageData(previous, 0, 0);
}

function clearCanvas(save) {
  if (save) pushHistory();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, elements.canvas.width, elements.canvas.height);
  if (!save) state.history = [];
  elements.statusLine.textContent = state.mode === "daily" ? "Sketch today's flag from memory." : "Practice mode: draw this flag, then reveal.";
  elements.statusLine.dataset.tone = "";
}

function canvasPoint(event) {
  const rect = elements.canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * elements.canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * elements.canvas.height
  };
}

function pointerDown(event) {
  elements.canvas.setPointerCapture(event.pointerId);
  const point = canvasPoint(event);
  pushHistory();
  state.drawing = true;
  state.start = point;
  state.last = point;
  state.snapshot = ctx.getImageData(0, 0, elements.canvas.width, elements.canvas.height);
  if (state.tool === "fill") {
    floodFill(Math.round(point.x), Math.round(point.y), hexToRgb(state.color));
    state.drawing = false;
    return;
  }
  if (state.tool === "brush" || state.tool === "eraser") drawStroke(point, point);
}

function pointerMove(event) {
  if (!state.drawing) return;
  const point = canvasPoint(event);
  if (state.tool === "brush" || state.tool === "eraser") {
    drawStroke(state.last, point);
    state.last = point;
    return;
  }
  ctx.putImageData(state.snapshot, 0, 0);
  drawShape(state.start, point);
}

function pointerUp() {
  state.drawing = false;
  state.snapshot = null;
}

function drawStroke(from, to) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = state.size;
  ctx.strokeStyle = state.tool === "eraser" ? "#ffffff" : state.color;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.restore();
}

function drawShape(from, to) {
  ctx.save();
  ctx.lineWidth = state.size;
  ctx.strokeStyle = state.color;
  ctx.fillStyle = state.color;
  const x = Math.min(from.x, to.x);
  const y = Math.min(from.y, to.y);
  const w = Math.abs(to.x - from.x);
  const h = Math.abs(to.y - from.y);
  if (state.tool === "rect") ctx.fillRect(x, y, w, h);
  if (state.tool === "circle") {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.tool === "line") {
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.restore();
}

function floodFill(x, y, fill) {
  const image = ctx.getImageData(0, 0, elements.canvas.width, elements.canvas.height);
  const data = image.data;
  const width = image.width;
  const target = pixelAt(data, width, x, y);
  if (colorDistance(target, fill) < 8) return;
  const stack = [[x, y]];
  const seen = new Uint8Array(width * image.height);
  while (stack.length) {
    const [cx, cy] = stack.pop();
    if (cx < 0 || cy < 0 || cx >= width || cy >= image.height) continue;
    const key = cy * width + cx;
    if (seen[key]) continue;
    seen[key] = 1;
    const current = pixelAt(data, width, cx, cy);
    if (colorDistance(current, target) > 34) continue;
    setPixel(data, width, cx, cy, fill);
    stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  ctx.putImageData(image, 0, 0);
}

function reveal() {
  const score = compareCanvases();
  drawResultCanvases();
  elements.resultPanel.classList.remove("hidden");
  elements.matchScore.textContent = `${score}%`;
  elements.scoreMessage.textContent = score >= 90 ? "Excellent memory. Confetti earned." : score >= 70 ? "Close. The big regions are mostly there." : score >= 40 ? "Recognizable, with room to sharpen it." : "Bold. Wrong, but bold.";
  elements.statusLine.textContent = `You matched ${score}% of ${state.flag.country}.`;
  elements.statusLine.dataset.tone = score >= 70 ? "good" : score >= 40 ? "warn" : "bad";
  if (state.mode === "daily") saveDailyResult(score);
  updateStats();
  elements.revealButton.disabled = state.mode === "daily";
}

function loadDailyResult() {
  const result = state.store.daily?.[state.dailyKey];
  if (!result || state.mode !== "daily") return;
  const dailyKey = state.dailyKey;
  elements.statusLine.textContent = "Today's flag is complete. Practice is still open.";
  elements.revealButton.disabled = true;
  elements.todayScore.textContent = `${result.score}%`;
  if (result.image) {
    const image = new Image();
    image.onload = () => {
      if (state.mode !== "daily" || state.dailyKey !== dailyKey) return;
      ctx.drawImage(image, 0, 0, elements.canvas.width, elements.canvas.height);
      drawResultCanvases();
      elements.resultPanel.classList.remove("hidden");
      elements.matchScore.textContent = `${result.score}%`;
      elements.scoreMessage.textContent = "Today's saved result.";
    };
    image.src = result.image;
  }
}

function saveDailyResult(score) {
  state.store.daily = state.store.daily || {};
  if (!state.store.daily[state.dailyKey]) {
    state.store.daily[state.dailyKey] = {
      score,
      code: state.flag.code,
      country: state.flag.country,
      image: elements.canvas.toDataURL("image/png")
    };
    state.store.best = Math.max(Number(state.store.best || 0), score);
    state.store.streak = calculateStreak();
    writeStore();
  }
}

function calculateStreak() {
  let streak = 0;
  const [year, month, day] = state.dailyKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  while (true) {
    const key = todayKey(date);
    if (!state.store.daily?.[key]) break;
    streak += 1;
    date.setDate(date.getDate() - 1);
  }
  return streak;
}

function updateStats() {
  const result = state.store.daily?.[state.dailyKey];
  elements.todayScore.textContent = result ? `${result.score}%` : "-";
  elements.bestScore.textContent = `${Number(state.store.best || 0)}%`;
  elements.streakCount.textContent = Number(state.store.streak || 0);
}

function compareCanvases() {
  const answer = document.createElement("canvas");
  answer.width = elements.canvas.width;
  answer.height = elements.canvas.height;
  const answerCtx = answer.getContext("2d", { willReadFrequently: true });
  renderFlag(answerCtx, answer.width, answer.height, state.flag);
  const yours = ctx.getImageData(0, 0, elements.canvas.width, elements.canvas.height).data;
  const real = answerCtx.getImageData(0, 0, answer.width, answer.height).data;
  let total = 0;
  let earned = 0;
  const step = 12;
  for (let y = 0; y < answer.height; y += step) {
    for (let x = 0; x < answer.width; x += step) {
      const index = (y * answer.width + x) * 4;
      const distance = colorDistance([yours[index], yours[index + 1], yours[index + 2]], [real[index], real[index + 1], real[index + 2]]);
      earned += Math.max(0, 1 - distance / 260);
      total += 1;
    }
  }
  return Math.max(0, Math.min(100, Math.round((earned / total) * 100)));
}

function drawResultCanvases() {
  const yourCtx = elements.yourResult.getContext("2d");
  yourCtx.clearRect(0, 0, elements.yourResult.width, elements.yourResult.height);
  yourCtx.drawImage(elements.canvas, 0, 0, elements.yourResult.width, elements.yourResult.height);
  const answerCtx = elements.answerResult.getContext("2d");
  renderFlag(answerCtx, elements.answerResult.width, elements.answerResult.height, state.flag);
  [elements.yourResult, elements.answerResult].forEach((canvas) => {
    canvas.closest(".result-preview")?.classList.remove("is-empty");
  });
}

function renderFlag(targetCtx, w, h, flag) {
  targetCtx.clearRect(0, 0, w, h);
  flag.draw(targetCtx, w, h);
  targetCtx.strokeStyle = "rgba(0, 0, 0, 0.18)";
  targetCtx.lineWidth = 2;
  targetCtx.strokeRect(1, 1, w - 2, h - 2);
}

function horizontal(targetCtx, w, h, colors) {
  colors.forEach((color, index) => {
    targetCtx.fillStyle = color;
    targetCtx.fillRect(0, (h / colors.length) * index, w, h / colors.length);
  });
}

function vertical(targetCtx, w, h, colors) {
  colors.forEach((color, index) => {
    targetCtx.fillStyle = color;
    targetCtx.fillRect((w / colors.length) * index, 0, w / colors.length, h);
  });
}

function disc(targetCtx, w, h, field, dot, radius, offsetX = 0) {
  targetCtx.fillStyle = field;
  targetCtx.fillRect(0, 0, w, h);
  targetCtx.fillStyle = dot;
  targetCtx.beginPath();
  targetCtx.arc(w * (0.5 + offsetX), h / 2, Math.min(w, h) * radius, 0, Math.PI * 2);
  targetCtx.fill();
}

function nordic(targetCtx, w, h, field, cross) {
  targetCtx.fillStyle = field;
  targetCtx.fillRect(0, 0, w, h);
  targetCtx.fillStyle = cross;
  targetCtx.fillRect(w * 0.28, 0, w * 0.12, h);
  targetCtx.fillRect(0, h * 0.42, w, h * 0.16);
}

function czechia(targetCtx, w, h) {
  horizontal(targetCtx, w, h, ["#ffffff", "#d7141a"]);
  targetCtx.fillStyle = "#11457e";
  targetCtx.beginPath();
  targetCtx.moveTo(0, 0);
  targetCtx.lineTo(w * 0.5, h / 2);
  targetCtx.lineTo(0, h);
  targetCtx.closePath();
  targetCtx.fill();
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16));
}

function pixelAt(data, width, x, y) {
  const index = (y * width + x) * 4;
  return [data[index], data[index + 1], data[index + 2]];
}

function setPixel(data, width, x, y, color) {
  const index = (y * width + x) * 4;
  data[index] = color[0];
  data[index + 1] = color[1];
  data[index + 2] = color[2];
  data[index + 3] = 255;
}

function colorDistance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function handleKeys(event) {
  if (event.ctrlKey && event.key.toLowerCase() === "z") {
    event.preventDefault();
    undo();
  }
  const keyMap = { b: "brush", f: "fill", e: "eraser", r: "rect", c: "circle", l: "line" };
  const tool = keyMap[event.key.toLowerCase()];
  if (tool) setTool(tool);
}

setup();
