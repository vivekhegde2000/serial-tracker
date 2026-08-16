// One-off script to generate simple PNG app icons (no external deps/tools).
// Draws a solid background with a white "barcode" motif, matching the app's theme.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makePng(width, height, pixelFn) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  let offset = 0;
  for (let y = 0; y < height; y++) {
    raw[offset++] = 0; // no filter
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y);
      raw[offset++] = r;
      raw[offset++] = g;
      raw[offset++] = b;
      raw[offset++] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const BG = [37, 99, 235]; // #2563eb
const FG = [255, 255, 255];

function drawIcon(width, height, padRatio) {
  const pad = width * padRatio;
  const barAreaX0 = pad;
  const barAreaX1 = width - pad;
  const barAreaY0 = height * 0.32;
  const barAreaY1 = height * 0.68;

  // barcode-style stripe widths (relative units), repeated to fill the area
  const pattern = [3, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2];
  const unit = (barAreaX1 - barAreaX0) / pattern.reduce((a, b) => a + b, 0);

  const bars = [];
  let x = barAreaX0;
  pattern.forEach((w, i) => {
    const barW = w * unit;
    if (i % 2 === 0) bars.push([x, x + barW]);
    x += barW;
  });

  return (px, py) => {
    const inCircle = true;
    if (!inCircle) return [...BG, 255];
    if (py >= barAreaY0 && py <= barAreaY1) {
      for (const [x0, x1] of bars) {
        if (px >= x0 && px < x1) return [...FG, 255];
      }
    }
    return [...BG, 255];
  };
}

function writeIcon(file, size, padRatio) {
  const png = makePng(size, size, drawIcon(size, size, padRatio));
  fs.writeFileSync(file, png);
  console.log('wrote', file, png.length, 'bytes');
}

const outDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

writeIcon(path.join(outDir, 'icon-192.png'), 192, 0.16);
writeIcon(path.join(outDir, 'icon-512.png'), 512, 0.16);
// maskable needs extra safe-zone padding so the OS mask doesn't clip the design
writeIcon(path.join(outDir, 'icon-maskable-512.png'), 512, 0.26);
