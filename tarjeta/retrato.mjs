// Builds tarjeta/retrato.json from the profile photo (run once, locally). The photo is decoded with ffmpeg to a raw
// RGB file (ANCHO×ALTO); each cell keeps a character (by brightness) and the photo colour. The photo is not stored.
// Usage: node retrato-hd.mjs <foto.rgb> <ancho> <alto> [columnas] [ancho_letra] [alto_linea]
import fs from 'node:fs';
const [archivo, AN, AL, cols = 96, cw = 3.6, lh = 7.2] = process.argv.slice(2);
const NA = +AN, NL = +AL, rgb = fs.readFileSync(archivo);
const X0 = 215, X1 = 695, Y0 = 0, Y1 = 720, W = +cols, H = Math.round(W * (+cw) / (+lh) * (Y1 - Y0) / (X1 - X0));
// Silhouette: head, neck and shoulders (the wall and the door frame stay blank).
const dentro = (x, y) => {
  if (((x - 455) / 212) ** 2 + ((y - 290) / 318) ** 2 < 1) return true;
  if (y > 520 && y < 650 && Math.abs(x - 452) < 160) return true;
  return y >= 600 && Math.abs(x - 452) < 175 + (y - 600) * 1.9;
};
const celdas = [];
for (let r = 0; r < H; r++) { const fila = []; for (let c = 0; c < W; c++) {
  const xa = X0 + c * (X1 - X0) / W, xb = X0 + (c + 1) * (X1 - X0) / W, ya = Y0 + r * (Y1 - Y0) / H, yb = Y0 + (r + 1) * (Y1 - Y0) / H;
  let R = 0, G = 0, B = 0, n = 0, k = 0;
  for (let y = Math.floor(ya); y < Math.ceil(yb); y++) for (let x = Math.floor(xa); x < Math.ceil(xb); x++) {
    if (x < 0 || y < 0 || x >= NA || y >= NL) continue; const i = (y * NA + x) * 3; R += rgb[i]; G += rgb[i + 1]; B += rgb[i + 2]; n++; if (dentro(x, y)) k++; }
  R /= n; G /= n; B /= n; fila.push({ R, G, B, m: k / n, l: (.299 * R + .587 * G + .114 * B) / 255 }); } celdas.push(fila); }
// Local contrast (brows, eyes, nose, mouth) and equalisation inside the silhouette.
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { let s = 0, n = 0;
  for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= H || cc >= W) continue; s += celdas[rr][cc].l; n++; }
  celdas[r][c].e = celdas[r][c].l + .9 * (celdas[r][c].l - s / n); }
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
