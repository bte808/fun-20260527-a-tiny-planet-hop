export const DIFFICULTIES = {
  breezy: {
    label: "Breezy",
    timeLimit: 45,
    totalDistance: 2100,
    lapDistance: 560,
    baseSpeed: 120,
    acceleration: 5.8,
    hazardGap: 152,
    starGap: 54,
    gravity: 880,
    jumpVelocity: 410
  },
  comet: {
    label: "Comet",
    timeLimit: 42,
    totalDistance: 2250,
    lapDistance: 560,
    baseSpeed: 136,
    acceleration: 7.2,
    hazardGap: 136,
    starGap: 50,
    gravity: 930,
    jumpVelocity: 426
  },
  meteor: {
    label: "Meteor",
    timeLimit: 39,
    totalDistance: 2360,
    lapDistance: 560,
    baseSpeed: 150,
    acceleration: 8.6,
    hazardGap: 122,
    starGap: 46,
    gravity: 980,
    jumpVelocity: 444
  }
};

export function getLocalDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${lookup.year}-${lookup.month}-${lookup.day}`;
}

export function buildStage(seedText = getLocalDateKey(), difficulty = "breezy") {
  const config = resolveDifficulty(difficulty);
  const random = mulberry32(hashSeed(`${seedText}:${difficulty}:tiny-planet-hop`));
  const hazards = [];
  const stars = [];
  const rings = [];

  let hazardPosition = 210 + random() * 32;
  let hazardIndex = 0;
  while (hazardPosition < config.totalDistance - 150) {
    const width = 18 + Math.floor(random() * 12);
    hazards.push({
      id: `h-${hazardIndex}`,
      type: "hazard",
      kind: random() > 0.64 ? "spark" : "crater",
      position: Math.round(hazardPosition),
      width
    });
    hazardPosition += config.hazardGap + (random() - 0.5) * 38;
    hazardIndex += 1;
  }

  let starPosition = 92 + random() * 24;
  let starIndex = 0;
  while (starPosition < config.totalDistance - 100) {
    const tooCloseToHazard = hazards.some((hazard) => Math.abs(hazard.position - starPosition) < 30);
    if (!tooCloseToHazard) {
      stars.push({
        id: `s-${starIndex}`,
        type: "star",
        position: Math.round(starPosition),
        altitude: random() > 0.68 ? 66 : 18,
        points: 70
      });
      starIndex += 1;
    }
    starPosition += config.starGap + (random() - 0.5) * 20;
  }

  for (let position = 470; position < config.totalDistance - 220; position += 520) {
    rings.push({
      id: `r-${rings.length}`,
      type: "ring",
      position: Math.round(position + (random() - 0.5) * 48),
      altitude: 82,
      points: 180
    });
  }

  const finish = {
    id: "finish",
    type: "finish",
    position: config.totalDistance
  };

  return {
    seedText,
    difficulty,
    config,
    hazards,
    stars,
    rings,
    objects: [...hazards, ...stars, ...rings, finish].sort((left, right) => left.position - right.position)
  };
}

export function createGame(options = {}) {
  const seedText = options.seedText ?? getLocalDateKey();
  const difficulty = options.difficulty ?? "breezy";
  const stage = buildStage(seedText, difficulty);

  return {
    mode: "ready",
    seedText,
    difficulty,
    stage,
    config: stage.config,
    progress: 0,
    height: 0,
    verticalVelocity: 0,
    grounded: true,
    lives: 3,
    score: 0,
    combo: 1,
    elapsed: 0,
    timeLeft: stage.config.timeLimit,
    invulnerable: 0,
    collected: new Set(),
    clearedHazards: new Set(),
    events: [],
    lastEvent: "Ready to hop.",
    result: null
  };
}

export function startGame(game) {
  if (game.mode === "ended") {
    return createGame({ seedText: game.seedText, difficulty: game.difficulty });
  }
  game.mode = "running";
  game.lastEvent = "Run started. Jump the red craters.";
  return game;
}

export function togglePause(game) {
  if (game.mode === "running") {
    game.mode = "paused";
    game.lastEvent = "Paused.";
  } else if (game.mode === "paused") {
    game.mode = "running";
    game.lastEvent = "Back in orbit.";
  }
  return game;
}

export function requestJump(game) {
  if (game.mode === "ready") {
    startGame(game);
  }
  if (game.mode !== "running" || !game.grounded) {
    return false;
  }
  game.verticalVelocity = game.config.jumpVelocity;
  game.grounded = false;
  game.height = 1;
  game.lastEvent = "Hop!";
  return true;
}

export function tick(game, rawDeltaSeconds, input = {}) {
  if (input.jump) {
    requestJump(game);
  }
  if (game.mode !== "running") {
    return getSnapshot(game);
  }

  const deltaSeconds = clamp(rawDeltaSeconds, 0, 0.05);
  const oldProgress = game.progress;
  const speed =
    game.config.baseSpeed +
    Math.min(56, game.progress * (game.config.acceleration / 100)) +
    Math.min(28, (game.combo - 1) * 2.3);

  game.elapsed += deltaSeconds;
  game.timeLeft = Math.max(0, game.config.timeLimit - game.elapsed);
  game.progress += speed * deltaSeconds;
  game.invulnerable = Math.max(0, game.invulnerable - deltaSeconds);

  updateJumpPhysics(game, deltaSeconds);
  collectStarsAndRings(game);
  resolveHazards(game, oldProgress);
  resolveEndState(game);

  return getSnapshot(game);
}

export function getSnapshot(game) {
  return {
    mode: game.mode,
    seedText: game.seedText,
    difficulty: game.difficulty,
    progress: game.progress,
    progressRatio: clamp(game.progress / game.config.totalDistance, 0, 1),
    height: game.height,
    grounded: game.grounded,
    lives: game.lives,
    score: game.score,
    combo: game.combo,
    timeLeft: game.timeLeft,
    invulnerable: game.invulnerable,
    result: game.result,
    lastEvent: game.lastEvent,
    collectedCount: game.collected.size,
    clearedHazardCount: game.clearedHazards.size,
    totalHazards: game.stage.hazards.length,
    totalStars: game.stage.stars.length + game.stage.rings.length
  };
}

export function buildShareText(game, challengeUrl = "") {
  const snapshot = getSnapshot(game);
  const resultText =
    snapshot.result === "finished"
      ? "reached sunrise"
      : snapshot.result === "timeout"
        ? "ran out of time"
        : snapshot.result === "crashed"
          ? "lost the orbit"
          : "still hopping";

  const urlText = challengeUrl ? ` Play this route: ${challengeUrl}` : "";

  return `Tiny Planet Hop ${game.seedText} ${DIFFICULTIES[game.difficulty].label}: ${snapshot.score} pts, ${snapshot.collectedCount}/${snapshot.totalStars} starbits, ${snapshot.clearedHazardCount}/${snapshot.totalHazards} craters cleared, ${resultText}.${urlText}`;
}

export function summarizeStageRoute(stage) {
  const pickupCount = stage.stars.length + stage.rings.length;
  return `${stage.hazards.length} hazards, ${pickupCount} pickups, ${stage.rings.length} sky rings`;
}

function updateJumpPhysics(game, deltaSeconds) {
  if (game.grounded) {
    game.height = 0;
    return;
  }

  game.verticalVelocity -= game.config.gravity * deltaSeconds;
  game.height += game.verticalVelocity * deltaSeconds;

  if (game.height <= 0) {
    game.height = 0;
    game.verticalVelocity = 0;
    game.grounded = true;
  }
}

function collectStarsAndRings(game) {
  for (const item of [...game.stage.stars, ...game.stage.rings]) {
    if (game.collected.has(item.id)) {
      continue;
    }

    const distance = Math.abs(item.position - game.progress);
    const altitudeMatch = Math.abs(item.altitude - game.height);
    if (distance < 22 && altitudeMatch < 44) {
      game.collected.add(item.id);
      const comboBonus = Math.min(8, game.combo) * 9;
      game.score += item.points + comboBonus;
      game.combo = Math.min(15, game.combo + (item.type === "ring" ? 2 : 1));
      game.lastEvent = item.type === "ring" ? "Clean sky ring!" : "Starbit!";
      game.events.push({ type: item.type, id: item.id, score: game.score });
    }
  }
}

function resolveHazards(game, oldProgress) {
  for (const hazard of game.stage.hazards) {
    if (game.clearedHazards.has(hazard.id)) {
      continue;
    }

    const hitRange = hazard.width + 3;
    const distance = Math.abs(hazard.position - game.progress);
    if (distance < hitRange && game.height < 20 && game.invulnerable <= 0) {
      game.clearedHazards.add(hazard.id);
      game.lives -= 1;
      game.combo = 1;
      game.invulnerable = 0.9;
      game.score = Math.max(0, game.score - 80);
      game.lastEvent = hazard.kind === "spark" ? "Spark clipped the boots." : "Crater bump.";
      game.events.push({ type: "hit", id: hazard.id, lives: game.lives });
      continue;
    }

    if (oldProgress <= hazard.position && game.progress > hazard.position + hitRange) {
      game.clearedHazards.add(hazard.id);
      game.score += 42 + game.combo * 13;
      game.combo = Math.min(15, game.combo + 1);
      game.lastEvent = "Clean hop!";
      game.events.push({ type: "clear", id: hazard.id, score: game.score });
    }
  }
}

function resolveEndState(game) {
  if (game.mode !== "running") {
    return;
  }

  if (game.lives <= 0) {
    endGame(game, "crashed");
    return;
  }

  if (game.progress >= game.config.totalDistance) {
    game.progress = game.config.totalDistance;
    game.score += Math.round(game.timeLeft * 18) + game.lives * 220;
    endGame(game, "finished");
    return;
  }

  if (game.timeLeft <= 0) {
    endGame(game, "timeout");
  }
}

function endGame(game, result) {
  game.mode = "ended";
  game.result = result;
  if (result === "finished") {
    game.lastEvent = "Sunrise gate reached.";
  } else if (result === "timeout") {
    game.lastEvent = "The orbit went dark.";
  } else {
    game.lastEvent = "No boots left.";
  }
}

function resolveDifficulty(difficulty) {
  return DIFFICULTIES[difficulty] ?? DIFFICULTIES.breezy;
}

function hashSeed(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  return function nextRandom() {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
