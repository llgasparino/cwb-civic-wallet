import { mkdir, writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outputDirectory = fileURLToPath(new URL("../passes/hemepar.pass/", import.meta.url));
const bitmapFont = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
};

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const name = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function createPng(width, height, paint) {
  const pixels = Buffer.alloc(width * height * 4);
  const setPixel = (x, y, color) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    pixels.set(color, (y * width + x) * 4);
  };
  const fillRect = (x, y, rectWidth, rectHeight, color) => {
    for (let row = y; row < y + rectHeight; row += 1) {
      for (let column = x; column < x + rectWidth; column += 1) setPixel(column, row, color);
    }
  };

  paint({ width, height, fillRect });
  const scanlines = Buffer.alloc(height * (width * 4 + 1));
  for (let row = 0; row < height; row += 1) {
    const offset = row * (width * 4 + 1);
    scanlines[offset] = 0;
    pixels.copy(scanlines, offset + 1, row * width * 4, (row + 1) * width * 4);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function paintCross({ width, height, fillRect }, color, scale) {
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);
  const arm = Math.max(scale * 3, Math.floor(Math.min(width, height) * 0.18));
  fillRect(centerX - Math.floor(arm / 2), centerY - arm, arm, arm * 2, color);
  fillRect(centerX - arm, centerY - Math.floor(arm / 2), arm * 2, arm, color);
}

function paintLogo({ width, height, fillRect }) {
  const scale = Math.max(1, Math.floor(height / 22));
  const markSize = height * 0.64;
  const markX = Math.floor(height * 0.18);
  const markY = Math.floor((height - markSize) / 2);
  const red = [255, 255, 255, 255];
  fillRect(markX, markY, markSize, markSize, [255, 255, 255, 40]);
  const centerX = Math.floor(markX + markSize / 2);
  const centerY = Math.floor(markY + markSize / 2);
  const arm = Math.max(2, Math.floor(markSize / 5));
  fillRect(centerX - Math.floor(arm / 2), centerY - arm, arm, arm * 2, red);
  fillRect(centerX - arm, centerY - Math.floor(arm / 2), arm * 2, arm, red);

  const text = "HEMEPAR";
  const charWidth = 5 * scale;
  const gap = scale;
  const textWidth = text.length * charWidth + (text.length - 1) * gap;
  const textHeight = 7 * scale;
  let x = Math.min(width - textWidth - scale, Math.floor(markX + markSize + height * 0.12));
  const y = Math.floor((height - textHeight) / 2);
  for (const character of text) {
    for (let row = 0; row < 7; row += 1) {
      for (let column = 0; column < 5; column += 1) {
        if (bitmapFont[character][row][column] === "1") {
          fillRect(x + column * scale, y + row * scale, scale, scale, red);
        }
      }
    }
    x += charWidth + gap;
  }
}

async function writeAsset(name, png) {
  const path = join(outputDirectory, name);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, png);
  console.log(`Created ${path}`);
}

for (const [name, size] of [
  ["icon.png", 29],
  ["icon@2x.png", 58],
]) {
  await writeAsset(
    name,
    createPng(size, size, ({ width, height, fillRect }) => {
      fillRect(0, 0, width, height, [15, 118, 110, 255]);
      paintCross({ width, height, fillRect }, [255, 255, 255, 255], Math.max(1, Math.floor(size / 12)));
    }),
  );
}

for (const [name, width, height] of [
  ["logo.png", 160, 50],
  ["logo@2x.png", 320, 100],
]) {
  await writeAsset(name, createPng(width, height, paintLogo));
}
