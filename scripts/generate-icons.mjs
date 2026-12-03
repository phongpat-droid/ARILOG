import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function makeIcon(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const nx = x / size;
      const ny = y / size;

      let R = Math.round(9 + (1 - ny) * 14);
      let G = Math.round(9 + (1 - ny) * 14);
      let B = Math.round(11 + (1 - ny) * 16);
      const A = 255;

      const inset = 0.06;
      const borderW = 0.015;
      if (
        nx > inset &&
        nx < 1 - inset &&
        ny > inset &&
        ny < 1 - inset &&
        (nx < inset + borderW ||
          nx > 1 - inset - borderW ||
          ny < inset + borderW ||
          ny > 1 - inset - borderW)
      ) {
        R = 0;
        G = 184;
        B = 176;
      }

      if (nx >= 0.16 && nx <= 0.84 && ny >= 0.47 && ny <= 0.53) {
        R = 51;
        G = 65;
        B = 85;
      }
      if (
        ((nx >= 0.14 && nx <= 0.21) || (nx >= 0.79 && nx <= 0.86)) &&
        ny >= 0.34 &&
        ny <= 0.66
      ) {
        R = 0;
        G = 184;
        B = 176;
      }
      if (
        ((nx >= 0.22 && nx <= 0.27) || (nx >= 0.73 && nx <= 0.78)) &&
        ny >= 0.39 &&
        ny <= 0.61
      ) {
        R = 25;
        G = 200;
        B = 192;
      }

      const dx = Math.abs(nx - 0.5);
      if (ny >= 0.24 && ny <= 0.72) {
        const expected = ((ny - 0.24) / 0.48) * 0.19;
        if (Math.abs(dx - expected) < 0.042) {
          R = 255;
          G = 255;
          B = 255;
        }
        if (ny >= 0.52 && ny <= 0.59 && dx <= expected) {
          R = 255;
          G = 255;
          B = 255;
        }
      }

      raw[idx] = R;
      raw[idx + 1] = G;
      raw[idx + 2] = B;
      raw[idx + 3] = A;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "icon-192.png"), makeIcon(192));
fs.writeFileSync(path.join(outDir, "icon-512.png"), makeIcon(512));
fs.writeFileSync(path.join(outDir, "apple-touch-icon.png"), makeIcon(180));
console.log("Generated icon-192.png, icon-512.png, apple-touch-icon.png");
