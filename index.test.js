import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

test('every project tile opens a panel with the same name and a link', () => {
  const tiles = [...html.matchAll(/<a href="#(\w+)" title="([^"]+)" aria-label="([^"]+)"/g)];
  const panels = new Map(
    [...html.matchAll(/<article id="(\w+)">([\s\S]*?)<\/article>/g)].map(([, id, body]) => [id, body]),
  );
  panels.delete('hello');
  assert.deepEqual(tiles.map(([, id]) => id), [...panels.keys()]);
  for (const [, id, title, label] of tiles) {
    assert.equal(label, title);
    assert.ok(panels.get(id).includes(`<h2>${title}</h2>`));
    assert.match(panels.get(id), /<a href="https:\/\/[^"]+">/);
  }
});
