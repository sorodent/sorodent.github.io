export const N = 1, E = 2, S = 4, W = 8;

const OPPOSITE = { [N]: S, [E]: W, [S]: N, [W]: E };

export function neighbor(maze, cell, dir) {
  const { cols, rows } = maze;
  const x = cell % cols;
  const y = Math.floor(cell / cols);
  if (dir === N) return y > 0 ? cell - cols : -1;
  if (dir === S) return y < rows - 1 ? cell + cols : -1;
  if (dir === W) return x > 0 ? cell - 1 : -1;
  return x < cols - 1 ? cell + 1 : -1;
}

// Blocked cells can split the grid, so only the largest connected area becomes a maze.
function largestArea(grid, blocked) {
  const seen = new Set(blocked);
  let best = [];
  for (let start = 0; start < grid.cols * grid.rows; start++) {
    if (seen.has(start)) continue;
    seen.add(start);
    const area = [start];
    for (const cell of area) {
      for (const dir of [N, E, S, W]) {
        const next = neighbor(grid, cell, dir);
        if (next < 0 || seen.has(next)) continue;
        seen.add(next);
        area.push(next);
      }
    }
    if (area.length > best.length) best = area;
  }
  return best;
}

export function generate(cols, rows, blocked = new Set(), random = Math.random) {
  const maze = { cols, rows, links: new Uint8Array(cols * rows) };
  maze.cells = largestArea(maze, blocked);
  const unvisited = new Set(maze.cells);
  const stack = maze.cells.slice(0, 1);
  unvisited.delete(stack[0]);
  while (stack.length) {
    const cell = stack.at(-1);
    const options = [N, E, S, W].filter((dir) => unvisited.has(neighbor(maze, cell, dir)));
    if (!options.length) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(random() * options.length)];
    const next = neighbor(maze, cell, dir);
    maze.links[cell] |= dir;
    maze.links[next] |= OPPOSITE[dir];
    unvisited.delete(next);
    stack.push(next);
  }
  return maze;
}

// Breadth-first search. `explored` is in visiting order, for the animation.
export function solve(maze, from, to) {
  const cameFrom = new Map([[from, -1]]);
  const explored = [from];
  for (const cell of explored) {
    if (cell === to) break;
    for (const dir of [N, E, S, W]) {
      if (!(maze.links[cell] & dir)) continue;
      const next = neighbor(maze, cell, dir);
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, cell);
      explored.push(next);
    }
  }
  const path = [];
  for (let cell = to; cell !== -1 && cameFrom.has(cell); cell = cameFrom.get(cell)) path.unshift(cell);
  return { path, explored };
}

// Picks cells far apart, at dead ends when there are enough, so nothing has to walk past them.
export function spots(maze, count, avoid = -1, random = Math.random) {
  const free = maze.cells.filter((cell) => cell !== avoid);
  const ends = free.filter((cell) => [N, E, S, W].includes(maze.links[cell]));
  const pool = ends.length < count ? free : ends;
  const gap = (a, b) =>
    Math.hypot((a % maze.cols) - (b % maze.cols), Math.floor(a / maze.cols) - Math.floor(b / maze.cols));
  const chosen = pool.length ? [pool[Math.floor(random() * pool.length)]] : [];
  while (chosen.length < Math.min(count, pool.length)) {
    const room = (cell) => Math.min(...chosen.map((other) => gap(cell, other)));
    chosen.push(pool.reduce((best, cell) => (room(cell) > room(best) ? cell : best)));
  }
  return chosen;
}
