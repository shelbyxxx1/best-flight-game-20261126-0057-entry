import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { resolve, relative, dirname, join } from 'node:path';
import { htmlFacts, sourceImports } from '../vendor/makefun-game.ts';

const root = resolve('game');
const files = [];
function walk(directory) { for (const entry of readdirSync(directory, { withFileTypes: true })) { const path = join(directory, entry.name); if (entry.isDirectory()) walk(path); else files.push(path); } }
walk(root);
let references = 0;
function validate(reference, from) {
  assert.ok(reference.startsWith('./') || reference.startsWith('../'), `${relative(root, from)} has a non-relative reference: ${reference}`);
  const destination = resolve(dirname(from), reference);
  assert.ok(relative(root, destination) && !relative(root, destination).startsWith('..'), `Reference escapes game/: ${reference}`);
  assert.ok(existsSync(destination) && statSync(destination).isFile(), `Referenced file exists: ${reference}`); references++;
}
const html = readFileSync(join(root, 'index.html'), 'utf8');
for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) validate(match[1], join(root, 'index.html'));
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|eval|localStorage|sessionStorage|indexedDB|sendBeacon|importScripts)\s*\(|\bnew\s+Function\b|document\s*\.\s*cookie|serviceWorker|data:|https?:\/\//.test(source), `No network, storage, eval, external URLs or data URIs in ${relative(root, file)}`);
  if (file.endsWith('.js')) for (const reference of sourceImports(source)) validate(typeof reference === 'string' ? reference : reference.specifier, file);
}
assert.ok(htmlFacts(html));
for (const name of ['config', 'random', 'world', 'flight', 'input', 'audio', 'render', 'hud', 'missions', 'shots', 'main']) assert.ok(existsSync(join(root, 'src', `${name}.js`)));
console.log(`PASS static sandbox: ${files.length} game files, ${references} relative references, no forbidden APIs or external resources.`);
