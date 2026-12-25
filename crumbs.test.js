import { test } from 'node:test';
import assert from 'node:assert/strict';
import { burst, crumbAt } from './crumbs.js';

test('crumbs start at the muffin, fly up, then fall', () => {
  for (const crumb of burst(100, 200, 0)) {
    const start = crumbAt(crumb, 0);
    assert.deepEqual([start.x, start.y], [100, 200]);
    assert.ok(crumbAt(crumb, 30).y < 200);
    assert.ok(crumbAt(crumb, 1090).y > crumbAt(crumb, 800).y);
  }
});

test('crumbs disappear', () => {
  for (const crumb of burst(0, 0, 500)) assert.equal(crumbAt(crumb, 5000), null);
});
