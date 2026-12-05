// Generates the PNG app icons (home screen / installed app / apple-touch-icon)
// with no external deps/tools: `node scripts/generate-icons.cjs`.
//
// Draws the same mark as public/favicon.svg and the header's brand icon: the
// white outlined tag (TagIcon in src/components/icons.tsx) on the accent
// color. The tag is rasterized from its SVG geometry with anti-aliased
// strokes (distance-to-path coverage), so it matches the vector icon.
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

const BG = [79, 70, 229]; // #4f46e5, the app's accent color
const FG = [255, 255, 255];

// --- The tag mark, in TagIcon's 24x24 viewBox coordinates -----------------
// Path: M12.59 2.59 3 12.17V21h8.83l9.58-9.59a2 2 0 0 0 0-2.82l-6-6a2 2 0 0 0-2.82 0Z
// The two `a2 2` arcs are the rounded corners centered at (20,10) and (14,4);
// they're flattened into short segments here.
function arcPoints(cx, cy, r, fromDeg, toDeg, steps = 24) {
  const pts = [];
  for (let i = 1; i <= steps; i++) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

const TAG_OUTLINE = [
  [12.59, 2.59],
  [3, 12.17],
  [3, 21],
  [11.83, 21],
  [21.41, 11.41],
  ...arcPoints(20, 10, 2, 45, -45), // right corner, bulging out through (22,10)
  [15.41, 2.59],
  ...arcPoints(14, 4, 2, -45, -135), // top corner, bulging out through (14,2)
];
const TAG_HOLE = { cx: 8.5, cy: 15.5, r: 1.5 };
// Bounding box of the drawn mark (stroke included), used to center it.
const TAG_CENTER = [12.5, 11.5];

function distanceToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function distanceToTag(x, y) {
  let d = Math.abs(Math.hypot(x - TAG_HOLE.cx, y - TAG_HOLE.cy) - TAG_HOLE.r);
  for (let i = 0; i < TAG_OUTLINE.length; i++) {
    const a = TAG_OUTLINE[i];
    const b = TAG_OUTLINE[(i + 1) % TAG_OUTLINE.length]; // closed path (Z)
    d = Math.min(d, distanceToSegment(x, y, a, b));
  }
  return d;
}

// `markRatio`: how much of the icon's width the 24-unit icon box spans.
// Full-bleed square background: launchers and iOS apply their own corner
// rounding / mask, and iOS fills transparent pixels with black.
function drawIcon(size, markRatio) {
  const scale = (size * markRatio) / 24; // pixels per icon unit
  const halfStroke = 1; // stroke-width 2, as in TagIcon
  return (px, py) => {
    // Pixel center -> icon units, with the mark centered in the tile.
    const x = (px + 0.5 - size / 2) / scale + TAG_CENTER[0];
    const y = (py + 0.5 - size / 2) / scale + TAG_CENTER[1];
    const distancePx = (distanceToTag(x, y) - halfStroke) * scale;
    const coverage = Math.max(0, Math.min(1, 0.5 - distancePx)); // 1px anti-aliasing
    const mix = (bg, fg) => Math.round(bg + (fg - bg) * coverage);
    return [mix(BG[0], FG[0]), mix(BG[1], FG[1]), mix(BG[2], FG[2]), 255];
  };
}

function writeIcon(file, size, markRatio) {
  const png = makePng(size, size, drawIcon(size, markRatio));
  fs.writeFileSync(file, png);
  console.log('wrote', file, png.length, 'bytes');
}

const outDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

writeIcon(path.join(outDir, 'icon-192.png'), 192, 0.62);
writeIcon(path.join(outDir, 'icon-512.png'), 512, 0.62);
// Maskable icons can be cropped to a circle of 80% diameter, so the mark is
// kept well inside that safe zone.
writeIcon(path.join(outDir, 'icon-maskable-512.png'), 512, 0.48);
