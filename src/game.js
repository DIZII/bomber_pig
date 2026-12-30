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
import { LEADERBOARD_URL } from "./config.js";
import { createOnlineBoard } from "./online.js";
import { GUARD_REWARDS, HAY_POINTS, ITEM_POINTS, escapeScore } from "./rules.js";
import { KEY_DIRECTIONS, directionFromOffset, isGameKeyEvent } from "./input.js";
import { createAudio } from "./audio.js";
import { createEffects } from "./art/effects.js";
import { drawBackdrop } from "./art/backdrop.js";
import { createIcon, paintIcons, setIcon } from "./art/icons.js";
import { createRenderer } from "./art/renderer.js";
import { addLeaderboardEntry, cleanPlayerName } from "./leaderboard.js";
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
const effects = createEffects({ calm: window.matchMedia("(prefers-reduced-motion: reduce)").matches });
const renderer = createRenderer(canvas, effects);
const audio = createAudio();

const ENEMY_BASE_SPEED = Object.freeze({
  rooster: 2.25,
  cow: 1.85,
  goat: 1.75,
});

const TURN_BUFFER_SECONDS = 0.22;
const RESULT_CLICK_GUARD_MS = 600;
const COW_CHARGE_BOOST = 1.45;
const HURRY_SECONDS = 30;
const overlay = document.querySelector("#gameOverlay");
const overlayKicker = document.querySelector("#overlayKicker");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayText = document.querySelector("#overlayText");
const overlayButton = document.querySelector("#overlayButton");
const exitButton = document.querySelector("#exitButton");
const dPad = document.querySelector("#dPad");
const pauseButton = document.querySelector("#pauseButton");
const soundButton = document.querySelector("#soundButton");
const styleButton = document.querySelector("#styleButton");
const nightButton = document.querySelector("#nightButton");
const backdrop = document.querySelector("#backdrop");
const musicButton = document.querySelector("#musicButton");
const touchBomb = document.querySelector("#touchBomb");
const toast = document.querySelector("#gameToast");
const levelMap = document.querySelector("#levelMap");
const playerNameInput = document.querySelector("#playerName");
const playerNameField = document.querySelector("#playerNameField");
const playerNameLabel = document.querySelector("#playerNameLabel");
const levelName = document.querySelector("#levelName");
const levelTagline = document.querySelector("#levelTagline");
const missionNumber = document.querySelector("#missionNumber");
const missionText = document.querySelector("#missionText");
const rankingLevelName = document.querySelector("#rankingLevelName");
const leaderboardList = document.querySelector("#leaderboardList");
const rankingTabs = document.querySelector("#rankingTabs");
const rankingNote = document.querySelector("#rankingNote");
const rankingBadge = document.querySelector("#rankingBadge");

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
const PLAYER_NAME_STORAGE_KEY = "bomberPigPlayerName:v2";
// The first versions saved the pig's name for everybody who had not chosen another one.
const OLD_PLAYER_NAME_STORAGE_KEY = "bomberPigPlayerName";
const OLD_DEFAULT_NAME = "Хрю";
const SELECTED_LEVEL_STORAGE_KEY = "bomberPigSelectedLevel";
const MUTED_STORAGE_KEY = "bomberPigMuted";
const PLAYER_ID_STORAGE_KEY = "bomberPigPlayerId";
const STYLE_STORAGE_KEY = "bomberPigStyle";
const NIGHT_STORAGE_KEY = "bomberPigNight";
const MUSIC_OFF_STORAGE_KEY = "bomberPigMusicOff";
const game = {
  state: "menu",
  levelIndex: 0,
  playerName: "",
  leaderboards: {},
  // Shared results by level: entries, or null when the server did not answer.
  sharedBoards: {},
  sharedTab: true,
  round: null,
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
  musicOff: false,
  // How the farm looks: smooth or pixel art, by day or by night.
  look: { pixel: false, night: false },
  toastTimer: 0,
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

/** A random id tells one player's results apart; it says nothing about the person. */
function loadPlayerId() {
  try {
    const saved = localStorage.getItem(PLAYER_ID_STORAGE_KEY);
    if (saved) return saved;
    const created = crypto.randomUUID();
    localStorage.setItem(PLAYER_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

const onlineBoard = createOnlineBoard({
  url: LEADERBOARD_URL,
  player: LEADERBOARD_URL ? loadPlayerId() : "",
});

async function refreshSharedBoard(levelId) {
  if (!onlineBoard.enabled) return;
  const entries = await onlineBoard.top(levelId);
  // A failed refresh must not wipe results that are already on screen.
  game.sharedBoards[levelId] = entries ?? game.sharedBoards[levelId] ?? null;
  if (levelId === currentLevel().id) renderLeaderboard();
}

function rankingRow(values, className = "") {
  const row = document.createElement("tr");
  row.className = className;
  for (const value of values) {
    const cell = document.createElement("td");
    cell.textContent = String(value);
    row.append(cell);
  }
  return row;
}

/** The server marks own results only right after a save, so later they are matched with this browser's list. */
function isOwnResult(levelId, { score, timeLeft }) {
  const own = game.leaderboards[levelId];
  return Array.isArray(own) && own.some((entry) => entry.score === score && Math.abs(entry.timeLeft - timeLeft) <= 1);
}

function renderLeaderboard() {
  const level = currentLevel();
  const shared = onlineBoard.enabled && game.sharedTab;
  const stored = shared ? game.sharedBoards[level.id] : game.leaderboards[level.id];
  const entries = Array.isArray(stored) ? stored : [];

  rankingLevelName.textContent = level.name;
  rankingTabs.hidden = !onlineBoard.enabled;
  rankingNote.hidden = !shared;
  rankingBadge.textContent = shared ? "ТОП-10" : "ТОП-5";
  for (const tab of rankingTabs.children) tab.setAttribute("aria-pressed", String((tab.dataset.board === "shared") === shared));

  if (entries.length === 0) {
    let text = "Здесь появится первый побег";
    if (shared && stored === undefined) text = "Загружаю рейтинг";
    if (shared && stored === null) text = "Общий рейтинг сейчас недоступен. Твои результаты сохраняются в этом браузере";
    const row = rankingRow([text], "empty-ranking");
    row.firstChild.colSpan = 4;
    leaderboardList.replaceChildren(row);
    return;
  }
  leaderboardList.replaceChildren(...entries.map((entry, index) => rankingRow(
    [index + 1, entry.name, Number(entry.score).toLocaleString("ru-RU"), formatClock(entry.timeLeft)],
    shared && (entry.mine || isOwnResult(level.id, entry)) ? "is-mine" : "",
  )));
}

rankingTabs.addEventListener("click", (event) => {
  const { board } = event.target.dataset;
  if (!board) return;
  game.sharedTab = board === "shared";
  renderLeaderboard();
});

/** Sends the result and, if the player still looks at it, adds the shared place. */
async function shareResult(round) {
  const saved = await onlineBoard.save(round);
  if (!saved) return;
  game.sharedBoards[round.level] = saved.entries;
  if (round.level === currentLevel().id) renderLeaderboard();
  if (game.round === round && game.state === "won") {
    overlayText.textContent += ` Среди всех игроков: ${saved.placement}.`;
  }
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
  drawBackdrop(backdrop, level.theme, game.look);
}

function renderLevelMap() {
  levelMap.replaceChildren(...LEVELS.map((level, index) => {
    const unlocked = isLevelUnlocked(game.progress, LEVELS, index);
    const completed = game.progress.completed.includes(level.id);
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.append(createIcon(unlocked ? level.theme : "lock", 28, game.look.pixel));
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

/** Without a name there is nothing to write into the ranking, so the first round asks for one. */
function takePlayerName() {
  game.playerName = cleanPlayerName(playerNameInput.value);
  playerNameInput.value = game.playerName;
  const missing = !game.playerName;
  playerNameField.classList.toggle("is-missing", missing);
  playerNameLabel.textContent = missing ? "СНАЧАЛА ВПИШИ ИМЯ" : "ТВОЁ ИМЯ В РЕЙТИНГЕ";
  if (missing) playerNameInput.focus();
  return !missing;
}

function loadPlayerName() {
  const old = cleanPlayerName(localStorage.getItem(OLD_PLAYER_NAME_STORAGE_KEY));
  return cleanPlayerName(localStorage.getItem(PLAYER_NAME_STORAGE_KEY)) || (old === OLD_DEFAULT_NAME ? "" : old);
}

function showLevelMenu() {
  const level = currentLevel();
  refreshSharedBoard(level.id);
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
  effects.clear();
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
  if (!takePlayerName()) return;
  audio.unlock();
  try {
    localStorage.setItem(PLAYER_NAME_STORAGE_KEY, game.playerName);
    localStorage.setItem(SELECTED_LEVEL_STORAGE_KEY, currentLevel().id);
  } catch {
    // Local persistence is optional.
  }
  resetGame();
  setState("playing");
  game.round = { level: currentLevel().id, run: onlineBoard.openRun(currentLevel().id) };
  game.advanceAfterWin = false;
  setSetupLocked(true);
  setIcon(pauseButton, "pause", game.look.pixel);
  hideOverlay();
  canvas.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  game.lastFrame = performance.now();
  audio.restartMusic();
  audio.play("start");
}

function showOverlay({ kicker, title, text, button, canExit = false }) {
  overlayKicker.textContent = kicker;
  overlayTitle.innerHTML = title;
  overlayText.textContent = text;
  overlayButton.textContent = button;
  exitButton.hidden = !canExit;
  overlay.classList.toggle("is-result", game.state === "won" || game.state === "lost");
  overlay.classList.add("is-visible");
  levelMap.hidden = game.state === "paused";
  playerNameField.hidden = game.state !== "menu";
  // A phone would answer with its keyboard, so only a mouse and keyboard player starts in the field.
  const askName = game.state === "menu" && !playerNameInput.value && window.matchMedia("(pointer: fine)").matches;
  (askName ? playerNameInput : overlayButton).focus({ preventScroll: true });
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
    setIcon(pauseButton, "play", game.look.pixel);
  } else {
    setState("playing");
    hideOverlay();
    setIcon(pauseButton, "pause", game.look.pixel);
    game.lastFrame = performance.now();
    canvas.focus({ preventScroll: true });
  }
}

function exitToMenu() {
  setState("menu");
  game.advanceAfterWin = false;
  setIcon(pauseButton, "pause", game.look.pixel);
  setSetupLocked(false);
  resetGame();
  showLevelMenu();
}

function finishGame(won, { timeUp = false } = {}) {
  setState(won ? "won" : "lost");
  game.resultShownAt = performance.now();
  setSetupLocked(false);
  if (won) {
    game.score = escapeScore(game.score, game.time);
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
    audio.play("win");
    showOverlay({
      kicker: game.advanceAfterWin ? "ВОРОТА ПОЗАДИ" : "ПОБЕГ УДАЛСЯ",
      title: game.advanceAfterWin ? "Хрю стала<br /><em>ближе к свободе</em>" : "Хрю<br /><em>на свободе!</em>",
      text: `${game.advanceAfterWin ? "Усиления остаются с тобой." : "Ферма осталась за холмом, впереди целый мир."} Счёт: ${game.score.toLocaleString("ru-RU")}. ${onlineBoard.enabled ? "Среди твоих результатов" : "Место в рейтинге уровня"}: ${result.placement}.`,
      button: game.advanceAfterWin ? "ДАЛЬШЕ" : "СЫГРАТЬ ЕЩЁ",
    });
    Object.assign(game.round, { name: game.playerName, score: game.score, timeLeft: Math.ceil(game.time) });
    shareResult(game.round);
  } else {
    game.advanceAfterWin = false;
    audio.play("lose");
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
    if (!player.moving) effects.dust((player.col + 0.5) * TILE, (player.row + 0.85) * TILE);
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
        if (alert && !enemy.alert) audio.play("alert");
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
  audio.play("place");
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
      game.score += HAY_POINTS;
      effects.straw(...cellCentre(cell));
      const key = keyOf(cell.col, cell.row);
      const hidden = game.hidden[key];
      if (hidden === "exit") {
        game.exit = { col: cell.col, row: cell.row };
        showToast(game.hasKey ? "Ворота найдены! Беги!" : "Ворота найдены! Нужен ключ");
        updateMission();
        audio.play("gate");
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
  for (const cell of cells) effects.smoke(...cellCentre(cell));
  effects.bump(3);
  audio.play("explode");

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
  const { x, y } = getRenderPosition(game.player);
  effects.poof(x * TILE, y * TILE);
  effects.bump(5);
  audio.play("hurt");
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
      const reward = GUARD_REWARDS[enemy.type];
      const { x, y } = getRenderPosition(enemy);
      game.score += reward;
      effects.poof(x * TILE, y * TILE);
      effects.label(x * TILE, y * TILE - 20, `+${reward}`);
      audio.play("enemy");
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
    game.score += ITEM_POINTS;
    effects.sparkle(...cellCentre(item));
    audio.play(item.type === "key" ? "key" : "pickup");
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

  audio.updateMusic({ hurry: game.time < HURRY_SECONDS, transpose: currentLevel().transpose ?? 0 });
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

/** Middle of a cell in field pixels, where effects appear. */
function cellCentre({ col, row }) {
  return [(col + 0.5) * TILE, (row + 0.5) * TILE];
}

function frame(now) {
  // A frame's own time can be a little older than the moment a round was started or resumed.
  const delta = Math.min(0.033, Math.max(0, now - game.lastFrame) / 1000);
  game.lastFrame = now;
  game.animationTime += delta;
  update(delta);
  if (game.state !== "paused") effects.update(delta);
  renderer.draw(game, currentLevel().theme);
  requestAnimationFrame(frame);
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
  playerNameInput.value = cleanPlayerName(playerNameInput.value);
});
playerNameInput.addEventListener("keydown", (event) => {
  // Enter also confirms a suggestion of an on-screen keyboard; that one is not a start.
  if (event.key === "Enter" && !event.isComposing) overlayButton.click();
});

pauseButton.addEventListener("click", () => togglePause());
touchBomb.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  audio.unlock();
  placeBomb();
});
function setMuted(muted) {
  game.muted = muted;
  audio.setMuted(muted);
  setIcon(soundButton, muted ? "mute" : "sound", game.look.pixel);
  soundButton.setAttribute("aria-label", muted ? "Включить все звуки" : "Выключить все звуки");
}

function setMusicOff(musicOff) {
  game.musicOff = musicOff;
  audio.setMusicOff(musicOff);
  musicButton.classList.toggle("is-off", musicOff);
  musicButton.setAttribute("aria-label", musicOff ? "Включить музыку" : "Выключить музыку");
}

function setLook(change) {
  Object.assign(game.look, change);
  const { pixel, night } = game.look;
  document.documentElement.dataset.style = pixel ? "pixel" : "cartoon";
  document.documentElement.dataset.time = night ? "night" : "day";
  styleButton.setAttribute("aria-label", pixel ? "Включить мультяшный стиль" : "Включить пиксельный стиль");
  nightButton.setAttribute("aria-label", night ? "Включить дневную ферму" : "Включить ночную ферму");
  nightButton.querySelector("canvas").dataset.icon = night ? "sun" : "moon";
  renderer.setLook(game.look);
  paintIcons(document, pixel);
  drawBackdrop(backdrop, currentLevel().theme, game.look);
}

function chooseLook(change) {
  setLook(change);
  try {
    localStorage.setItem(STYLE_STORAGE_KEY, game.look.pixel ? "pixel" : "cartoon");
    localStorage.setItem(NIGHT_STORAGE_KEY, String(game.look.night));
  } catch {
    // Local persistence is optional.
  }
  if (game.state === "playing") canvas.focus({ preventScroll: true });
}

styleButton.addEventListener("click", () => chooseLook({ pixel: !game.look.pixel }));
nightButton.addEventListener("click", () => chooseLook({ night: !game.look.night }));

window.addEventListener("resize", () => drawBackdrop(backdrop, currentLevel().theme, game.look));

function saveSoundSettings() {
  try {
    localStorage.setItem(MUTED_STORAGE_KEY, String(game.muted));
    localStorage.setItem(MUSIC_OFF_STORAGE_KEY, String(game.musicOff));
  } catch {
    // Local persistence is optional.
  }
  if (game.state === "playing") canvas.focus({ preventScroll: true });
}

soundButton.addEventListener("click", () => {
  audio.unlock();
  setMuted(!game.muted);
  saveSoundSettings();
  audio.play("pickup");
});

musicButton.addEventListener("click", () => {
  audio.unlock();
  setMusicOff(!game.musicOff);
  // Asking for music while everything is silent means wanting to hear it.
  if (!game.musicOff && game.muted) setMuted(false);
  saveSoundSettings();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state === "playing") togglePause(true);
});

game.leaderboards = readStored(LEADERBOARDS_STORAGE_KEY);
game.progress = loadProgress();
try {
  game.playerName = loadPlayerName();
  setLook({
    pixel: localStorage.getItem(STYLE_STORAGE_KEY) === "pixel",
    night: localStorage.getItem(NIGHT_STORAGE_KEY) === "true",
  });
  setMuted(localStorage.getItem(MUTED_STORAGE_KEY) === "true");
  setMusicOff(localStorage.getItem(MUSIC_OFF_STORAGE_KEY) === "true");
  const savedLevelId = localStorage.getItem(SELECTED_LEVEL_STORAGE_KEY);
  const savedLevelIndex = LEVELS.findIndex((level) => level.id === savedLevelId);
  if (savedLevelIndex >= 0 && isLevelUnlocked(game.progress, LEVELS, savedLevelIndex)) game.levelIndex = savedLevelIndex;
} catch {
  game.playerName = "";
  setLook({ pixel: false, night: false });
}
playerNameInput.value = game.playerName;
setState("menu");
setSetupLocked(false);
resetGame();
showLevelMenu();
requestAnimationFrame(frame);
