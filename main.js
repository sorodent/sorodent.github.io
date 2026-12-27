import { burst, crumbAt } from './crumbs.js';
import { generate, neighbor, solve, spots, N, E, S, W } from './maze.js';

const canvas = document.querySelector('canvas');
const card = document.querySelector('section');
const button = document.querySelector('button');
const tiles = [...document.querySelectorAll('nav a')];
const ctx = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');

const CELL = 44;
const EXPLORE_MS = 700;
const CELLS_PER_SECOND = 9;
const REST_MS = 900;
const PROJECT_RUN_S = 2.5;
const RIPPLE_MS = 800;

const muffin = new Image();
muffin.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(button.querySelector('svg')))}`;

let width, height, cw, ch, maze, walls, mouse, treat, run, ripple;
let crumbs = [];
let homes = [];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const center = (cell) => [((cell % maze.cols) + 0.5) * cw, (Math.floor(cell / maze.cols) + 0.5) * ch];

function build() {
  const box = canvas.getBoundingClientRect();
  const text = card.getBoundingClientRect();
  const scale = devicePixelRatio || 1;
  width = box.width;
  height = box.height;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const cols = Math.max(2, Math.round(width / CELL));
  const rows = Math.max(2, Math.round(height / CELL));
  cw = width / cols;
  ch = height / rows;

  const blocked = new Set();
  for (let y = Math.floor((text.top - box.top) / ch); y < rows; y++) {
    for (let x = 0; x < Math.min(cols, Math.ceil((text.right - box.left) / cw)); x++) blocked.add(y * cols + x);
  }
  maze = generate(cols, rows, blocked);
  walls = wallPath();
  ripple = null;
  if (!maze.cells.includes(mouse)) mouse = maze.cells[0];
  homes = spots(maze, tiles.length, mouse);
  tiles.forEach((tile, i) => {
    const [x, y] = center(homes[i] ?? maze.cells[0]);
    tile.style.left = `${x}px`;
    tile.style.top = `${y}px`;
  });
  follow();
}

const wander = () => chase(pick(maze.cells.filter((c) => c !== mouse && !homes.includes(c))));

// Sends the mouse to the project named in the address, or back to looking for cheese.
function follow() {
  const at = tiles.findIndex((tile) => tile.hash === location.hash);
  tiles.forEach((tile, i) => (i === at ? tile.setAttribute('aria-current', 'true') : tile.removeAttribute('aria-current')));
  if (at < 0) return wander();
  treat = null;
  run = { ...solve(maze, mouse, homes[at]), start: performance.now() };
  if (run.path.length > 1) run.path.pop();
  run.speed = Math.max(CELLS_PER_SECOND, run.path.length / PROJECT_RUN_S);
  if (still.matches) draw(run.start);
}

function wallPath() {
  const path = new Path2D();
  const inside = new Set(maze.cells);
  for (const cell of maze.cells) {
    const x = (cell % maze.cols) * cw;
    const y = Math.floor(cell / maze.cols) * ch;
    const edges = [
      [N, x, y, x + cw, y],
      [W, x, y, x, y + ch],
      [S, x, y + ch, x + cw, y + ch],
      [E, x + cw, y, x + cw, y + ch],
    ];
    for (const [dir, x1, y1, x2, y2] of edges) {
      if (maze.links[cell] & dir) continue;
      if ((dir === S || dir === E) && inside.has(neighbor(maze, cell, dir))) continue;
      path.moveTo(x1, y1);
      path.lineTo(x2, y2);
    }
  }
  return path;
}

function pressMuffin() {
  location.hash = '';
  const oldWalls = walls;
  build();
  if (!still.matches) {
    const now = performance.now();
    const box = canvas.getBoundingClientRect();
    const from = button.getBoundingClientRect();
    const x = from.left + from.width / 2 - box.left;
    const y = from.top + from.height / 3 - box.top;
    ripple = { x, y, oldWalls, start: now };
    crumbs = [...crumbs.filter((c) => crumbAt(c, now)), ...burst(x, y, now)];
  }
  chase(treat.cell, true, still.matches ? 0 : RIPPLE_MS);
}

function chase(cell, isMuffin = false, delay = 0) {
  treat = { cell, isMuffin };
  run = { ...solve(maze, mouse, cell), start: performance.now() + delay, speed: CELLS_PER_SECOND };
  if (still.matches) draw(run.start);
}

function pointOnPath(progress) {
  const i = Math.min(Math.floor(progress), run.path.length - 1);
  const [x1, y1] = center(run.path[i]);
  const [x2, y2] = center(run.path[Math.min(i + 1, run.path.length - 1)]);
  const t = progress - i;
  return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
}

function strokePath(from, to) {
  ctx.beginPath();
  ctx.moveTo(...pointOnPath(from));
  for (let i = Math.floor(from) + 1; i < to; i++) ctx.lineTo(...center(run.path[i]));
  ctx.lineTo(...pointOnPath(to));
  ctx.stroke();
}

function drawWalls(now) {
  ctx.strokeStyle = '#a5e3c4';
  ctx.lineWidth = 5;
  const progress = ripple ? (now - ripple.start) / RIPPLE_MS : 1;
  if (progress >= 1) {
    ctx.stroke(walls);
    return;
  }
  const radius = Math.max(0, progress) * Math.hypot(width, height);
  const circle = new Path2D();
  circle.arc(ripple.x, ripple.y, radius, 0, 7);
  const outside = new Path2D(circle);
  outside.rect(0, 0, width, height);

  ctx.save();
  ctx.clip(outside, 'evenodd');
  ctx.stroke(ripple.oldWalls);
  ctx.restore();
  ctx.save();
  ctx.clip(circle);
  ctx.stroke(walls);
  ctx.restore();
  ctx.strokeStyle = '#ffcb2e';
  ctx.lineWidth = 10 * (1 - progress);
  ctx.stroke(circle);
}

function drawCrumbs(now) {
  for (const crumb of crumbs) {
    const at = crumbAt(crumb, now);
    if (!at) continue;
    ctx.fillStyle = crumb.color;
    ctx.beginPath();
    ctx.arc(at.x, at.y, at.size, 0, 7);
    ctx.fill();
  }
}

function drawTreat(size) {
  const [x, y] = center(treat.cell);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  if (treat.isMuffin) {
    ctx.drawImage(muffin, -16, -16, 32, 32);
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#ffcb2e';
  ctx.beginPath();
  ctx.moveTo(-13, 3);
  ctx.lineTo(11, -10);
  ctx.quadraticCurveTo(14, -4, 13, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f0a81c';
  ctx.fillRect(-13, 3, 26, 8);
  ctx.fillStyle = '#b87708';
  for (const [hx, hy, r] of [[-6, 7, 2.2], [4, 6, 2.6], [7, -3, 2]]) {
    ctx.beginPath();
    ctx.arc(hx, hy, r, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

function drawMouse(progress, now) {
  const [x, y] = pointOnPath(progress);
  const last = run.path.length - 1;
  const [ax, ay] = pointOnPath(Math.max(0, progress - 0.35));
  const [bx, by] = pointOnPath(Math.min(last, progress + 0.35));
  const angle = Math.atan2(by - ay, bx - ax);
  const moving = progress > 0 && progress < last;
  const wiggle = moving ? Math.sin(now / 45) * 3 : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1.25, 1.25);
  ctx.strokeStyle = '#ff9db0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.quadraticCurveTo(-16, wiggle * 2, -22, -wiggle);
  ctx.stroke();
  ctx.fillStyle = '#f7fbf8';
  ctx.beginPath();
  ctx.ellipse(-1, 0, 11, 7.5, 0, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.quadraticCurveTo(8, -8, 1, -6);
  ctx.lineTo(1, 6);
  ctx.quadraticCurveTo(8, 8, 15, 0);
  ctx.fill();
  ctx.fillStyle = '#ff9db0';
  for (const [ex, ey, r] of [[3, -6.5, 4], [3, 6.5, 4], [15, 0, 1.8]]) {
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#06291d';
  for (const ey of [-2.8, 2.8]) {
    ctx.beginPath();
    ctx.arc(9, ey, 1.3, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

function draw(now) {
  const elapsed = Math.max(0, now - run.start);
  const last = run.path.length - 1;
  const progress = still.matches
    ? 0
    : Math.min(last, Math.max(0, ((elapsed - EXPLORE_MS) / 1000) * run.speed));
  const searched = still.matches ? 1 : Math.min(1, elapsed / EXPLORE_MS);
  mouse = run.path[Math.round(progress)];

  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = ctx.lineJoin = 'round';

  ctx.fillStyle = 'rgb(255 255 255 / 0.09)';
  ctx.beginPath();
  for (const cell of run.explored.slice(0, Math.ceil(run.explored.length * searched))) {
    ctx.rect((cell % maze.cols) * cw, Math.floor(cell / maze.cols) * ch, cw + 0.5, ch + 0.5);
  }
  ctx.fill();

  if (searched === 1) {
    ctx.strokeStyle = '#ffcb2e';
    ctx.lineWidth = 4;
    ctx.setLineDash([1, 11]);
    strokePath(progress, last);
    ctx.setLineDash([]);
  }

  drawWalls(now);

  const arrivedAt = EXPLORE_MS + (last / run.speed) * 1000;
  const eaten = still.matches ? 0 : Math.min(1, Math.max(0, (elapsed - arrivedAt) / 300));
  if (treat && eaten < 1 && (still.matches || now >= run.start)) drawTreat(1 - eaten);
  drawMouse(progress, now);
  drawCrumbs(now);

  if (treat && !still.matches && elapsed > arrivedAt + REST_MS) wander();
}

function frame(now) {
  if (!still.matches) draw(now);
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', (event) => {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - box.left) / cw);
  const y = Math.floor((event.clientY - box.top) / ch);
  const cell = y * maze.cols + x;
  if (!maze.cells.includes(cell) || cell === mouse) return;
  location.hash = '';
  chase(cell);
});
button.addEventListener('click', pressMuffin);
addEventListener('hashchange', () => {
  if (location.hash || !treat) follow();
});
still.addEventListener('change', build);

const observer = new ResizeObserver(build);
observer.observe(canvas);
observer.observe(card);
build();
requestAnimationFrame(frame);
