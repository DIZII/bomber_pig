export const COLS = 13;
export const ROWS = 11;
export const TILE = 48;

export const FLOOR = 0;
export const WALL = 1;
export const HAY = 2;
const KEY_EXIT_DISTANCE = 5;

export const keyOf = (col, row) => `${col},${row}`;

function mulberry32(seed) {
  return function random() {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(values, random) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function normalizePaddock(paddock = {}) {
  return {
    left: Math.max(0, Math.min(COLS - 3, Number.isInteger(paddock.left) ? paddock.left : 0)),
    right: Math.min(COLS - 1, Math.max(2, Number.isInteger(paddock.right) ? paddock.right : COLS - 1)),
    top: Math.max(0, Math.min(ROWS - 3, Number.isInteger(paddock.top) ? paddock.top : 0)),
    bottom: Math.min(ROWS - 1, Math.max(2, Number.isInteger(paddock.bottom) ? paddock.bottom : ROWS - 1)),
  };
}

function expandFenceCells(fences = []) {
  const cells = [];
  for (const fence of fences) {
    if (Array.isArray(fence)) {
      for (const [col, row] of fence) cells.push({ col, row });
    } else if (Number.isInteger(fence.row) && Array.isArray(fence.cols)) {
      for (const col of fence.cols) cells.push({ col, row: fence.row });
    } else if (Number.isInteger(fence.col) && Array.isArray(fence.rows)) {
      for (const row of fence.rows) cells.push({ col: fence.col, row });
    }
  }
  return cells;
}

function expandCellList(cells = []) {
  return cells
    .filter(({ col, row }) => Number.isInteger(col) && Number.isInteger(row))
    .map(({ col, row }) => ({ col, row }));
}

function openCellsConnected(grid, start) {
  if (grid[start.row]?.[start.col] === WALL) return false;
  const seen = new Set([keyOf(start.col, start.row)]);
  const queue = [start];
  for (const cell of queue) {
    for (const direction of [{ col: 1, row: 0 }, { col: -1, row: 0 }, { col: 0, row: 1 }, { col: 0, row: -1 }]) {
      const next = { col: cell.col + direction.col, row: cell.row + direction.row };
      const key = keyOf(next.col, next.row);
      if (seen.has(key) || grid[next.row]?.[next.col] !== FLOOR) continue;
      seen.add(key);
      queue.push(next);
    }
  }

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (grid[row][col] === FLOOR && !seen.has(keyOf(col, row))) return false;
    }
  }
  return true;
}

export function createLevel(seed = 1729, options = {}) {
  const random = mulberry32(seed);
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(FLOOR));
  const paddock = normalizePaddock(options.paddock);
  const playerSpawn = options.playerSpawn ?? { col: 1, row: 1 };
  const enemySpawns = options.enemySpawns ?? [
    { col: 11, row: 9, type: "rooster" },
    { col: 11, row: 1, type: "goat" },
    { col: 1, row: 9, type: "cow" },
  ];
  const hayDensity = Math.min(0.8, Math.max(0.25, Number(options.hayDensity) || 0.58));
  const itemTypes = options.itemTypes ?? ["bomb", "flame", "speed", "flame", "bomb"];

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const outsidePaddock = col < paddock.left || col > paddock.right || row < paddock.top || row > paddock.bottom;
      const isBorder = row === paddock.top || col === paddock.left || row === paddock.bottom || col === paddock.right;
      const isPillar = row % 2 === 0 && col % 2 === 0;
      if (outsidePaddock || isBorder || isPillar) grid[row][col] = WALL;
    }
  }

  for (const { col, row } of expandFenceCells(options.fences)) {
    if (grid[row]?.[col] !== FLOOR) continue;
    grid[row][col] = WALL;
    if (!openCellsConnected(grid, playerSpawn)) grid[row][col] = FLOOR;
  }

  const safeCells = new Set();
  const clearSpawnPocket = ({ col, row }) => {
    safeCells.add(keyOf(col, row));
    for (const direction of [{ col: 1, row: 0 }, { col: -1, row: 0 }, { col: 0, row: 1 }, { col: 0, row: -1 }]) {
      const neighborCol = col + direction.col;
      const neighborRow = row + direction.row;
      if (grid[neighborRow]?.[neighborCol] === FLOOR) safeCells.add(keyOf(neighborCol, neighborRow));
    }
  };
  clearSpawnPocket(playerSpawn);
  enemySpawns.forEach(clearSpawnPocket);
  expandCellList(options.safeCells).forEach(({ col, row }) => {
    if (grid[row]?.[col] === FLOOR) safeCells.add(keyOf(col, row));
  });

  const hayCells = [];
  const remainingFloorCells = [];
  for (let row = 1; row < ROWS - 1; row += 1) {
    for (let col = 1; col < COLS - 1; col += 1) {
      if (grid[row][col] !== FLOOR || safeCells.has(keyOf(col, row))) continue;
      if (random() < hayDensity) {
        grid[row][col] = HAY;
        hayCells.push({ col, row });
      } else {
        remainingFloorCells.push({ col, row });
      }
    }
  }

  const minimumHayCount = itemTypes.length + (options.hasKey ? 2 : 1);
  for (const cell of shuffle(remainingFloorCells, random)) {
    if (hayCells.length >= minimumHayCount) break;
    grid[cell.row][cell.col] = HAY;
    hayCells.push(cell);
  }

  // The map stays the same, but its secrets move when the caller passes a new seed.
  const secrets = Number.isFinite(options.secretSeed) ? mulberry32(options.secretSeed) : random;
  const exitCandidates = hayCells
    .filter(({ col, row }) => col + row > 10)
    .sort((a, b) => (b.col + b.row) - (a.col + a.row));
  const exitCell = exitCandidates[Math.floor(secrets() * Math.min(5, exitCandidates.length))] ?? hayCells[0];

  const itemCandidates = shuffle(
    hayCells.filter(({ col, row }) => keyOf(col, row) !== keyOf(exitCell.col, exitCell.row)),
    secrets,
  );
  const hidden = Object.create(null);
  hidden[keyOf(exitCell.col, exitCell.row)] = "exit";
  if (options.hasKey) {
    const distanceToExit = ({ col, row }) => Math.abs(col - exitCell.col) + Math.abs(row - exitCell.row);
    const farIndex = itemCandidates.findIndex((cell) => distanceToExit(cell) >= KEY_EXIT_DISTANCE);
    const [keyCell] = itemCandidates.splice(Math.max(0, farIndex), 1);
    hidden[keyOf(keyCell.col, keyCell.row)] = "key";
  }
  itemTypes.forEach((type, index) => {
    const cell = itemCandidates[index];
    if (cell) hidden[keyOf(cell.col, cell.row)] = type;
  });

  return { grid, hidden, playerSpawn, enemySpawns, paddock };
}

export function traceExplosion(grid, originCol, originRow, range, bombCells = new Set()) {
  const cells = [{ col: originCol, row: originRow }];
  const directions = [
    { col: 1, row: 0 },
    { col: -1, row: 0 },
    { col: 0, row: 1 },
    { col: 0, row: -1 },
  ];

  for (const direction of directions) {
    for (let distance = 1; distance <= range; distance += 1) {
      const col = originCol + direction.col * distance;
      const row = originRow + direction.row * distance;
      const tile = grid[row]?.[col] ?? WALL;
      if (tile === WALL) break;

      cells.push({ col, row });
      if (tile === HAY || bombCells.has(keyOf(col, row))) break;
    }
  }

  return cells;
}
