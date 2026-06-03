import assert from "node:assert/strict";
import {
  DIFFICULTIES,
  buildShareText,
  buildStage,
  createGame,
  getLocalDateKey,
  requestJump,
  startGame,
  summarizeStageRoute,
  tick
} from "../src/game.js";

const seed = "2026-05-27";

for (const difficulty of Object.keys(DIFFICULTIES)) {
  const first = buildStage(seed, difficulty);
  const second = buildStage(seed, difficulty);
  assert.deepEqual(first.objects, second.objects, `${difficulty} stage is deterministic`);
  assert.ok(first.hazards.length >= 11, `${difficulty} has enough hazards`);
  assert.ok(first.stars.length >= 20, `${difficulty} has enough starbits`);
  assert.ok(first.rings.length >= 3, `${difficulty} has sky rings`);
  assert.equal(first.objects.at(-1).type, "finish", `${difficulty} ends with a finish gate`);
  assert.match(summarizeStageRoute(first), /^\d+ hazards, \d+ pickups, \d+ sky rings$/);
}

const defaultDate = getLocalDateKey(new Date("2026-05-26T18:00:00.000Z"));
assert.equal(defaultDate, "2026-05-27", "local date helper uses Asia/Shanghai");

let game = createGame({ seedText: seed, difficulty: "breezy" });
assert.equal(game.mode, "ready", "game starts ready");
assert.equal(requestJump(game), true, "jump from ready starts the run");
assert.equal(game.mode, "running", "jump starts running mode");
assert.ok(game.height > 0, "jump lifts the runner");

const hitGame = createGame({ seedText: seed, difficulty: "breezy" });
startGame(hitGame);
const firstHazard = hitGame.stage.hazards[0];
hitGame.progress = firstHazard.position - 3;
tick(hitGame, 1 / 60);
assert.equal(hitGame.lives, 2, "ground contact near a hazard costs one life");
assert.equal(hitGame.clearedHazards.has(firstHazard.id), true, "hit hazard is marked resolved");

const skilled = playSkilledRun(seed, "breezy");
assert.equal(skilled.result, "finished", "skilled breezy play reaches the sunrise gate");
assert.ok(skilled.score > 1200, "finished run earns a meaningful score");
assert.ok(skilled.lives >= 1, "finished run preserves at least one life");

const share = buildShareText(skilled, "https://example.test/tiny-planet-hop/?date=2026-05-27&difficulty=breezy");
assert.match(share, /Tiny Planet Hop 2026-05-27 Breezy/);
assert.match(share, /reached sunrise/);
assert.match(share, /Play this route: https:\/\/example\.test\/tiny-planet-hop\/\?date=2026-05-27&difficulty=breezy/);

console.log("Smoke tests passed: deterministic daily stages, route summary, controls, hazard resolution, finish flow, and challenge share text.");

function playSkilledRun(seedText, difficulty) {
  const run = createGame({ seedText, difficulty });
  startGame(run);

  for (let frame = 0; frame < 6000 && run.mode === "running"; frame += 1) {
    const jump = shouldJump(run);
    tick(run, 1 / 60, { jump });
  }

  return run;
}

function shouldJump(run) {
  if (!run.grounded) {
    return false;
  }

  const nextHazard = run.stage.hazards.find(
    (hazard) => !run.clearedHazards.has(hazard.id) && hazard.position > run.progress
  );
  const nextRing = run.stage.rings.find((ring) => !run.collected.has(ring.id) && ring.position > run.progress);

  const hazardLead = nextHazard ? nextHazard.position - run.progress : Number.POSITIVE_INFINITY;
  const ringLead = nextRing ? nextRing.position - run.progress : Number.POSITIVE_INFINITY;

  return (hazardLead > 34 && hazardLead < 72) || (ringLead > 44 && ringLead < 84);
}
