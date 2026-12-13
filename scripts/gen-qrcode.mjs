// Gera o QR Code do museu em SVG e PNG, sem serviço externo.
// Uso: node scripts/gen-qrcode.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import { encodeQR, qrToSVG } from './qr-encoder.mjs';

export const MUSEUM_URL = 'https://galeriapresidencial3d.vercel.app/';
const out = new URL('../dist/assets/qr/', import.meta.url);

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** PNG em tons de cinza de 8 bits; cada módulo vira um quadrado de `scale` px. */
export function qrToPNG(qr, { scale = 16, margin = 4, dark = [0x19, 0x3f, 0x36] } = {}) {
  const dim = (qr.size + margin * 2) * scale;
  const rows = [];
  for (let py = 0; py < dim; py++) {
    const row = Buffer.alloc(1 + dim * 3); // filtro 0 + RGB
    const y = Math.floor(py / scale) - margin;
    for (let px = 0; px < dim; px++) {
      const x = Math.floor(px / scale) - margin;
      const on = y >= 0 && y < qr.size && x >= 0 && x < qr.size && qr.modules[y][x];
      const [r, g, b] = on ? dark : [255, 255, 255];
      row[1 + px * 3] = r; row[2 + px * 3] = g; row[3 + px * 3] = b;
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(dim, 0); ihdr.writeUInt32BE(dim, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (import.meta.url === new URL(process.argv[1], 'file:').href || process.argv[1]?.endsWith('gen-qrcode.mjs')) {
  // Nível Q: aguenta ~25% do código danificado ou mal iluminado.
  const qr = encodeQR(MUSEUM_URL, { ecl: 'Q' });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(new URL('galeria-presidencial-qr.svg', out), qrToSVG(qr, { title: 'QR Code: ' + MUSEUM_URL }));
  fs.writeFileSync(new URL('galeria-presidencial-qr.png', out), qrToPNG(qr, { scale: 24 }));
  console.log(`QR versão ${qr.version}-${qr.ecl}, ${qr.size}×${qr.size} módulos, máscara ${qr.mask} → dist/assets/qr/`);
}
