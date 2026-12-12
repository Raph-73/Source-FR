#!/usr/bin/env node
/* Draws the SushiScan mark (black disc, white ring, two italic H shapes) as a
 * 1024 px PNG with no external library: 3x supersampled raster + zlib PNG. */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT = 1024;
const SS = 3;
const N = OUT * SS;
const CX = N / 2;
const CY = N / 2;

const pixels = new Uint8Array(N * N * 4);
// White background.
pixels.fill(255);

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Skew helper: top of the glyph sits to the right (italic lean).
const SKEW = 0.1;
function skew(x, y) {
  return [x + (N - y) * SKEW, y];
}

const stem = 62 * SS;
const glyphW = 236 * SS;
const glyphH = 650 * SS;
const top = 190 * SS;
const bottom = top + glyphH;
const barTop = top + glyphH * 0.42;
const barBottom = barTop + 74 * SS;
const h1 = 266 * SS;
const h2 = 522 * SS;

function bar(x0, y0, x1, y1) {
  return [skew(x0, y0), skew(x1, y0), skew(x1, y1), skew(x0, y1)];
}
function glyph(x0) {
  return [
    bar(x0, top, x0 + stem, bottom),
    bar(x0 + glyphW - stem, top, x0 + glyphW, bottom),
    bar(x0, barTop, x0 + glyphW, barBottom)
  ];
}
const polygons = [...glyph(h1), ...glyph(h2)].map((poly) => {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  return { poly, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
});

const discR = 500 * SS;
const ringR = 468 * SS;
const ringHalf = 5.5 * SS;

for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const dx = x + 0.5 - CX;
    const dy = y + 0.5 - CY;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= discR) {
      pixels[i] = 0; pixels[i + 1] = 0; pixels[i + 2] = 0; pixels[i + 3] = 255;
      if (Math.abs(d - ringR) <= ringHalf) {
        pixels[i] = 255; pixels[i + 1] = 255; pixels[i + 2] = 255;
      }
    }
    for (const box of polygons) {
      if (x < box.minX || x > box.maxX || y < box.minY || y > box.maxY) continue;
      if (pointInPolygon(x + 0.5, y + 0.5, box.poly)) {
        pixels[i] = 255; pixels[i + 1] = 255; pixels[i + 2] = 255; pixels[i + 3] = 255;
        break;
      }
    }
  }
}

// Box-filter down to OUT x OUT.
const out = Buffer.alloc(OUT * OUT * 4);
for (let y = 0; y < OUT; y++) {
  for (let x = 0; x < OUT; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const i = (((y * SS + sy) * N) + (x * SS + sx)) * 4;
        r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2]; a += pixels[i + 3];
      }
    }
    const n = SS * SS, o = (y * OUT + x) * 4;
    out[o] = Math.round(r / n);
    out[o + 1] = Math.round(g / n);
    out[o + 2] = Math.round(b / n);
    out[o + 3] = Math.round(a / n);
  }
}

// PNG encode (RGBA, filter 0).
const raw = Buffer.alloc(OUT * (OUT * 4 + 1));
for (let y = 0; y < OUT; y++) {
  raw[y * (OUT * 4 + 1)] = 0;
  out.copy(raw, y * (OUT * 4 + 1) + 1, y * OUT * 4, (y + 1) * OUT * 4);
}
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(OUT, 0); ihdr.writeUInt32BE(OUT, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
]);
const target = path.join(__dirname, '..', 'Synthetiq-Module-Making-Kit', 'SushiScan', 'icon.png');
fs.writeFileSync(target, png);
console.log('wrote', target, png.length + ' bytes');
