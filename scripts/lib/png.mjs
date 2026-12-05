// Leitor mínimo de PNG (só o que as paletas do Kenney usam: 8 bits, indexado ou RGB/RGBA, sem
// entrelaçamento), para os scripts lerem a cor de um ponto da textura sem dependências.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

/** Bytes por pixel de cada tipo de cor (8 bits por canal). */
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Lê o PNG e devolve `{ width, height, pixel(x, y) }`, com a cor em [r, g, b] de 0 a 255 (sRGB). */
export function readPng(file) {
  const buf = readFileSync(file);
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let palette = null;
  const idat = [];
  while (pos < buf.length) {
    const length = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[12] !== 0) throw new Error(`${file}: só PNG de 8 bits sem entrelaçamento`);
      colorType = data[9];
    } else if (type === "PLTE") palette = data;
    else if (type === "IDAT") idat.push(data);
    pos += 12 + length;
  }
  const bpp = CHANNELS[colorType];
  if (!bpp) throw new Error(`${file}: tipo de cor ${colorType} não suportado`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const pixels = Buffer.alloc(stride * height);
  // Desfaz o filtro de cada linha (o primeiro byte diz qual).
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= bpp ? pixels[y * stride + x - bpp] : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y > 0 ? pixels[(y - 1) * stride + x - bpp] : 0;
      const out = filter === 0 ? v : filter === 1 ? v + a : filter === 2 ? v + b : filter === 3 ? v + ((a + b) >> 1) : v + paeth(a, b, c);
      pixels[y * stride + x] = out & 0xff;
    }
  }
  const pixel = (x, y) => {
    const i = (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * bpp;
    if (colorType === 3) return [palette[pixels[i] * 3], palette[pixels[i] * 3 + 1], palette[pixels[i] * 3 + 2]];
    if (colorType === 0 || colorType === 4) return [pixels[i], pixels[i], pixels[i]];
    return [pixels[i], pixels[i + 1], pixels[i + 2]];
  };
  return { width, height, pixel };
}
