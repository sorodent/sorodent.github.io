import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, neighbor, solve, spots, N, E, S, W } from './maze.js';

const linkCount = (maze) =>
  maze.cells.reduce((sum, c) => sum + [N, E, S, W].filter((d) => maze.links[c] & d).length, 0) / 2;

test('every cell is reachable and there are no loops', () => {
  const maze = generate(20, 12);
  assert.equal(maze.cells.length, 240);
  assert.equal(solve(maze, 0, -1).explored.length, 240);
  assert.equal(linkCount(maze), 239);
});

test('blocked cells stay out of the maze', () => {
  const blocked = new Set([40, 41, 50, 51]);
  const maze = generate(10, 6, blocked);
  assert.equal(maze.cells.length, 56);
  for (const cell of blocked) assert.equal(maze.links[cell], 0);
});

test('a split grid keeps only its largest area', () => {
  const maze = generate(5, 1, new Set([1]));
  assert.deepEqual(maze.cells, [2, 3, 4]);
});

test('a fully blocked grid gives an empty maze', () => {
  assert.deepEqual(generate(2, 1, new Set([0, 1])).cells, []);
});

test('the path only walks through open walls', () => {
  const maze = generate(15, 15);
  const { path } = solve(maze, 0, 224);
  assert.equal(path[0], 0);
  assert.equal(path.at(-1), 224);
  for (let i = 1; i < path.length; i++) {
    const step = [N, E, S, W].find((d) => neighbor(maze, path[i - 1], d) === path[i]);
    assert.ok(maze.links[path[i - 1]] & step);
  }
});

test('spots are different dead ends and skip the avoided cell', () => {
  const maze = generate(20, 12);
  const first = spots(maze, 4, -1, () => 0)[0];
  const cells = spots(maze, 4, first, () => 0);
  assert.equal(new Set(cells).size, 4);
  assert.ok(!cells.includes(first));
  for (const cell of cells) assert.ok([N, E, S, W].includes(maze.links[cell]));
});

test('spots fall back to any cell in a tiny maze', () => {
  const maze = generate(5, 1);
  assert.equal(new Set(spots(maze, 4)).size, 4);
  assert.deepEqual(spots(generate(1, 1, new Set([0])), 4), []);
});
