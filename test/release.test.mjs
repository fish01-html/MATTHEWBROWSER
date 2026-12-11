import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const { version } = JSON.parse(read('../package.json'));
test('asset cache-busting versions match package.json', () => {
  const html = read('../public/index.html');
  const versions = [...html.matchAll(/\.(?:css|js)\?v=([\d.]+)/g)].map(m => m[1]);
  assert.ok(versions.length >= 2);
  versions.forEach(v => assert.equal(v, version));
});
test('every home shortcut exists in the catalog', () => {
  const app = read('../public/js/app.js');
  const catalog = read('../public/js/catalog.js');
  const order = app.match(/const order = \[([^\]]+)\]/)[1].match(/'([^']+)'/g).map(x => x.slice(1, -1));
  assert.equal(order.length, 8);
  order.forEach(id => assert.ok(catalog.includes(`id:'${id}'`), id));
});
