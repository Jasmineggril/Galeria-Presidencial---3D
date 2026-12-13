import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { CATALOG } from '../dist/catalog.js';

const dist = new URL('../dist/', import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL('assets/audio/manifest.json', dist), 'utf8')).recordings;

test('19 narrações gravadas: arquivo presente, íntegro, ligado a uma ficha e sem cópias', () => {
  const ids = Object.keys(manifest);
  assert.equal(ids.length, 19);
  const hashes = new Map();
  for (const id of ids) {
    const rec = manifest[id];
    assert.ok(CATALOG.some(p => p.id === id), `gravação sem ficha: ${id}`);
    assert.equal(rec.src, `assets/audio/${id}.mp3`);
    const file = new URL(rec.src, dist);
    assert.ok(fs.existsSync(file), `áudio ausente: ${rec.src}`);
    const buf = fs.readFileSync(file);
    // MP3 começa com marcador ID3 ou com sincronismo de quadro.
    assert.ok(buf.subarray(0, 3).toString('latin1') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0), `não parece MP3: ${id}`);
    const sha = createHash('sha256').update(buf).digest('hex');
    if (rec.sha256) assert.equal(rec.sha256, sha, `sha256 divergente: ${id}`);
    assert.ok(!hashes.has(sha), `áudio idêntico em ${id} e ${hashes.get(sha)}`);
    hashes.set(sha, id);
    assert.match(rec.disclaimer, /voz sintética/i);
  }
  // Nenhum MP3 solto sem registro no manifesto.
  const loose = fs.readdirSync(new URL('assets/audio/', dist)).filter(f => f.endsWith('.mp3') && !manifest[f.slice(0, -4)]);
  assert.deepEqual(loose, []);
  // As demais fichas usam síntese do navegador.
  assert.equal(CATALOG.filter(p => !manifest[p.id]).length, 17);
});

test('cada ficha tem retrato e prévia do busto publicados em dist/', () => {
  for (const p of CATALOG) {
    for (const rel of [p.image, `assets/studies/${p.id}.webp`]) {
      assert.ok(rel, `ficha sem imagem: ${p.id}`);
      assert.ok(fs.existsSync(new URL(rel, dist)), `arquivo ausente: ${rel}`);
    }
  }
});

test('vercel.json publica dist/ e mantém os cabeçalhos de segurança', () => {
  const cfg = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(cfg.outputDirectory, 'dist');
  const keys = cfg.headers.flatMap(h => h.headers.map(x => x.key));
  for (const k of ['X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy']) assert.ok(keys.includes(k), k);
});
