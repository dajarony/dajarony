// Builds tarjeta/retrato.json from the cut-out profile photo (run once, locally; the photo is not stored here).
// Inputs: the photo as raw RGBA (ffmpeg -vf format=rgba -f rawvideo) and its background mask (mascara.mjs).
// Each cell keeps a character (by brightness) and the colour of the photo; the background stays blank.
// Usage: node retrato.mjs <foto.rgba> <fondo.bin> [columnas]
import fs from 'node:fs';
const [archivo, mascara, cols = 96] = process.argv.slice(2), NA = 722, NL = 780, CW = 3.6, LH = 7.2;
const rgb = fs.readFileSync(archivo), fondo = Uint8Array.from(fs.readFileSync(mascara));
// Grow the background 3 px so the white halo of the cut-out does not draw a bright outline.
for (let paso = 0; paso < 3; paso++) { const antes = fondo.slice();
  for (let y = 1; y < NL - 1; y++) for (let x = 1; x < NA - 1; x++) { const i = y * NA + x;
    if (!antes[i] && (antes[i - 1] || antes[i + 1] || antes[i - NA] || antes[i + NA])) fondo[i] = 1; } }
const X0 = 140, X1 = 700, Y0 = 0, Y1 = 760, W = +cols, H = Math.round(W * CW / LH * (Y1 - Y0) / (X1 - X0));
const celdas = [];
for (let r = 0; r < H; r++) { const fila = []; for (let c = 0; c < W; c++) {
  const xa = X0 + c * (X1 - X0) / W, xb = X0 + (c + 1) * (X1 - X0) / W, ya = Y0 + r * (Y1 - Y0) / H, yb = Y0 + (r + 1) * (Y1 - Y0) / H;
  let R = 0, G = 0, B = 0, n = 0, k = 0;
  for (let y = Math.floor(ya); y < Math.ceil(yb); y++) for (let x = Math.floor(xa); x < Math.ceil(xb); x++) {
    if (x < 0 || y < 0 || x >= NA || y >= NL) continue; const i = y * NA + x;
    if (fondo[i]) { n++; continue; } R += rgb[i * 4]; G += rgb[i * 4 + 1]; B += rgb[i * 4 + 2]; n++; k++; }
  const m = k / Math.max(1, n); if (k) { R /= k; G /= k; B /= k; }
  fila.push({ R, G, B, m, l: (.299 * R + .587 * G + .114 * B) / 255 }); } celdas.push(fila); }
// Local contrast (brows, eyes, nose, mouth) and equalisation inside the silhouette.
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { let s = 0, n = 0;
  for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) { const rr = r + dr, cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= H || cc >= W || celdas[rr][cc].m < .5) continue; s += celdas[rr][cc].l; n++; }
  celdas[r][c].e = celdas[r][c].l + .9 * (celdas[r][c].l - s / Math.max(1, n)); }
const orden = celdas.flat().filter(c => c.m >= .5).map(c => c.e).sort((a, b) => a - b);
const rango = x => { let lo = 0, hi = orden.length; while (lo < hi) { const m = (lo + hi) >> 1; if (orden[m] < x) lo = m + 1; else hi = m; } return lo / orden.length; };
const RAMPA = ".'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const q = v => Math.min(255, Math.round(v / 6) * 6), hex = col => '#' + col.map(v => q(v).toString(16).padStart(2, '0')).join('');
function variante(oscuro) { return celdas.map(f => f.map(c => {
  if (c.m < .5) return null;
  const q0 = rango(c.e), d = oscuro ? q0 : 1 - q0, ch = RAMPA[Math.min(RAMPA.length - 1, Math.round(Math.pow(d, 1.05) * (RAMPA.length - 1)))];
  const meta = oscuro ? .14 + .86 * Math.pow(q0, .9) : .04 + .6 * q0, k = meta / Math.max(.04, c.l);
  return [ch, hex([c.R, c.G, c.B].map(v => Math.round(v * k)))]; })); }
fs.writeFileSync('retrato.json', JSON.stringify({ W, H, oscuro: variante(true), claro: variante(false) }));
console.log(W + 'x' + H);
