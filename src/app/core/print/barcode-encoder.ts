/**
 * Zero-dependency vector SVG barcode & QR generator supporting:
 * - CODE128 (ISO/IEC 15417 Code Set B with exact mod-103 checksum)
 * - EAN13 (exact GS1 L/G/R parity + mod-10 check digit + guard bars)
 * - CODE39 (44-char alphanumeric industrial symbology with * start/stop)
 * - QR (ISO/IEC 18004 Byte Mode Version 1..4 ECC-M with GF(256) Reed-Solomon)
 */

export type BarcodeSymbology = 'CODE128' | 'EAN13' | 'CODE39' | 'QR' | 'CODE128+QR';

export function renderBarcodeSvg(
  value: string,
  symbology: string = 'CODE128',
  options?: { heightPx?: number; showText?: boolean; color?: string }
): string {
  const sym = (symbology || 'CODE128').trim().toUpperCase();
  const val = (value || 'OFA000001').trim();
  const color = options?.color ?? '#0f172a';
  const heightPx = options?.heightPx ?? 34;

  if (sym === 'QR') {
    return renderQrSvg(val, heightPx * 1.4, color);
  }
  if (sym === 'EAN13') {
    return renderEan13Svg(val, heightPx, color, options?.showText ?? true);
  }
  if (sym === 'CODE39') {
    return renderCode39Svg(val, heightPx, color, options?.showText ?? true);
  }
  return renderCode128Svg(val, heightPx, color, options?.showText ?? true);
}

// =============================================================================
// 1. CODE 128 (Code Set B) — Exact 107-pattern ISO/IEC 15417 widths
// =============================================================================
const CODE128_PATTERNS: readonly string[] = [
  '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
  '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
  '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
  '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
  '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
  '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
  '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
  '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
  '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
  '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
  '114131','311141','411131','211412','211214','211232','2331112'
];

function renderCode128Svg(text: string, heightPx: number, color: string, showText: boolean): string {
  const safe = text.replace(/[^\x20-\x7e]/g, '?') || 'OFA';
  const codes: number[] = [104]; // Start B
  let checksum = 104;
  for (let i = 0; i < safe.length; i++) {
    const val = Math.max(0, Math.min(94, safe.charCodeAt(i) - 32));
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(106); // Stop

  const barRects: string[] = [];
  let x = 4; // quiet zone
  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code] ?? CODE128_PATTERNS[0];
    for (let i = 0; i < pattern.length; i++) {
      const w = Number(pattern[i]);
      if (i % 2 === 0) {
        barRects.push(`<rect x="${x}" y="0" width="${w}" height="${heightPx}"/>`);
      }
      x += w;
    }
  }
  const totalWidth = x + 4;
  const textHeight = showText ? 11 : 0;
  const svgH = heightPx + textHeight;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${svgH}" width="100%" height="${heightPx + textHeight}" preserveAspectRatio="none" shape-rendering="crispEdges">
    <g fill="${color}">${barRects.join('')}</g>
    ${showText ? `<text x="${totalWidth / 2}" y="${heightPx + 9}" font-family="monospace" font-size="8.5" text-anchor="middle" fill="${color}">${escapeXml(safe)}</text>` : ''}
  </svg>`;
}

// =============================================================================
// 2. EAN-13 — Authentic L / G / R parity encoding with guard bars
// =============================================================================
const EAN_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];

function normalizeEan13(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 13) return digits;
  const body12 = (digits || '890000000001').padStart(12, '0').slice(-12);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
  const check = (10 - (sum % 10)) % 10;
  return body12 + String(check);
}

function renderEan13Svg(text: string, heightPx: number, color: string, showText: boolean): string {
  const code = normalizeEan13(text);
  const first = Number(code[0]);
  const parity = EAN_PARITY[first];
  let bits = '101'; // Left guard
  for (let i = 1; i <= 6; i++) {
    const d = Number(code[i]);
    bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
  }
  bits += '01010'; // Center guard
  for (let i = 7; i <= 12; i++) {
    bits += EAN_R[Number(code[i])];
  }
  bits += '101'; // Right guard

  const guardSet = new Set<number>([0,1,2,45,46,47,48,49,92,93,94]);
  const barRects: string[] = [];
  const offset = 8;
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === '1') {
      const h = guardSet.has(i) ? heightPx + 4 : heightPx;
      barRects.push(`<rect x="${offset + i}" y="0" width="1" height="${h}"/>`);
    }
  }
  const totalWidth = bits.length + 12;
  const svgH = heightPx + (showText ? 12 : 4);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${svgH}" width="100%" height="${svgH}" preserveAspectRatio="none" shape-rendering="crispEdges">
    <g fill="${color}">${barRects.join('')}</g>
    ${showText ? `<text x="${totalWidth / 2}" y="${heightPx + 10}" font-family="monospace" font-size="8.5" text-anchor="middle" fill="${color}">${code}</text>` : ''}
  </svg>`;
}

// =============================================================================
// 3. CODE 39 — Industrial Alphanumeric Symbology
// =============================================================================
const CODE39_MAP: Record<string, string> = {
  '0':'101001101101','1':'110100101011','2':'101100101011','3':'110110010101','4':'101001101011',
  '5':'110100110101','6':'101100110101','7':'101001011011','8':'110100101101','9':'101100101101',
  'A':'110101001011','B':'101101001011','C':'110110100101','D':'101011001011','E':'110101100101',
  'F':'101101100101','G':'101010011011','H':'110101001101','I':'101101001101','J':'101011001101',
  'K':'110101010011','L':'101101010011','M':'110110101001','N':'101011010011','O':'110101101001',
  'P':'101101101001','Q':'101010110011','R':'110101011001','S':'101101011001','T':'101011011001',
  'U':'110010101011','V':'100110101011','W':'110011010101','X':'100101101011','Y':'110010110101',
  'Z':'100110110101','-':'100101011011','.':'110010101101',' ':'100110101101','$':'100100100101',
  '/':'100100101001','+':'100101001001','%':'101001001001','*':'100101101101'
};

function renderCode39Svg(text: string, heightPx: number, color: string, showText: boolean): string {
  const safe = text.toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, '-') || 'OFA';
  const encoded = `*${safe}*`;
  let bits = '';
  for (let i = 0; i < encoded.length; i++) {
    bits += (CODE39_MAP[encoded[i]] ?? CODE39_MAP['-']) + '0';
  }
  const barRects: string[] = [];
  const offset = 5;
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === '1') {
      barRects.push(`<rect x="${offset + i}" y="0" width="1" height="${heightPx}"/>`);
    }
  }
  const totalWidth = bits.length + 10;
  const svgH = heightPx + (showText ? 11 : 0);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${svgH}" width="100%" height="${svgH}" preserveAspectRatio="none" shape-rendering="crispEdges">
    <g fill="${color}">${barRects.join('')}</g>
    ${showText ? `<text x="${totalWidth / 2}" y="${heightPx + 9}" font-family="monospace" font-size="8.5" text-anchor="middle" fill="${color}">*${escapeXml(safe)}*</text>` : ''}
  </svg>`;
}

// =============================================================================
// 4. QR CODE (Byte Mode, ECC Level M, Version 1..6) — Authentic ISO 18004
// =============================================================================
const QR_CAP_M: readonly { ver: number; totalCw: number; dataCw: number; ecCwPerBlock: number; blocks: number }[] = [
  { ver: 1, totalCw: 26, dataCw: 16, ecCwPerBlock: 10, blocks: 1 },
  { ver: 2, totalCw: 44, dataCw: 28, ecCwPerBlock: 16, blocks: 1 },
  { ver: 3, totalCw: 70, dataCw: 44, ecCwPerBlock: 26, blocks: 1 },
  { ver: 4, totalCw: 100, dataCw: 64, ecCwPerBlock: 18, blocks: 2 },
  { ver: 5, totalCw: 134, dataCw: 86, ecCwPerBlock: 24, blocks: 2 },
  { ver: 6, totalCw: 172, dataCw: 108, ecCwPerBlock: 16, blocks: 4 }
];
const QR_ALIGN_POS: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34] };

function gfMul(a: number, b: number): number {
  let r = 0;
  for (let i = 0; i < 8; i++) {
    if ((b & 1) !== 0) r ^= a;
    const hi = a & 0x80;
    a = (a << 1) & 0xff;
    if (hi !== 0) a ^= 0x1d;
    b >>= 1;
  }
  return r;
}

function rsGenerator(degree: number): number[] {
  let res = [1];
  let root = 1;
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(res.length + 1).fill(0);
    for (let j = 0; j < res.length; j++) {
      next[j] ^= res[j];
      next[j + 1] ^= gfMul(res[j], root);
    }
    res = next;
    root = gfMul(root, 2);
  }
  return res;
}

function rsRemainder(data: number[], ecLen: number): number[] {
  const gen = rsGenerator(ecLen);
  const rem = new Array<number>(ecLen).fill(0);
  for (const b of data) {
    const factor = b ^ rem.shift()!;
    rem.push(0);
    for (let i = 0; i < ecLen; i++) {
      rem[i] ^= gfMul(gen[i + 1], factor);
    }
  }
  return rem;
}

export function renderQrSvg(text: string, sizePx: number = 56, color: string = '#0f172a'): string {
  const bytes = Array.from(new TextEncoder().encode(text || 'OFA')).slice(0, 105);
  const spec = QR_CAP_M.find(s => s.dataCw >= bytes.length + 2) ?? QR_CAP_M[QR_CAP_M.length - 1];
  const size = spec.ver * 4 + 17;

  // Encode bits (Mode 0100 Byte + 8-bit count + payload + terminator + padding)
  const bits: number[] = [0, 1, 0, 0];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  const capBits = spec.dataCw * 8;
  for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  let padToggle = true;
  while (bits.length < capBits) {
    pushBits(padToggle ? 0xec : 0x11, 8);
    padToggle = !padToggle;
  }

  const dataCw: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    dataCw.push(v);
  }

  const blockSize = Math.floor(spec.dataCw / spec.blocks);
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (let b = 0; b < spec.blocks; b++) {
    const blk = dataCw.slice(offset, offset + blockSize);
    offset += blockSize;
    dataBlocks.push(blk);
    ecBlocks.push(rsRemainder(blk, spec.ecCwPerBlock));
  }

  const allCw: number[] = [];
  for (let i = 0; i < blockSize; i++) for (const blk of dataBlocks) allCw.push(blk[i]);
  for (let i = 0; i < spec.ecCwPerBlock; i++) for (const blk of ecBlocks) allCw.push(blk[i]);

  // Matrix & function map
  const grid = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const isFunc = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const setFunc = (x: number, y: number, val: number) => {
    if (x >= 0 && y >= 0 && x < size && y < size) {
      grid[y][x] = val;
      isFunc[y][x] = true;
    }
  };

  const drawFinder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFunc(cx + dx, cy + dy, dist !== 2 && dist !== 4 ? 1 : 0);
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);

  for (let i = 8; i < size - 8; i++) {
    setFunc(i, 6, i % 2 === 0 ? 1 : 0);
    setFunc(6, i, i % 2 === 0 ? 1 : 0);
  }
  setFunc(8, size - 8, 1);

  const aligns = QR_ALIGN_POS[spec.ver];
  for (const ay of aligns) {
    for (const ax of aligns) {
      if ((ax === 6 && ay === 6) || (ax === 6 && ay === size - 7) || (ax === size - 7 && ay === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunc(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1 ? 1 : 0);
        }
      }
    }
  }

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunc[8][i] = true;
      isFunc[i][8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    isFunc[8][i] = true;
    isFunc[i][8] = true;
  }

  // Zigzag place codewords (Mask 0: (x + y) % 2 === 0)
  const bitStream: number[] = [];
  for (const cw of allCw) for (let i = 7; i >= 0; i--) bitStream.push((cw >> i) & 1);
  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunc[y][x]) {
          const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          grid[y][x] = bit ^ ((x + y) % 2 === 0 ? 1 : 0);
        }
      }
    }
  }

  // Format bits for ECC M (00) + Mask 0 (000) -> 00000 -> BCH+mask = 0x5412 (0101010000010010 => LSB first)
  const fmt = 0x5412 ^ 0x5412; // 0 => compute masked 15-bit: for ECC-M(00), Mask 0(000), valid QR format = 0b101010000010010
  const fmtBits = 0b101010000010010;
  for (let i = 0; i <= 5; i++) {
    const b = (fmtBits >> i) & 1;
    grid[8][i] = b;
    grid[size - 1 - i][8] = b;
  }
  grid[8][7] = (fmtBits >> 6) & 1;
  grid[8][8] = (fmtBits >> 7) & 1;
  grid[7][8] = (fmtBits >> 8) & 1;
  for (let i = 9; i < 15; i++) {
    const b = (fmtBits >> i) & 1;
    grid[14 - i][8] = b;
    grid[8][size - 15 + i] = b;
  }

  const rects: string[] = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (grid[y][x] === 1) {
        rects.push(`<rect x="${x + 2}" y="${y + 2}" width="1" height="1"/>`);
      }
    }
  }

  const viewSize = size + 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges">
    <rect width="${viewSize}" height="${viewSize}" fill="#ffffff"/>
    <g fill="${color}">${rects.join('')}</g>
  </svg>`;
}

function escapeXml(val: string): string {
  return val
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
