// Background mask of the cut-out photo: flood fill from the edges over almost-white pixels.
import fs from 'node:fs';
const [archivo, salida, umbral = 248] = process.argv.slice(2), W = 722, H = 780, b = fs.readFileSync(archivo);
const fondo = new Uint8Array(W * H), cola = [];
const blanco = i => Math.min(b[i * 4], b[i * 4 + 1], b[i * 4 + 2]) >= +umbral;
for (let x = 0; x < W; x++) for (const y of [0, H - 1]) cola.push(y * W + x);
for (let y = 0; y < H; y++) for (const x of [0, W - 1]) cola.push(y * W + x);
while (cola.length) { const i = cola.pop(); if (fondo[i] || !blanco(i)) continue; fondo[i] = 1; const x = i % W, y = (i / W) | 0;
  if (x > 0) cola.push(i - 1); if (x < W - 1) cola.push(i + 1); if (y > 0) cola.push(i - W); if (y < H - 1) cola.push(i + W); }
fs.writeFileSync(salida, fondo);
// Preview: background in magenta.
const out = Buffer.alloc(W * H * 3); for (let i = 0; i < W * H; i++) { if (fondo[i]) { out[i * 3] = 255; out[i * 3 + 1] = 0; out[i * 3 + 2] = 255; } else { out[i * 3] = b[i * 4]; out[i * 3 + 1] = b[i * 4 + 1]; out[i * 3 + 2] = b[i * 4 + 2]; } }
fs.writeFileSync('mascara.rgb', out); console.log('fondo', fondo.reduce((a, v) => a + v, 0));
