import { COLS, ROWS, TILE, FLOOR, WALL, HAY, createLevel, keyOf, traceExplosion } from "./level.js";
import { LEVELS } from "./levels.js";
import { chooseEnemyMove } from "./enemy-ai.js";
import {
  UPGRADE_LIMITS,
  completeLevel,
  isLevelUnlocked,
  loadoutForLevel,
  normalizeProgress,
} from "./campaign.js";
import { KEY_DIRECTIONS, directionFromOffset, isGameKeyEvent } from "./input.js";
import { addLeaderboardEntry, normalizePlayerName } from "./leaderboard.js";
import {
  CARDINAL_DIRECTIONS,
  advanceStep,
  createGridActor,
  getActorCell,
  getRenderPosition,
  tryReverseStep,
  tryStartStep,
} from "./grid-motion.js";

const canvas = document.querySelector("#gameCanvas");
const context = canvas.getContext("2d");
context.imageSmoothingEnabled = false;

function loadArt(source) {
  const image = new Image();
  image.decoding = "async";
  image.src = source;
  return image;
}

const art = {
  farm: loadArt("./assets/kenney/tiny-farm/tilemap.png"),
  pig: loadArt("./assets/kenney/animals/pig.png"),
  chicken: loadArt("./assets/kenney/animals/chicken.png"),
  goat: loadArt("./assets/kenney/animals/goat.png"),
  cow: loadArt("./assets/kenney/animals/cow.png"),
  maeveChicken: loadArt("./assets/maeve/chicken-red.png"),
  maeveCow: loadArt("./assets/maeve/cow-male-brown.png"),
  maeveCrops: loadArt("./assets/maeve/spring-crops.png"),
  maeveFences: loadArt("./assets/maeve/fences.png"),
};

const ITEM_CROP_FRAMES = Object.freeze({
  bomb: { col: 5, row: 0 },
  flame: { col: 5, row: 4 },
  speed: { col: 3, row: 2 },
});

const ENEMY_BASE_SPEED = Object.freeze({
  rooster: 2.25,
  cow: 1.85,
  goat: 1.75,
});

const DIRECTION_NAMES = Object.freeze({
  "0,-1": "up",
  "0,1": "down",
  "-1,0": "left",
  "1,0": "right",
});
const TURN_BUFFER_SECONDS = 0.22;
const RESULT_CLICK_GUARD_MS = 600;
const COW_CHARGE_BOOST = 1.45;
const ESCAPE_BONUS = 500;
const overlay = document.querySelector("#gameOverlay");
const overlayKicker = document.querySelector("#overlayKicker");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayText = document.querySelector("#overlayText");
const overlayButton = document.querySelector("#overlayButton");
const exitButton = document.querySelector("#exitButton");
const dPad = document.querySelector("#dPad");
const pauseButton = document.querySelector("#pauseButton");
const soundButton = document.querySelector("#soundButton");
const touchBomb = document.querySelector("#touchBomb");
const toast = document.querySelector("#gameToast");
const levelMap = document.querySelector("#levelMap");
const playerNameInput = document.querySelector("#playerName");
const levelName = document.querySelector("#levelName");
const levelTagline = document.querySelector("#levelTagline");
const missionNumber = document.querySelector("#missionNumber");
const missionText = document.querySelector("#missionText");
const rankingLevelName = document.querySelector("#rankingLevelName");
const leaderboardList = document.querySelector("#leaderboardList");

const hud = {
  lives: document.querySelector("#livesValue"),
  bombs: document.querySelector("#bombsValue"),
  range: document.querySelector("#rangeValue"),
  score: document.querySelector("#scoreValue"),
  time: document.querySelector("#timeValue"),
  key: document.querySelector("#keyValue"),
};

const controls = { up: false, down: false, left: false, right: false };
const controlOrder = { up: 0, down: 0, left: 0, right: 0 };
let controlSequence = 0;
// Scores from v1 were earned under other rules, so they are kept but not compared.
const LEADERBOARDS_STORAGE_KEY = "bomberPigLeaderboards:v2";
const OLD_LEADERBOARDS_STORAGE_KEY = "bomberPigLeaderboards:v1";
const PROGRESS_STORAGE_KEY = "bomberPigProgress:v1";
const PLAYER_NAME_STORAGE_KEY = "bomberPigPlayerName";
const SELECTED_LEVEL_STORAGE_KEY = "bomberPigSelectedLevel";
const MUTED_STORAGE_KEY = "bomberPigMuted";
const game = {
  state: "menu",
  levelIndex: 0,
  playerName: "Хрю",
  leaderboards: {},
  progress: { completed: [], loadouts: {} },
  hasKey: false,
  advanceAfterWin: false,
  grid: [],
  hidden: Object.create(null),
  playerSpawn: { col: 1, row: 1 },
  player: null,
  enemies: [],
  bombs: [],
  explosions: [],
  items: [],
  exit: null,
  score: 0,
  time: 180,
  lastFrame: performance.now(),
  animationTime: 0,
  queuedDirection: null,
  turnBufferTime: 0,
  muted: false,
  toastTimer: 0,
  audioContext: null,
  resultShownAt: -Infinity,
};

function setState(state) {
  game.state = state;
  // Styles show the level picker in the menu and the HUD during a round.
  document.body.dataset.screen = state === "playing" || state === "paused" ? "game" : "menu";
  if (document.body.dataset.screen === "menu") {
    game.toastTimer = 0;
    toast.classList.remove("is-visible");
  }
}

function currentLevel() {
  return LEVELS[game.levelIndex] ?? LEVELS[0];
}

function readStored(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The game stays playable when browser storage is unavailable.
  }
}

function loadProgress() {
  const stored = readStored(PROGRESS_STORAGE_KEY);
  if (Array.isArray(stored.completed)) return normalizeProgress(stored, LEVELS);
  // Levels won before the campaign existed stay open.
  const oldScores = readStored(OLD_LEADERBOARDS_STORAGE_KEY);
  const completed = LEVELS.filter(({ id }) => oldScores[id]?.length > 0).map(({ id }) => id);
  return normalizeProgress({ completed }, LEVELS);
}

function formatClock(secondsValue) {
  const seconds = Math.max(0, Math.ceil(secondsValue));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function renderLeaderboard() {
  const level = currentLevel();
  const entries = Array.isArray(game.leaderboards[level.id]) ? game.leaderboards[level.id] : [];
  rankingLevelName.textContent = level.name;
  leaderboardList.replaceChildren();

  if (entries.length === 0) {
    const row = document.createElement("tr");
    row.className = "empty-ranking";
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = "Здесь появится первый побег";
    row.append(cell);
    leaderboardList.append(row);
    return;
  }

  entries.forEach((entry, index) => {
    const row = document.createElement("tr");
    const values = [index + 1, entry.name, Number(entry.score).toLocaleString("ru-RU"), formatClock(entry.timeLeft)];
    for (const value of values) {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.append(cell);
    }
    leaderboardList.append(row);
  });
}

function updateMission() {
  let text = "Найди в сене ключ и ворота";
  if (game.hasKey) text = game.exit ? "Беги к воротам!" : "Ключ есть. Теперь найди ворота";
  else if (game.exit) text = "Ворота найдены. Нужен ключ";
  missionText.textContent = text;
}

function updateLevelInterface() {
  const level = currentLevel();
  levelName.textContent = `${level.number}. ${level.name}`;
  levelTagline.textContent = level.hint;
  missionNumber.textContent = String(level.number);
  updateMission();
  renderLeaderboard();
  renderLevelMap();
}

function renderLevelMap() {
  levelMap.replaceChildren(...LEVELS.map((level, index) => {
    const unlocked = isLevelUnlocked(game.progress, LEVELS, index);
    const completed = game.progress.completed.includes(level.id);
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = unlocked ? level.icon : "🔒";
    button.disabled = !unlocked;
    button.title = unlocked ? level.name : "Сначала сбеги с предыдущего уровня";
    button.setAttribute("aria-label", `Уровень ${level.number}. ${level.name}${unlocked ? "" : ", закрыт"}${completed ? ", пройден" : ""}`);
    if (index === game.levelIndex) button.setAttribute("aria-current", "step");
    item.classList.toggle("is-completed", completed);
    button.addEventListener("click", () => selectLevel(index));
    item.append(button);
    return item;
  }));
}

function selectLevel(index) {
  game.levelIndex = index;
  game.advanceAfterWin = false;
  setState("menu");
  try {
    localStorage.setItem(SELECTED_LEVEL_STORAGE_KEY, currentLevel().id);
  } catch {
    // Local persistence is optional.
  }
  resetGame();
  showLevelMenu();
}

function setSetupLocked(locked) {
  playerNameInput.disabled = locked;
}

function showLevelMenu() {
  const level = currentLevel();
  showOverlay({
    kicker: `ПОБЕГ: УРОВЕНЬ ${level.number} ИЗ ${LEVELS.length}`,
    title: `<em>${level.name}</em>`,
    text: `${level.story} ${level.hint}`,
    button: "БЕЖАТЬ",
  });
}

function makePlayer() {
  return createGridActor(game.playerSpawn.col, game.playerSpawn.row, {
    radius: 0.3,
    lives: 3,
    ...loadoutForLevel(game.progress, currentLevel()),
    invulnerable: 0,
    facing: "down",
  });
}

function resetGame() {
  const levelConfig = currentLevel();
  const levelState = createLevel(levelConfig.seed, {
    ...levelConfig,
    secretSeed: Math.floor(Math.random() * 2 ** 31),
  });
  game.grid = levelState.grid;
  game.hidden = levelState.hidden;
  game.playerSpawn = levelState.playerSpawn;
  game.player = makePlayer();
  game.enemies = levelState.enemySpawns.map((spawn) => createGridActor(spawn.col, spawn.row, {
    radius: 0.28,
    speed: (ENEMY_BASE_SPEED[spawn.type] ?? 2.05) * levelConfig.enemySpeed,
    type: spawn.type,
    moodOffset: (spawn.col * 0.37 + spawn.row * 0.61) % Math.PI,
  }));
  game.bombs = [];
  game.explosions = [];
  game.items = [];
  game.exit = null;
  game.hasKey = false;
  game.score = 0;
  game.time = levelConfig.time;
  releaseControls();
  updateLevelInterface();
  updateHud();
}

function startGame() {
  unlockAudio();
  game.playerName = normalizePlayerName(playerNameInput.value);
  playerNameInput.value = game.playerName;
  try {
    localStorage.setItem(PLAYER_NAME_STORAGE_KEY, game.playerName);
    localStorage.setItem(SELECTED_LEVEL_STORAGE_KEY, currentLevel().id);
  } catch {
    // Local persistence is optional.
  }
  resetGame();
  setState("playing");
  game.advanceAfterWin = false;
  setSetupLocked(true);
  pauseButton.textContent = "Ⅱ";
  hideOverlay();
  canvas.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  game.lastFrame = performance.now();
  playSound("start");
}

function showOverlay({ kicker, title, text, button, canExit = false }) {
  overlayKicker.textContent = kicker;
  overlayTitle.innerHTML = title;
  overlayText.textContent = text;
  overlayButton.innerHTML = `<span>▶</span> ${button}`;
  exitButton.hidden = !canExit;
  overlay.classList.toggle("is-result", game.state === "won" || game.state === "lost");
  overlay.classList.add("is-visible");
  levelMap.hidden = game.state === "paused";
  overlayButton.focus({ preventScroll: true });
}

function hideOverlay() {
  overlay.classList.remove("is-visible");
}

function togglePause(forcePause = false) {
  if (game.state === "menu" || game.state === "won" || game.state === "lost") return;
  if (game.state === "playing" || forcePause) {
    setState("paused");
    releaseControls();
    showOverlay({
      kicker: "ПЕРЕРЫВ НА ОБЕД",
      title: "Игра<br /><em>на паузе</em>",
      text: "Ферма подождёт. Возвращайся, когда будешь готов продолжить.",
      button: "ПРОДОЛЖИТЬ",
      canExit: true,
    });
    pauseButton.textContent = "▶";
  } else {
    setState("playing");
    hideOverlay();
    pauseButton.textContent = "Ⅱ";
    game.lastFrame = performance.now();
    canvas.focus({ preventScroll: true });
  }
}

function exitToMenu() {
  setState("menu");
  game.advanceAfterWin = false;
  pauseButton.textContent = "Ⅱ";
  setSetupLocked(false);
  resetGame();
  showLevelMenu();
}

function finishGame(won, { timeUp = false } = {}) {
  setState(won ? "won" : "lost");
  game.resultShownAt = performance.now();
  setSetupLocked(false);
  if (won) {
    game.score += ESCAPE_BONUS + Math.ceil(game.time) * 10;
    game.progress = completeLevel(game.progress, LEVELS, game.levelIndex, game.player);
    writeStored(PROGRESS_STORAGE_KEY, game.progress);
    const result = addLeaderboardEntry(game.leaderboards, currentLevel().id, {
      name: game.playerName,
      score: game.score,
      timeLeft: game.time,
    });
    game.leaderboards = result.leaderboards;
    game.advanceAfterWin = game.levelIndex < LEVELS.length - 1;
    writeStored(LEADERBOARDS_STORAGE_KEY, game.leaderboards);
    renderLeaderboard();
    renderLevelMap();
    playSound("win");
    showOverlay({
      kicker: game.advanceAfterWin ? "ВОРОТА ПОЗАДИ" : "ПОБЕГ УДАЛСЯ",
      title: game.advanceAfterWin ? "Хрю стала<br /><em>ближе к свободе</em>" : "Хрю<br /><em>на свободе!</em>",
      text: `${game.advanceAfterWin ? "Усиления остаются с тобой." : "Ферма осталась за холмом, впереди целый мир."} Счёт: ${game.score.toLocaleString("ru-RU")}. Место в рейтинге уровня: ${result.placement}.`,
      button: game.advanceAfterWin ? "ДАЛЬШЕ" : "СЫГРАТЬ ЕЩЁ",
    });
  } else {
    game.advanceAfterWin = false;
    playSound("lose");
    showOverlay({
      kicker: timeUp ? "ФЕРМЕР ПРОСНУЛСЯ" : "ПОБЕГ СОРВАЛСЯ",
      title: "Хрю вернули<br /><em>в загон</em>",
      text: `Счёт: ${game.score.toLocaleString("ru-RU")}. ${timeUp ? "В следующий раз ищи ключ быстрее." : "Не стой на линии огня и держись подальше от сторожей."}`,
      button: "ЕЩЁ ПОПЫТКА",
    });
  }
  updateHud();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  game.toastTimer = 1.8;
}

function updateHud() {
  if (!game.player) return;
  hud.lives.textContent = String(game.player.lives);
  hud.bombs.textContent = String(game.player.bombCapacity);
  hud.range.textContent = String(game.player.blastRange);
  hud.score.textContent = String(game.score).padStart(5, "0");
  hud.key.textContent = game.hasKey ? "ЕСТЬ" : "НЕТ";
  hud.time.textContent = formatClock(game.time);
}

function bombAt(col, row) {
  return game.bombs.find((bomb) => bomb.col === col && bomb.row === row);
}

function isBlocked(col, row) {
  const tile = game.grid[row]?.[col] ?? WALL;
  if (tile === WALL || tile === HAY) return true;
  return Boolean(bombAt(col, row));
}

function canEnterCell(col, row) {
  return !isBlocked(col, row);
}

function setControl(direction, pressed) {
  controls[direction] = pressed;
  if (pressed) {
    controlOrder[direction] = ++controlSequence;
    game.queuedDirection = direction;
    game.turnBufferTime = TURN_BUFFER_SECONDS;
  }
}

function releaseControls() {
  for (const direction of Object.keys(controls)) controls[direction] = false;
  game.queuedDirection = null;
  game.turnBufferTime = 0;
  setTouchDirection(null);
}

function heldDirections() {
  return Object.keys(controls)
    .filter((direction) => controls[direction])
    .sort((a, b) => controlOrder[b] - controlOrder[a]);
}

function movementCandidates() {
  const held = heldDirections();
  if (!game.queuedDirection || game.turnBufferTime <= 0) return held;
  return [game.queuedDirection, ...held.filter((direction) => direction !== game.queuedDirection)];
}

/** Turns the pig around at once when the freshest input points back. */
function reversePlayerStep(player) {
  const [name] = movementCandidates();
  const wanted = CARDINAL_DIRECTIONS[name];
  if (!wanted || !player.moving) return;
  if (wanted.x !== -player.direction.x || wanted.y !== -player.direction.y) return;
  if (!tryReverseStep(player, canEnterCell)) return;
  player.facing = name;
  if (game.queuedDirection === name) {
    game.queuedDirection = null;
    game.turnBufferTime = 0;
  }
}

function startPlayerStep(player) {
  for (const name of movementCandidates()) {
    const direction = CARDINAL_DIRECTIONS[name];
    if (!tryStartStep(player, direction, canEnterCell)) continue;
    player.facing = name;
    if (game.queuedDirection === name) {
      game.queuedDirection = null;
      game.turnBufferTime = 0;
    }
    return true;
  }
  return false;
}

function updatePlayer(delta) {
  const player = game.player;
  if (game.turnBufferTime > 0) {
    game.turnBufferTime = Math.max(0, game.turnBufferTime - delta);
    if (game.turnBufferTime === 0) game.queuedDirection = null;
  }
  reversePlayerStep(player);
  let remainingDistance = player.speed * delta;
  let steps = 0;
  while (remainingDistance > 0 && steps < 4) {
    if (!player.moving && !startPlayerStep(player)) break;
    remainingDistance = advanceStep(player, remainingDistance);
    steps += 1;
  }
}

function updateEnemies(delta) {
  // Guards lose the trail for a moment after catching the pig.
  const target = game.player.invulnerable > 0 ? null : getActorCell(game.player, { nearest: true });
  for (const enemy of game.enemies) {
    let remainingTime = delta;
    let steps = 0;
    while (remainingTime > 0 && steps < 4) {
      if (!enemy.moving) {
        const { direction, alert } = chooseEnemyMove(enemy, target, canEnterCell);
        enemy.alert = alert;
        if (!direction || !tryStartStep(enemy, direction, canEnterCell)) break;
      }
      const speed = enemy.speed * (enemy.alert && enemy.type === "cow" ? COW_CHARGE_BOOST : 1);
      remainingTime = advanceStep(enemy, speed * remainingTime) / speed;
      steps += 1;
    }
  }
}

function placeBomb() {
  if (game.state !== "playing") return;
  // Halfway into a step the pig already looks like it stands in the next cell.
  const playerCell = getActorCell(game.player, { nearest: true });
  if (bombAt(playerCell.col, playerCell.row)) return;
  if (game.bombs.length >= game.player.bombCapacity) {
    showToast("Все бомбы уже на поле");
    return;
  }

  game.bombs.push({
    col: playerCell.col,
    row: playerCell.row,
    timer: 2.25,
    range: game.player.blastRange,
  });
  playSound("place");
}

function detonate(bomb) {
  const index = game.bombs.indexOf(bomb);
  if (index < 0) return;
  game.bombs.splice(index, 1);

  const bombCells = new Set(game.bombs.map((other) => keyOf(other.col, other.row)));
  const cells = traceExplosion(game.grid, bomb.col, bomb.row, bomb.range, bombCells);
  const newlyRevealed = new Set();

  for (const cell of cells) {
    if (game.grid[cell.row][cell.col] === HAY) {
      game.grid[cell.row][cell.col] = FLOOR;
      game.score += 25;
      const key = keyOf(cell.col, cell.row);
      const hidden = game.hidden[key];
      if (hidden === "exit") {
        game.exit = { col: cell.col, row: cell.row };
        showToast(game.hasKey ? "Ворота найдены! Беги!" : "Ворота найдены! Нужен ключ");
        updateMission();
      } else if (hidden) {
        game.items.push({ col: cell.col, row: cell.row, type: hidden, age: 0 });
        newlyRevealed.add(key);
      }
      delete game.hidden[key];
    }
  }

  game.items = game.items.filter((item) => {
    const hit = cells.some((cell) => cell.col === item.col && cell.row === item.row);
    return !hit || item.type === "key" || newlyRevealed.has(keyOf(item.col, item.row));
  });
  game.explosions.push({ cells, time: 0.52, maxTime: 0.52 });
  playSound("explode");

  const chainedBombs = game.bombs.filter((other) =>
    cells.some((cell) => cell.col === other.col && cell.row === other.row),
  );
  for (const chained of chainedBombs) detonate(chained);
}

function updateBombs(delta) {
  for (const bomb of game.bombs) bomb.timer -= delta;
  const ready = game.bombs.filter((bomb) => bomb.timer <= 0);
  for (const bomb of ready) detonate(bomb);
}

function explosionHits(entity, { nearestOnly = false } = {}) {
  const occupiedCells = [getActorCell(entity, { nearest: nearestOnly })];
  if (!nearestOnly && entity.moving) occupiedCells.push({ col: entity.targetCol, row: entity.targetRow });
  return game.explosions.some((explosion) =>
    explosion.cells.some((blast) =>
      occupiedCells.some((cell) => blast.col === cell.col && blast.row === cell.row),
    ),
  );
}

function damagePlayer() {
  if (game.player.invulnerable > 0 || game.state !== "playing") return;
  game.player.lives -= 1;
  playSound("hurt");
  if (game.player.lives <= 0) {
    finishGame(false);
    return;
  }

  game.player.col = game.playerSpawn.col;
  game.player.row = game.playerSpawn.row;
  game.player.fromCol = game.playerSpawn.col;
  game.player.fromRow = game.playerSpawn.row;
  game.player.targetCol = game.playerSpawn.col;
  game.player.targetRow = game.playerSpawn.row;
  game.player.progress = 0;
  game.player.moving = false;
  game.player.direction = null;
  game.player.invulnerable = 2.2;
  game.bombs = [];
  game.explosions = [];
  showToast("Осторожно! Потеряна жизнь");
}

function updateHazards(delta) {
  game.player.invulnerable = Math.max(0, game.player.invulnerable - delta);
  for (const item of game.items) item.age += delta;
  for (const explosion of game.explosions) explosion.time -= delta;

  if (explosionHits(game.player, { nearestOnly: true })) damagePlayer();

  const survivingEnemies = [];
  for (const enemy of game.enemies) {
    if (explosionHits(enemy)) {
      game.score += enemy.type === "goat" ? 500 : enemy.type === "cow" ? 400 : 300;
      playSound("enemy");
    } else {
      survivingEnemies.push(enemy);
    }
  }
  game.enemies = survivingEnemies;
  game.explosions = game.explosions.filter((explosion) => explosion.time > 0);

  for (const enemy of game.enemies) {
    const enemyPosition = getRenderPosition(enemy);
    const playerPosition = getRenderPosition(game.player);
    const distance = Math.hypot(enemyPosition.x - playerPosition.x, enemyPosition.y - playerPosition.y);
    if (distance < enemy.radius + game.player.radius + 0.05) damagePlayer();
  }
}

function collectItems() {
  const playerCell = getActorCell(game.player, { nearest: true });
  game.items = game.items.filter((item) => {
    if (item.col !== playerCell.col || item.row !== playerCell.row) return true;
    if (item.type === "bomb") {
      game.player.bombCapacity = Math.min(UPGRADE_LIMITS.bombCapacity, game.player.bombCapacity + 1);
      showToast("Больше бомб!");
    } else if (item.type === "flame") {
      game.player.blastRange = Math.min(UPGRADE_LIMITS.blastRange, game.player.blastRange + 1);
      showToast("Огонь стал мощнее!");
    } else if (item.type === "speed") {
      game.player.speed = Math.min(UPGRADE_LIMITS.speed, game.player.speed + 0.23);
      showToast("Копытца быстрее!");
    } else if (item.type === "key") {
      game.hasKey = true;
      showToast(game.exit ? "Ключ у тебя! Беги к воротам" : "Ключ у тебя! Ищи ворота");
      updateMission();
    }
    game.score += 200;
    playSound("pickup");
    return false;
  });
}

function checkExit() {
  if (!game.exit) return;
  const playerCell = getActorCell(game.player, { nearest: true });
  if (playerCell.col !== game.exit.col || playerCell.row !== game.exit.row) return;
  if (game.hasKey) finishGame(true);
  else if (game.toastTimer <= 0) showToast("Заперто. Найди ключ в сене");
}

function update(delta) {
  if (game.state !== "playing") return;
  game.time -= delta;
  if (game.time <= 0) {
    game.time = 0;
    finishGame(false, { timeUp: true });
    return;
  }

  updatePlayer(delta);
  updateEnemies(delta);
  updateBombs(delta);
  updateHazards(delta);
  collectItems();
  checkExit();

  if (game.toastTimer > 0) {
    game.toastTimer -= delta;
    if (game.toastTimer <= 0) toast.classList.remove("is-visible");
  }
  updateHud();
}

function rect(x, y, width, height, color) {
  context.fillStyle = color;
  context.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}

function circle(x, y, radius, color) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

function ellipse(x, y, radiusX, radiusY, color) {
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  context.fill();
}

function roundedRect(x, y, width, height, radius, color) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

function line(x1, y1, x2, y2, color, width = 2, cap = "round") {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = cap;
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

function drawFarmTile(tileIndex, x, y, width = TILE, height = TILE) {
  if (!art.farm.complete || art.farm.naturalWidth === 0) return false;
  const sourceCol = tileIndex % 12;
  const sourceRow = Math.floor(tileIndex / 12);
  context.save();
  context.imageSmoothingEnabled = false;
  context.drawImage(
    art.farm,
    sourceCol * 17,
    sourceRow * 17,
    16,
    16,
    Math.round(x),
    Math.round(y),
    Math.round(width),
    Math.round(height),
  );
  context.restore();
  return true;
}

function drawAnimal(image, x, y, width, height) {
  if (!image.complete || image.naturalWidth === 0) return false;
  context.save();
  context.imageSmoothingEnabled = true;
  context.drawImage(image, x - width / 2, y - height / 2, width, height);
  context.restore();
  return true;
}

function drawSpriteFrame(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height, options = {}) {
  if (!image.complete || image.naturalWidth === 0) return false;
  const { flipX = false, alpha = 1, smooth = false } = options;
  context.save();
  context.imageSmoothingEnabled = smooth;
  context.globalAlpha *= alpha;
  if (flipX) {
    context.translate(Math.round(x + width), Math.round(y));
    context.scale(-1, 1);
    context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, Math.round(width), Math.round(height));
  } else {
    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      Math.round(x),
      Math.round(y),
      Math.round(width),
      Math.round(height),
    );
  }
  context.restore();
  return true;
}

function drawSheetFrame(image, frameWidth, frameHeight, frameCol, frameRow, x, y, width, height, options = {}) {
  return drawSpriteFrame(
    image,
    frameCol * frameWidth,
    frameRow * frameHeight,
    frameWidth,
    frameHeight,
    x,
    y,
    width,
    height,
    options,
  );
}

function drawCropIcon(type, x, y, size = 24) {
  const frame = ITEM_CROP_FRAMES[type];
  if (!frame) return false;
  return drawSheetFrame(art.maeveCrops, 16, 16, frame.col, frame.row, x - size / 2, y - size / 2, size, size);
}

function directionName(actor, fallback = "down") {
  if (!actor?.direction) return actor?.facing ?? fallback;
  return DIRECTION_NAMES[`${actor.direction.x},${actor.direction.y}`] ?? fallback;
}

function walkWave(actor, speed = 12) {
  if (!actor?.moving) return 0;
  return Math.sin(game.animationTime * speed + (actor.col + actor.row) * 0.7);
}

function drawStrawHat(x, y, width = 31) {
  ellipse(x, y + 3, width / 2, 4.5, "#ffe27a");
  roundedRect(x - width * 0.28, y - 5, width * 0.56, 10, 5, "#efbd4f");
  line(x - width * 0.32, y + 1, x + width * 0.32, y + 1, "#bd7a37", 2);
  line(x - width * 0.18, y - 4, x + width * 0.14, y + 5, "rgba(255, 240, 160, .46)", 2);
}

function drawFloor(col, row) {
  const x = col * TILE;
  const y = row * TILE;
  const level = currentLevel();
  const even = (col + row) % 2 === 0;
  rect(x, y, TILE, TILE, even ? level.palette.grassA : level.palette.grassB);
  rect(x, y, TILE, 3, "rgba(255, 255, 219, .16)");
  rect(x, y + TILE - 3, TILE, 3, "rgba(41, 86, 45, .12)");
  rect(x, y + 21, TILE, 3, "rgba(74, 141, 61, .17)");

  if ((col * 19 + row * 7 + level.number) % 10 === 0) {
    roundedRect(x + 8, y + 33, 25, 7, 5, "rgba(68, 129, 54, .13)");
  }

  const hasCrop = game.grid[row]?.[col] === FLOOR && (col * 5 + row * 7 + level.number) % 13 === 0;
  if (hasCrop) {
    drawSheetFrame(
      art.maeveCrops,
      16,
      16,
      level.cropFrame.col,
      level.cropFrame.row,
      x + 14,
      y + 13,
      21,
      21,
    );
  }
}

function drawWall(col, row) {
  const x = col * TILE;
  const y = row * TILE;
  const isBorder = row === 0 || col === 0 || row === ROWS - 1 || col === COLS - 1;
  const horizontal = row === 0 || row === ROWS - 1 || (!isBorder && row % 2 === 0);

  ellipse(x + 24, y + 42, 20, 5, "rgba(45, 80, 38, .27)");
  drawSpriteFrame(art.maeveFences, 0, 0, 48, 48, x, y - 1, 48, 48, { alpha: 0.82 });

  if (isBorder || horizontal) {
    roundedRect(x + 2, y + 9, 44, 10, 5, "#b86536");
    roundedRect(x + 2, y + 27, 44, 10, 5, "#99502f");
    rect(x + 6, y + 11, 36, 3, "rgba(255, 202, 123, .5)");
    rect(x + 6, y + 29, 36, 3, "rgba(255, 202, 123, .32)");
  } else {
    roundedRect(x + 10, y + 3, 10, 42, 5, "#b86536");
    roundedRect(x + 28, y + 3, 10, 42, 5, "#99502f");
    rect(x + 12, y + 8, 3, 32, "rgba(255, 202, 123, .42)");
    rect(x + 30, y + 8, 3, 32, "rgba(255, 202, 123, .3)");
  }

  circle(x + 10, y + 14, 2, "#ffd88b");
  circle(x + 38, y + 32, 2, "#6e3525");
  if (!isBorder) {
    roundedRect(x + 17, y + 15, 14, 18, 5, "#704027");
    circle(x + 24, y + 14, 6, "#d38145");
    line(x + 19, y + 20, x + 30, y + 28, "rgba(255, 215, 135, .34)", 2);
  }
}

function drawHay(col, row) {
  const x = col * TILE;
  const y = row * TILE;
  const tilt = (((col * 13 + row * 5) % 5) - 2) * 0.035;
  ellipse(x + 24, y + 43, 18, 5, "rgba(74, 83, 34, .28)");
  context.save();
  context.translate(x + 24, y + 23);
  context.rotate(tilt);
  roundedRect(-18, -16, 36, 31, 9, "#d88735");
  roundedRect(-16, -18, 32, 27, 9, "#f2c75e");
  roundedRect(-13, -15, 26, 8, 5, "#ffe08a");
  line(-15, -5, 15, -7, "rgba(131, 78, 29, .48)", 2);
  line(-13, 3, 13, 1, "rgba(131, 78, 29, .38)", 2);
  line(-2, -17, -2, 12, "rgba(131, 78, 29, .54)", 3);
  line(-12, -13, -16, -19, "#fff0a8", 2);
  line(11, -12, 16, -18, "#fff0a8", 2);
  context.restore();
}

function drawExit() {
  if (!game.exit) return;
  const x = game.exit.col * TILE;
  const y = game.exit.row * TILE;
  const open = game.hasKey;
  ellipse(x + 24, y + 43, 19, 5, "rgba(41, 79, 44, .28)");
  drawSpriteFrame(art.maeveFences, 0, 0, 48, 48, x, y - 1, 48, 48, { alpha: 0.75 });
  roundedRect(x + 6, y + 6, 36, 37, 10, "#73402c");
  roundedRect(x + 9, y + 10, 30, 30, 6, open ? "#4bb46c" : "#c45b42");
  roundedRect(x + 12, y + 13, 24, 24, 5, open ? "#7fdc87" : "#e18a55");
  rect(x + 13, y + 14, 4, 23, "#ffe08b");
  rect(x + 22, y + 12, 4, 25, "#ffe08b");
  rect(x + 31, y + 14, 4, 23, "#ffe08b");
  line(x + 11, y + 20, x + 37, y + 32, "rgba(97, 54, 34, .45)", 3);
  if (open) {
    circle(x + 24, y + 24, 11 + Math.sin(game.animationTime * 4), "rgba(255, 245, 153, .44)");
    circle(x + 24, y + 24, 5, "#fff2a2");
  } else {
    roundedRect(x + 18, y + 20, 12, 10, 3, "#6c5940");
    circle(x + 24, y + 22, 2, "#f3d36c");
  }
}

function drawKey(x, y) {
  circle(x, y, 19 + Math.sin(game.animationTime * 5) * 2, "rgba(255, 240, 140, .5)");
  circle(x, y, 16, "#fff8d1");
  line(x - 3, y + 3, x + 9, y - 9, "#9a6416", 6);
  line(x + 4, y - 4, x + 8, y, "#9a6416", 5);
  circle(x - 5, y + 5, 7, "#9a6416");
  line(x - 3, y + 3, x + 9, y - 9, "#f5b82e", 3);
  line(x + 4, y - 4, x + 8, y, "#f5b82e", 2);
  circle(x - 5, y + 5, 5, "#f5b82e");
  circle(x - 5, y + 5, 2, "#fff8d1");
}

function drawItem(item) {
  const x = (item.col + 0.5) * TILE;
  const y = (item.row + 0.5) * TILE + Math.sin(game.animationTime * 4 + item.col) * 2;
  if (item.type === "key") {
    drawKey(x, y);
    return;
  }
  const color = item.type === "bomb" ? "#f46661" : item.type === "flame" ? "#f3a63c" : "#5cacc6";
  ellipse(x + 1, y + 12, 12, 4, "rgba(40, 80, 43, .25)");
  circle(x, y, 17, "#fff8d1");
  circle(x, y, 14, color);
  circle(x - 5, y - 6, 4, "rgba(255, 255, 255, .42)");
  if (!drawCropIcon(item.type, x, y + 1, 25)) {
    context.fillStyle = "#fff9df";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "900 18px Arial";
    context.fillText(item.type === "bomb" ? "+" : item.type === "flame" ? "♨" : "»", x, y + 1);
  }
}

function drawBomb(bomb) {
  const x = (bomb.col + 0.5) * TILE;
  const y = (bomb.row + 0.5) * TILE;
  const urgent = bomb.timer < 0.8;
  const pulse = 1 + Math.sin(game.animationTime * (urgent ? 18 : 7)) * (urgent ? 0.08 : 0.04);
  ellipse(x + 2, y + 16, 17, 6, "rgba(31, 64, 35, .3)");
  context.save();
  context.translate(x, y + 1);
  context.scale(pulse, 1 / pulse);
  circle(0, 0, 17, urgent ? "#df5845" : "#ee8b38");
  ellipse(-8, 0, 7, 15, urgent ? "#c94a41" : "#db7330");
  ellipse(8, 0, 7, 15, urgent ? "#f06f58" : "#f0a044");
  line(-3, -14, -1, 13, "rgba(132, 72, 31, .34)", 2);
  line(5, -13, 3, 12, "rgba(132, 72, 31, .28)", 2);
  roundedRect(-4, -21, 8, 8, 3, "#5c8b3d");
  line(3, -18, 12, -24, "#476d35", 4);
  context.restore();

  line(x + 9, y - 18, x + 17, y - 23, "#5b3b25", 3);
  const spark = 3 + Math.sin(game.animationTime * 14);
  circle(x + 18, y - 24, spark + 4, "rgba(255, 151, 46, .22)");
  circle(x + 18, y - 24, spark, "#ffbd3f");
  circle(x + 18, y - 24, 1.5, "#fff3a5");
}

function drawBlastCell(cell, life) {
  const x = cell.col * TILE;
  const y = cell.row * TILE;
  const pulse = 0.85 + Math.sin(game.animationTime * 31 + cell.col) * 0.12;
  context.save();
  context.globalAlpha = Math.min(1, life * 5);
  circle(x + 24, y + 24, 23 * pulse, "rgba(223, 80, 42, .58)");
  circle(x + 11, y + 25, 11 * pulse, "#f48a3d");
  circle(x + 37, y + 23, 11 * pulse, "#f48a3d");
  circle(x + 25, y + 11, 11 * pulse, "#f48a3d");
  circle(x + 23, y + 37, 11 * pulse, "#f48a3d");
  circle(x + 24, y + 24, 15 * pulse, "#ffd25a");
  circle(x + 24, y + 24, 7, "#fff4a0");
  line(x + 12, y + 11, x + 18, y + 18, "#fff5ba", 3);
  line(x + 35, y + 35, x + 30, y + 29, "#fff5ba", 3);
  circle(x + 10, y + 38, 2, "#f9f0a2");
  circle(x + 39, y + 12, 2, "#f9f0a2");
  context.restore();
}

function drawPig(player) {
  const position = getRenderPosition(player);
  const x = position.x * TILE;
  const y = position.y * TILE;
  if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
  const facing = player.facing ?? "down";
  const walk = player.moving ? Math.sin(player.progress * Math.PI * 2) : 0;
  const step = player.moving ? Math.sin(player.progress * Math.PI) : 0;
  const bob = player.moving ? -step * 1.35 : Math.sin(game.animationTime * 2.2) * 0.45;

  context.save();
  context.translate(x, y + bob);
  if (player.facing === "left") context.scale(-1, 1);

  ellipse(1, 19, 18, 6, "rgba(33, 73, 39, .28)");
  roundedRect(-14, -1, 28, 24, 10, "#5a78c8");
  roundedRect(-11, 8, 22, 15, 6, "#3f5fa8");
  roundedRect(-13, 14 + Math.max(0, walk) * 2, 8, 8, 3, "#e78291");
  roundedRect(5, 14 + Math.max(0, -walk) * 2, 8, 8, 3, "#e78291");
  roundedRect(-13, 1, 26, 5, 3, "#37548f");
  circle(-7, 4, 2, "#ffd86b");
  circle(7, 4, 2, "#ffd86b");

  if (facing === "up") {
    circle(0, -12 - step, 19, "#e98ab5");
    circle(-14, -20 - step, 8, "#d673a4");
    circle(14, -20 - step, 8, "#d673a4");
    drawStrawHat(0, -27 - step, 30);
    line(-14, -5, 13, -7, "rgba(162, 76, 110, .35)", 3);
  } else {
    drawAnimal(art.pig, 0, -10 - step, 45 + step, 40 - step * 0.7);
    drawStrawHat(0, -30 - step, 31);
  }

  if (facing === "right" || facing === "left") {
    circle(14, -9 - step, 3, "#ffc0cb");
  }
  context.restore();
}

function drawEnemy(enemy) {
  const position = getRenderPosition(enemy);
  const x = position.x * TILE;
  const y = position.y * TILE;
  const facing = directionName(enemy, "down");
  const moving = enemy.moving;
  const frame = moving ? Math.min(3, Math.floor(enemy.progress * 4)) : 0;
  const step = moving ? Math.sin(enemy.progress * Math.PI) : 0;
  const bob = moving ? -step * 1.6 : Math.sin(game.animationTime * 2.2 + enemy.moodOffset) * 0.5;
  context.save();
  context.translate(x, y + bob);
  ellipse(0, 17, enemy.type === "cow" ? 19 : 15, 5, "rgba(33, 73, 39, .27)");
  if (enemy.type === "goat") {
    const lean = moving ? Math.sin(enemy.progress * Math.PI * 2) * 0.05 : 0;
    context.rotate(lean);
    roundedRect(-12, 2, 24, 17, 8, "#b9784d");
    roundedRect(-9, 12 + Math.max(0, walkWave(enemy, 15)) * 1.2, 7, 7, 3, "#6c432c");
    roundedRect(3, 12 + Math.max(0, -walkWave(enemy, 15)) * 1.2, 7, 7, 3, "#6c432c");
    drawAnimal(art.goat, 0, -8, 43, 40);
  } else {
    // Both sheets draw the side view facing left.
    if (enemy.type === "cow") {
      const row = facing === "down" ? 1 : facing === "up" ? 2 : 0;
      if (!drawSheetFrame(art.maeveCow, 32, 32, frame, row, -25, -25, 50, 50, { flipX: facing === "right" })) {
        drawAnimal(art.cow, 0, -4, 42, 38);
      }
    } else {
      const row = facing === "up" ? 1 : 0;
      const wobble = moving ? Math.sin(enemy.progress * Math.PI * 2) * 0.05 : 0;
      context.rotate(wobble);
      if (!drawSheetFrame(art.maeveChicken, 16, 16, frame, row, -21, -23, 42, 42, { flipX: facing === "right" })) {
        drawAnimal(art.chicken, 0, -5, 39, 44);
      }
    }
  }
  context.restore();
  if (enemy.alert) {
    circle(x + 14, y - 25, 9, "#fff8d1");
    circle(x + 14, y - 25, 7.5, "#d94a42");
    line(x + 14, y - 29, x + 14, y - 25, "#ffffff", 2.5);
    circle(x + 14, y - 21.5, 1.4, "#ffffff");
  }
}

function draw() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) drawFloor(col, row);
  }
  drawExit();
  for (const item of game.items) drawItem(item);

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (game.grid[row][col] === WALL) drawWall(col, row);
      if (game.grid[row][col] === HAY) drawHay(col, row);
    }
  }
  for (const bomb of game.bombs) drawBomb(bomb);
  for (const enemy of game.enemies) drawEnemy(enemy);
  drawPig(game.player);
  for (const explosion of game.explosions) {
    for (const cell of explosion.cells) drawBlastCell(cell, explosion.time / explosion.maxTime);
  }
}

function frame(now) {
  const delta = Math.min(0.033, (now - game.lastFrame) / 1000);
  game.lastFrame = now;
  game.animationTime += delta;
  update(delta);
  draw();
  requestAnimationFrame(frame);
}

function unlockAudio() {
  if (!game.audioContext) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) game.audioContext = new AudioContext();
  }
  game.audioContext?.resume();
}

function tone(frequency, duration, type = "square", volume = 0.04, delay = 0) {
  if (game.muted || !game.audioContext) return;
  const start = game.audioContext.currentTime + delay;
  const oscillator = game.audioContext.createOscillator();
  const gain = game.audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(game.audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function playSound(name) {
  if (name === "place") tone(170, 0.08, "square", 0.035);
  if (name === "explode") {
    tone(90, 0.24, "sawtooth", 0.065);
    tone(55, 0.32, "square", 0.045, 0.04);
  }
  if (name === "pickup") {
    tone(540, 0.08, "square", 0.035);
    tone(760, 0.12, "square", 0.035, 0.08);
  }
  if (name === "enemy") tone(240, 0.16, "sawtooth", 0.04);
  if (name === "hurt") tone(130, 0.3, "sawtooth", 0.055);
  if (name === "start") {
    tone(330, 0.08, "square", 0.035);
    tone(440, 0.1, "square", 0.035, 0.09);
  }
  if (name === "win") [392, 523, 659, 784].forEach((note, index) => tone(note, 0.18, "square", 0.04, index * 0.1));
  if (name === "lose") [260, 220, 180].forEach((note, index) => tone(note, 0.22, "sawtooth", 0.035, index * 0.14));
}

window.addEventListener("keydown", (event) => {
  if (!isGameKeyEvent(event)) return;
  if (game.state !== "playing" && game.state !== "paused") return;

  if ((event.code === "KeyP" || event.code === "Escape") && !event.repeat) {
    togglePause();
    event.preventDefault();
    return;
  }
  if (game.state !== "playing") return;

  const direction = KEY_DIRECTIONS[event.code];
  if (direction) {
    if (!controls[direction]) setControl(direction, true);
    event.preventDefault();
  }
  if (event.code === "Space") {
    if (!event.repeat) placeBomb();
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  const direction = KEY_DIRECTIONS[event.code];
  if (direction) setControl(direction, false);
});

// The browser sends no keyup for keys released in another window.
window.addEventListener("blur", releaseControls);

// The whole pad is one touch area, so a thumb can slide between directions.
let touchDirection = null;

function setTouchDirection(direction) {
  if (direction === touchDirection) return;
  if (touchDirection) setControl(touchDirection, false);
  touchDirection = direction;
  if (direction) setControl(direction, true);
  for (const button of dPad.querySelectorAll("[data-direction]")) {
    button.classList.toggle("is-pressed", button.dataset.direction === direction);
  }
}

function trackTouch(event) {
  event.preventDefault();
  if (game.state !== "playing") return;
  const bounds = dPad.getBoundingClientRect();
  const direction = directionFromOffset(
    event.clientX - bounds.left - bounds.width / 2,
    event.clientY - bounds.top - bounds.height / 2,
  );
  if (direction) setTouchDirection(direction);
}

let touchPointer = null;
dPad.addEventListener("pointerdown", (event) => {
  touchPointer = event.pointerId;
  dPad.setPointerCapture?.(event.pointerId);
  trackTouch(event);
});
dPad.addEventListener("pointermove", (event) => {
  if (event.pointerId === touchPointer) trackTouch(event);
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
  dPad.addEventListener(name, (event) => {
    if (event.pointerId !== touchPointer) return;
    touchPointer = null;
    setTouchDirection(null);
  });
}

overlayButton.addEventListener("click", () => {
  if (game.state === "paused") {
    togglePause();
    return;
  }
  // Keys mashed at the end of a round must not skip the result.
  if (performance.now() - game.resultShownAt < RESULT_CLICK_GUARD_MS) return;
  if (game.state === "won" && game.advanceAfterWin) {
    selectLevel(game.levelIndex + 1);
    return;
  }
  startGame();
});

exitButton.addEventListener("click", exitToMenu);

playerNameInput.addEventListener("change", () => {
  playerNameInput.value = normalizePlayerName(playerNameInput.value);
});

pauseButton.addEventListener("click", () => togglePause());
touchBomb.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  unlockAudio();
  placeBomb();
});
function setMuted(muted) {
  game.muted = muted;
  soundButton.textContent = muted ? "×" : "♪";
  soundButton.setAttribute("aria-label", muted ? "Включить звук" : "Выключить звук");
}

soundButton.addEventListener("click", () => {
  unlockAudio();
  setMuted(!game.muted);
  try {
    localStorage.setItem(MUTED_STORAGE_KEY, String(game.muted));
  } catch {
    // Local persistence is optional.
  }
  playSound("pickup");
  if (game.state === "playing") canvas.focus({ preventScroll: true });
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state === "playing") togglePause(true);
});

game.leaderboards = readStored(LEADERBOARDS_STORAGE_KEY);
game.progress = loadProgress();
try {
  game.playerName = normalizePlayerName(localStorage.getItem(PLAYER_NAME_STORAGE_KEY) || "Хрю");
  setMuted(localStorage.getItem(MUTED_STORAGE_KEY) === "true");
  const savedLevelId = localStorage.getItem(SELECTED_LEVEL_STORAGE_KEY);
  const savedLevelIndex = LEVELS.findIndex((level) => level.id === savedLevelId);
  if (savedLevelIndex >= 0 && isLevelUnlocked(game.progress, LEVELS, savedLevelIndex)) game.levelIndex = savedLevelIndex;
} catch {
  game.playerName = "Хрю";
}
playerNameInput.value = game.playerName;
setState("menu");
setSetupLocked(false);
resetGame();
showLevelMenu();
requestAnimationFrame(frame);
