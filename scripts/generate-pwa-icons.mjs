import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = resolve(root, "public/icons");

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
    }
  }
  return (value ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function createIcon(size, maskable = false) {
  const pixels = Buffer.alloc(size * size * 4);
  const padding = maskable ? Math.round(size * 0.1) : 0;
  const corner = Math.round(size * (maskable ? 0.18 : 0.2));
  const left = padding;
  const top = padding;
  const right = size - padding - 1;
  const bottom = size - padding - 1;
  const radius = Math.min(corner, Math.floor((right - left + 1) / 2));

  function insideRoundedSquare(x, y) {
    if (x < left || x > right || y < top || y > bottom) return false;
    const cx = x < left + radius ? left + radius : right - radius;
    const cy = y < top + radius ? top + radius : bottom - radius;
    if (
      (x < left + radius || x > right - radius) &&
      (y < top + radius || y > bottom - radius)
    ) {
      return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
    }
    return true;
  }

  function onBrace(x, y, direction) {
    const normalizedX = direction < 0 ? x / size : 1 - x / size;
    const normalizedY = y / size;
    const stroke = 0.032;
    const points = [
      [0.45, 0.24],
      [0.39, 0.24],
      [0.35, 0.29],
      [0.35, 0.41],
      [0.32, 0.47],
      [0.26, 0.5],
      [0.32, 0.53],
      [0.35, 0.59],
      [0.35, 0.71],
      [0.39, 0.76],
      [0.45, 0.76],
    ];

    function distanceToSegment(start, end) {
      const dx = end[0] - start[0];
      const dy = end[1] - start[1];
      const lengthSquared = dx * dx + dy * dy;
      const projection = Math.max(
        0,
        Math.min(
          1,
          ((normalizedX - start[0]) * dx + (normalizedY - start[1]) * dy) /
            lengthSquared,
        ),
      );
      return Math.hypot(
        normalizedX - (start[0] + projection * dx),
        normalizedY - (start[1] + projection * dy),
      );
    }

    return points
      .slice(1)
      .some(
        (point, index) => distanceToSegment(points[index], point) <= stroke,
      );
  }

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      const background = maskable || insideRoundedSquare(x, y);
      const brace = onBrace(x, y, -1) || onBrace(x, y, 1);
      pixels[offset] = brace ? 255 : background ? 37 : 255;
      pixels[offset + 1] = brace ? 255 : background ? 99 : 255;
      pixels[offset + 2] = brace ? 255 : background ? 235 : 255;
      pixels[offset + 3] = maskable || background || brace ? 255 : 0;
    }
  }

  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const rowOffset = y * (size * 4 + 1);
    raw[rowOffset] = 0;
    pixels.copy(raw, rowOffset + 1, y * size * 4, (y + 1) * size * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(outputDirectory, { recursive: true });
writeFileSync(
  resolve(outputDirectory, "apple-touch-icon.png"),
  createIcon(180),
);
writeFileSync(resolve(outputDirectory, "icon-192.png"), createIcon(192));
writeFileSync(resolve(outputDirectory, "icon-512.png"), createIcon(512));
writeFileSync(
  resolve(outputDirectory, "icon-maskable-512.png"),
  createIcon(512, true),
);
