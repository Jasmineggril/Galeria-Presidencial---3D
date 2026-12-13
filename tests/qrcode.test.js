// QR Code do museu: arquivos estáticos coerentes com o codificador e sem serviço externo.
// A leitura real (decodificação) é conferida em tests/qr_decode_test.py, com OpenCV.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { encodeQR, qrToSVG } from '../scripts/qr-encoder.mjs';
import { MUSEUM_URL, qrToPNG } from '../scripts/gen-qrcode.mjs';

const dist = new URL('../dist/', import.meta.url);
const svgFile = fs.readFileSync(new URL('assets/qr/galeria-presidencial-qr.svg', dist), 'utf8').replace(/\r\n/g, '\n');
const pngFile = fs.readFileSync(new URL('assets/qr/galeria-presidencial-qr.png', dist));
const html = fs.readFileSync(new URL('index.html', dist), 'utf8');
const qr = encodeQR(MUSEUM_URL, { ecl: 'Q' });

test('endereço do QR é o do museu publicado', () => {
  assert.equal(MUSEUM_URL, 'https://galeriapresidencial3d.vercel.app/');
  assert.equal(qr.version, 4); assert.equal(qr.size, 33); assert.equal(qr.ecl, 'Q');
});

test('padrões fixos do QR: localizadores nos três cantos e linhas de sincronismo', () => {
  const m = qr.modules, n = qr.size;
  for (const [x0, y0] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    for (let i = 0; i < 7; i++) {
      assert.equal(m[y0][x0 + i], true); assert.equal(m[y0 + 6][x0 + i], true);
      assert.equal(m[y0 + i][x0], true); assert.equal(m[y0 + i][x0 + 6], true);
    }
    assert.equal(m[y0 + 3][x0 + 3], true, 'centro do localizador');
    assert.equal(m[y0 + 1][x0 + 1], false, 'anel claro do localizador');
  }
  for (let i = 8; i < n - 8; i++) { assert.equal(m[6][i], i % 2 === 0); assert.equal(m[i][6], i % 2 === 0); }
  assert.equal(m[n - 8][8], true, 'módulo escuro fixo');
});

test('SVG publicado é exatamente o gerado pelo codificador', () => {
  assert.equal(svgFile, qrToSVG(qr, { title: 'QR Code: ' + MUSEUM_URL }));
  const squares = [...svgFile.matchAll(/M(\d+) (\d+)h1v1h-1z/g)].map(([, x, y]) => `${x - 4},${y - 4}`);
  const dark = qr.modules.flatMap((row, y) => row.flatMap((on, x) => (on ? [`${x},${y}`] : [])));
  assert.deepEqual(squares, dark);
});

test('PNG publicado: 984 × 984 px, igual ao gerado e com os módulos certos', () => {
  assert.deepEqual(pngFile, qrToPNG(qr, { scale: 24 }));
  assert.equal(pngFile.readUInt32BE(16), 984); assert.equal(pngFile.readUInt32BE(20), 984);
  // Lê os pixels de volta e confere o centro de cada módulo.
  let off = 8, idat = [];
  while (off < pngFile.length) { const len = pngFile.readUInt32BE(off), type = pngFile.toString('ascii', off + 4, off + 8); if (type === 'IDAT') idat.push(pngFile.subarray(off + 8, off + 8 + len)); off += 12 + len; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = 1 + 984 * 3;
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) {
    const px = (x + 4) * 24 + 12, py = (y + 4) * 24 + 12;
    const r = raw[py * stride + 1 + px * 3];
    assert.equal(r < 128, qr.modules[y][x], `módulo ${x},${y}`);
  }
});

test('página inicial oferece QR, legenda, compartilhar, copiar e salvar, sem serviço externo', () => {
  assert.match(html, /<section class="share-museum" id="compartilhar"[^>]*><div class="share-qr"><img src="assets\/qr\/galeria-presidencial-qr\.svg"[^>]*alt="QR Code que leva a https:\/\/galeriapresidencial3d\.vercel\.app\/">/);
  assert.match(html, /<p class="share-caption">Escaneie e explore a Galeria Presidencial 3D<\/p>/);
  assert.match(html, /<button id="share-button" class="primary" type="button">Compartilhar museu<\/button>/);
  assert.match(html, /<button id="copy-url-button" class="secondary" type="button">Copiar endereço<\/button>/);
  assert.match(html, /href="assets\/qr\/galeria-presidencial-qr\.png" download="galeria-presidencial-qr\.png"/);
  assert.match(html, /href="assets\/qr\/galeria-presidencial-qr\.svg" download="galeria-presidencial-qr\.svg"/);
  assert.match(html, /<a href="#compartilhar" class="head-share">/, 'atalho no topo da página');
  assert.ok(!/qrserver|chart\.googleapis|quickchart|qrcode\.(?:js|min)/i.test(html), 'nenhum gerador externo de QR');
});
