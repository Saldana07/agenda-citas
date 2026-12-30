// Genera íconos PNG de ejemplo (calendario simple) sin dependencias externas.
// Uso: node scripts/generar-iconos.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function png(size, padding) {
  const fondo = [15, 23, 42, 255]; // #0f172a
  const blanco = [255, 255, 255, 255];
  const acento = [45, 212, 191, 255]; // teal
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const p = Math.round(size * padding);
  const ini = p,
    fin = size - p,
    ancho = fin - ini;
  const barra = ini + Math.round(ancho * 0.25);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let color = fondo;
      if (x >= ini && x < fin && y >= ini && y < fin) {
        color = y < barra ? acento : blanco;
        // Cuadrícula de días
        const celda = ancho / 4;
        const cx = Math.floor((x - ini) / celda),
          cy = Math.floor((y - barra) / celda);
        if (
          y >= barra &&
          (x - ini) % celda > celda * 0.25 &&
          (y - barra) % celda > celda * 0.25 &&
          (cx + cy) % 2 === 0
        ) {
          color = [203, 213, 225, 255];
        }
      }
      raw.set(color, y * (size * 4 + 1) + 1 + x * 4);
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
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", png(192, 0.18));
writeFileSync("public/icons/icon-512.png", png(512, 0.18));
writeFileSync("public/icons/icon-maskable-512.png", png(512, 0.28));
writeFileSync("app/apple-icon.png", png(180, 0.18));
console.warn("Íconos generados.");
