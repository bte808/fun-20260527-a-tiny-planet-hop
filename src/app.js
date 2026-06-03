import {
  DIFFICULTIES,
  buildShareText,
  createGame,
  getLocalDateKey,
  requestJump,
  startGame,
  summarizeStageRoute,
  tick,
  togglePause
} from "./game.js?v=20260603a1";

const canvas = document.querySelector("#gameCanvas");
const context = canvas.getContext("2d");
const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");
const jumpButton = document.querySelector("#jumpButton");
const shareButton = document.querySelector("#shareButton");
const screenNote = document.querySelector("#screenNote");
const resultPanel = document.querySelector("#resultPanel");
const resultTitle = document.querySelector("#resultTitle");
const resultCopy = document.querySelector("#resultCopy");
const scoreValue = document.querySelector("#scoreValue");
const timeValue = document.querySelector("#timeValue");
const livesValue = document.querySelector("#livesValue");
const comboValue = document.querySelector("#comboValue");
const bestText = document.querySelector("#bestText");
const seedElement = document.querySelector("#seedText");
const goalText = document.querySelector("#goalText");
const routeText = document.querySelector("#routeText");
const challengeText = document.querySelector("#challengeText");
const challengeButton = document.querySelector("#challengeButton");
const difficultyButtons = [...document.querySelectorAll("[data-difficulty]")];

const activeSeed = resolveChallengeSeed();
let difficulty = resolveChallengeDifficulty();
let game = createGame({ seedText: activeSeed, difficulty });
let lastFrameTime = 0;
let endSaved = false;
let challengeFallbackText = "";

seedElement.textContent = game.seedText;
syncDifficultyButtons();
syncHud();
renderScene();

startButton.addEventListener("click", () => {
  if (game.mode !== "ready") {
    resetRun();
  }
  startGame(game);
  resultPanel.hidden = true;
  syncHud();
});

pauseButton.addEventListener("click", () => {
  togglePause(game);
  syncHud();
});

jumpButton.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  requestJump(game);
  syncHud();
});

jumpButton.addEventListener("click", (event) => {
  event.preventDefault();
  requestJump(game);
  syncHud();
});

canvas.addEventListener("pointerdown", () => {
  if (game.mode === "ended") {
    resetRun();
    startGame(game);
  } else {
    requestJump(game);
  }
  syncHud();
});

shareButton.addEventListener("click", async () => {
  const text = buildShareText(game, getChallengeUrl(game));
  try {
    await navigator.clipboard.writeText(text);
    shareButton.textContent = "Copied";
  } catch {
    resultCopy.textContent = text;
    shareButton.textContent = "Copy blocked";
  }
  window.setTimeout(() => {
    shareButton.textContent = "Copy result";
  }, 1600);
});

challengeButton.addEventListener("click", async () => {
  const url = getChallengeUrl(game);
  try {
    await navigator.clipboard.writeText(url);
    challengeButton.textContent = "Route copied";
  } catch {
    challengeFallbackText = url;
    challengeText.textContent = url;
    challengeButton.textContent = "Copy blocked";
  }
  window.setTimeout(() => {
    challengeFallbackText = "";
    challengeButton.textContent = "Copy route link";
  }, 1600);
});

window.addEventListener("keydown", (event) => {
  if (isInteractiveShortcutTarget(event.target)) {
    return;
  }
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    requestJump(game);
    syncHud();
  }
  if (event.code === "KeyP") {
    togglePause(game);
    syncHud();
  }
  if (event.code === "KeyR") {
    resetRun();
    syncHud();
  }
});

for (const button of difficultyButtons) {
  button.addEventListener("click", () => {
    difficulty = button.dataset.difficulty;
    resetRun();
    syncDifficultyButtons();
    syncHud();
  });
}

window.addEventListener("resize", renderScene);
requestAnimationFrame(loop);

function loop(timestamp) {
  if (!lastFrameTime) {
    lastFrameTime = timestamp;
  }
  const deltaSeconds = (timestamp - lastFrameTime) / 1000;
  lastFrameTime = timestamp;

  tick(game, deltaSeconds);
  if (game.mode === "ended" && !endSaved) {
    saveBestScore();
    showResult();
    endSaved = true;
  }
  syncHud();
  renderScene();
  requestAnimationFrame(loop);
}

function resetRun() {
  game = createGame({ seedText: activeSeed, difficulty });
  endSaved = false;
  resultPanel.hidden = true;
  shareButton.textContent = "Copy result";
  challengeButton.textContent = "Copy route link";
  challengeFallbackText = "";
}

function syncHud() {
  const snapshot = {
    score: game.score,
    timeLeft: game.timeLeft,
    lives: game.lives,
    combo: game.combo,
    mode: game.mode,
    lastEvent: game.lastEvent
  };
  scoreValue.textContent = Math.round(snapshot.score).toLocaleString("en-US");
  timeValue.textContent = snapshot.timeLeft.toFixed(1);
  livesValue.textContent = String(snapshot.lives);
  comboValue.textContent = `x${snapshot.combo}`;
  screenNote.textContent = snapshot.lastEvent;
  pauseButton.disabled = snapshot.mode !== "running" && snapshot.mode !== "paused";
  pauseButton.textContent = snapshot.mode === "paused" ? "Resume" : "Pause";
  startButton.textContent = snapshot.mode === "ended" ? "Run again" : snapshot.mode === "ready" ? "Start run" : "Restart";
  bestText.textContent = Number(localStorage.getItem(bestKey()) ?? 0).toLocaleString("en-US");
  seedElement.textContent = game.seedText;
  goalText.textContent = `${DIFFICULTIES[difficulty].label}: reach sunrise with 3 lives and a clean combo.`;
  routeText.textContent = summarizeStageRoute(game.stage);
  challengeText.textContent = challengeFallbackText || `${DIFFICULTIES[difficulty].label} route ${game.seedText}`;
}

function syncDifficultyButtons() {
  for (const button of difficultyButtons) {
    button.classList.toggle("active", button.dataset.difficulty === difficulty);
  }
}

function saveBestScore() {
  const currentBest = Number(localStorage.getItem(bestKey()) ?? 0);
  if (game.score > currentBest) {
    localStorage.setItem(bestKey(), String(Math.round(game.score)));
  }
}

function showResult() {
  resultPanel.hidden = false;
  const won = game.result === "finished";
  resultTitle.textContent = won ? "Sunrise reached" : game.result === "timeout" ? "Orbit went dark" : "Boots need repair";
  resultCopy.textContent = buildShareText(game, getChallengeUrl(game));
}

function bestKey() {
  return `tiny-planet-hop:${game.seedText}:${difficulty}`;
}

function resolveChallengeSeed() {
  const date = new URLSearchParams(window.location.search).get("date");
  return /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date : getLocalDateKey();
}

function resolveChallengeDifficulty() {
  const requestedDifficulty = new URLSearchParams(window.location.search).get("difficulty");
  return Object.prototype.hasOwnProperty.call(DIFFICULTIES, requestedDifficulty ?? "") ? requestedDifficulty : "breezy";
}

function getChallengeUrl(currentGame) {
  const url = new URL(window.location.href);
  url.searchParams.set("date", currentGame.seedText);
  url.searchParams.set("difficulty", currentGame.difficulty);
  url.searchParams.delete("v");
  url.hash = "";
  return url.toString();
}

function isInteractiveShortcutTarget(target) {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest("button, input, select, textarea, [contenteditable='true']"))
  );
}

function renderScene() {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const width = Math.max(320, Math.round(rect.width));
  const height = Math.max(320, Math.round(rect.height));

  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }

  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawBackground(context, width, height);
  drawPlanetRun(context, width, height);
  drawOverlayText(context, width, height);
}

function drawBackground(ctx, width, height) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#dff6ff");
  sky.addColorStop(0.56, "#f7fbff");
  sky.addColorStop(1, "#e7f7ed");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#102a43";
  for (const star of backgroundStars(width, height)) {
    ctx.globalAlpha = star.alpha;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#f7fbff";
  ctx.fillRect(0, height - 20, width, 20);
}

function drawPlanetRun(ctx, width, height) {
  const layout = getLayout(width, height);
  const { centerX, centerY, planetRadius, orbitRadius } = layout;

  ctx.save();
  ctx.translate(centerX, centerY);
  drawOrbitGuide(ctx, planetRadius, orbitRadius);
  drawObjects(ctx, layout);
  drawPlanet(ctx, planetRadius);
  drawPlayer(ctx, layout);
  ctx.restore();

  drawProgress(ctx, width, height);
}

function drawOrbitGuide(ctx, planetRadius, orbitRadius) {
  ctx.strokeStyle = "rgba(16, 42, 67, 0.16)";
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, orbitRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = "rgba(42, 157, 143, 0.25)";
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, 0, planetRadius + 7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlanet(ctx, radius) {
  ctx.fillStyle = "#2a9d8f";
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#69d2b4";
  drawBlob(ctx, -radius * 0.35, -radius * 0.18, radius * 0.28, radius * 0.16);
  drawBlob(ctx, radius * 0.22, radius * 0.24, radius * 0.36, radius * 0.18);
  ctx.fillStyle = "#245f73";
  drawBlob(ctx, radius * 0.18, -radius * 0.34, radius * 0.18, radius * 0.11);

  ctx.strokeStyle = "rgba(16, 42, 67, 0.2)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
}

function drawObjects(ctx, layout) {
  for (const object of game.stage.objects) {
    const delta = object.position - game.progress;
    if (delta < -80 || delta > game.config.lapDistance * 0.94) {
      continue;
    }
    const point = pointForDistance(layout, object.position, object.altitude ?? 0);

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(point.angle + Math.PI / 2);

    if (object.type === "hazard") {
      drawHazard(ctx, object.kind, object.width);
    } else if (object.type === "star") {
      drawStarbit(ctx, 8, "#ffcf5a");
    } else if (object.type === "ring") {
      drawRing(ctx);
    } else if (object.type === "finish") {
      drawFinish(ctx);
    }
    ctx.restore();
  }
}

function drawHazard(ctx, kind, width) {
  ctx.fillStyle = kind === "spark" ? "#f76f6c" : "#d84a45";
  ctx.strokeStyle = "#102a43";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-width, 4);
  ctx.quadraticCurveTo(0, -22, width, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (kind === "spark") {
    ctx.strokeStyle = "#ffcf5a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.lineTo(1, -22);
    ctx.lineTo(4, -9);
    ctx.lineTo(13, -20);
    ctx.stroke();
  }
}

function drawStarbit(ctx, radius, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = "#102a43";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 10;
    const length = i % 2 === 0 ? radius : radius * 0.46;
    const x = Math.cos(angle) * length;
    const y = Math.sin(angle) * length;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawRing(ctx) {
  ctx.strokeStyle = "#ffcf5a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#102a43";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawFinish(ctx) {
  ctx.fillStyle = "#f7fbff";
  ctx.fillRect(-4, -38, 8, 46);
  ctx.fillStyle = "#ffcf5a";
  ctx.beginPath();
  ctx.moveTo(4, -36);
  ctx.lineTo(34, -26);
  ctx.lineTo(4, -14);
  ctx.closePath();
  ctx.fill();
}

function drawPlayer(ctx, layout) {
  const point = pointForAngle(layout, -Math.PI / 2, game.height + 20);
  if (game.invulnerable > 0 && Math.floor(game.invulnerable * 16) % 2 === 0) {
    return;
  }

  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(point.angle + Math.PI / 2);
  ctx.fillStyle = "#102a43";
  ctx.fillRect(-10, 9, 7, 10);
  ctx.fillRect(3, 9, 7, 10);
  ctx.fillStyle = "#f7fbff";
  ctx.strokeStyle = "#102a43";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -12, 28, 26, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#74d6ff";
  ctx.beginPath();
  ctx.arc(0, -18, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#102a43";
  ctx.beginPath();
  ctx.arc(5, -18, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProgress(ctx, width, height) {
  const progressWidth = Math.min(width - 48, 520);
  const x = (width - progressWidth) / 2;
  const y = height - 36;
  ctx.fillStyle = "rgba(16, 42, 67, 0.12)";
  ctx.fillRect(x, y, progressWidth, 9);
  ctx.fillStyle = "#ffcf5a";
  ctx.fillRect(x, y, progressWidth * Math.min(1, game.progress / game.config.totalDistance), 9);
  ctx.fillStyle = "#102a43";
  ctx.font = "700 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${Math.round((game.progress / game.config.totalDistance) * 100)}% to sunrise`, width / 2, y - 8);
}

function drawOverlayText(ctx, width, height) {
  if (game.mode === "running") {
    return;
  }

  const title =
    game.mode === "paused"
      ? "Paused"
      : game.mode === "ended"
        ? game.lastEvent
        : "Tap, Space, or Jump";
  const subtitle =
    game.mode === "ended"
      ? `${Math.round(game.score).toLocaleString("en-US")} points`
      : "Clear craters, collect starbits, keep the combo alive.";
  const subtitleLines =
    width < 460 && game.mode !== "ended" ? ["Clear craters, collect starbits,", "keep the combo alive."] : [subtitle];
  const panelWidth = Math.min(300, width - 32);
  const panelHeight = subtitleLines.length > 1 ? 110 : 92;
  const panelX = width / 2 - panelWidth / 2;
  const panelY = height * 0.22 - panelHeight / 2;

  ctx.fillStyle = "rgba(247, 251, 255, 0.9)";
  ctx.strokeStyle = "rgba(16, 42, 67, 0.2)";
  ctx.lineWidth = 2;
  roundRect(ctx, panelX, panelY, panelWidth, panelHeight, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#102a43";
  ctx.font = `${width < 460 ? "800 21px" : "800 24px"} system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(title, width / 2, panelY + 42);
  ctx.font = `${width < 460 ? "700 12px" : "600 13px"} system-ui, sans-serif`;
  subtitleLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, panelY + 68 + index * 18);
  });
}

function getLayout(width, height) {
  const planetRadius = Math.max(92, Math.min(width * 0.22, height * 0.24, 170));
  return {
    centerX: width / 2,
    centerY: height * 0.56,
    planetRadius,
    orbitRadius: planetRadius + 34
  };
}

function pointForDistance(layout, position, altitude) {
  const relative = (position - game.progress) / game.config.lapDistance;
  const angle = -Math.PI / 2 + relative * Math.PI * 2;
  return pointForAngle(layout, angle, altitude + 22);
}

function pointForAngle(layout, angle, altitude) {
  const radius = layout.orbitRadius + altitude;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    angle
  };
}

function backgroundStars(width, height) {
  const seed = game.seedText.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return Array.from({ length: 24 }, (_, index) => {
    const x = ((index * 89 + seed * 7) % 1000) / 1000;
    const y = ((index * 47 + seed * 3) % 1000) / 1000;
    return {
      x: x * width,
      y: y * height * 0.45 + 16,
      radius: 1.2 + ((index + seed) % 4) * 0.4,
      alpha: 0.12 + ((index + seed) % 5) * 0.04
    };
  });
}

function drawBlob(ctx, x, y, width, height) {
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, -0.25, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}
