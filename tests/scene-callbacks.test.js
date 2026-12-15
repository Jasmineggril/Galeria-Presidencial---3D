// Regressão: a cena (scene.js) avisa o museu por callbacks opcionais (`callbacks.x?.()`).
// Se museum.js esquece de fornecer um deles, a interação falha em silêncio: o aviso
// "Examinar objeto" aparecia, mas a ficha nunca abria porque `object` não era passado.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../dist/' + f, import.meta.url), 'utf8');
const scene = read('scene.js');
const museum = read('museum.js');

// Callbacks que a cena chama, mas que são de fato opcionais.
const OPTIONAL = new Set(['rendered']);

/** Trecho do objeto passado a initializeScene({...}) em museum.js. */
function initializeArgs() {
  const start = museum.indexOf('initializeScene({');
  assert.ok(start >= 0, 'museum.js chama initializeScene({...})');
  let depth = 0, i = start + 'initializeScene('.length;
  for (; i < museum.length; i++) {
    if (museum[i] === '{') depth++;
    else if (museum[i] === '}' && --depth === 0) break;
  }
  return museum.slice(start, i + 1);
}

test('museum.js fornece todo callback que a cena chama', () => {
  const used = [...new Set([...scene.matchAll(/callbacks\.([a-zA-Z]+)/g)].map(m => m[1]))];
  const args = initializeArgs();
  const missing = used.filter(name => !OPTIONAL.has(name) && !new RegExp(`[{,\\s]${name}\\s*(:|\\(|,|\\})`).test(args));
  assert.deepEqual(missing, [], 'callbacks chamados pela cena e não fornecidos: ' + missing.join(', '));
});

test('vitrines abrem a ficha do objeto pelo callback `object`', () => {
  assert.match(scene, /function openObject\(id\)\s*\{[^\n]*callbacks\.object\?\.\(id\)/);
  assert.match(initializeArgs(), /object:id=>\{[^\n]*?objectUI\.show\(id\)/);
});
