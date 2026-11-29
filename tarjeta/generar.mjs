// Builds the profile card (dark_mode.svg and light_mode.svg): ASCII portrait on the left and a
// neofetch-style info panel on the right, with live GitHub stats. No dependencies (Node 20+).
// Usage: GITHUB_TOKEN=... node tarjeta/generar.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.join(AQUI, '..');
const USUARIO = 'dajarony', ANCHO = 58;
const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
if (!token) throw new Error('Set GITHUB_TOKEN');

// GitHub's GraphQL endpoint sometimes answers 502/504 with an HTML page: retry those with backoff.
async function gql(query, variables = {}, intentos = 4) {
  for (let i = 1; ; i++) {
    const r = await fetch('https://api.github.com/graphql', { method: 'POST',
      headers: { Authorization: 'bearer ' + token, 'Content-Type': 'application/json', 'User-Agent': 'profile-card' },
      body: JSON.stringify({ query, variables }) });
    if (r.status >= 500 && i < intentos) { await new Promise(ok => setTimeout(ok, 2000 * i)); continue; }
    if (!r.ok) throw new Error(`GitHub GraphQL ${r.status}`);
    const j = await r.json(); if (j.errors) throw new Error(JSON.stringify(j.errors)); return j.data;
  }
}

const base = await gql(`query($l:String!){user(login:$l){createdAt followers{totalCount}
  repositories(ownerAffiliations:OWNER,privacy:PUBLIC,first:100){totalCount nodes{stargazerCount}}
  repositoriesContributedTo(first:1,contributionTypes:[COMMIT,PULL_REQUEST,REPOSITORY]){totalCount}
  pullRequests(states:MERGED){totalCount}
  contributionsCollection{contributionYears contributionCalendar{totalContributions}}}}`, { l: USUARIO });
const u = base.user;
let commits = 0;
for (const y of u.contributionsCollection.contributionYears) {
  const d = await gql(`query($l:String!,$a:DateTime!,$b:DateTime!){user(login:$l){contributionsCollection(from:$a,to:$b){totalCommitContributions restrictedContributionsCount}}}`,
    { l: USUARIO, a: `${y}-01-01T00:00:00Z`, b: `${y}-12-31T23:59:59Z` });
  const c = d.user.contributionsCollection; commits += c.totalCommitContributions + c.restrictedContributionsCount;
}
const stars = u.repositories.nodes.reduce((n, r) => n + r.stargazerCount, 0);

// Time on GitHub, as «uptime».
function uptime(desde, hoy = new Date()) {
  let a = hoy.getUTCFullYear() - desde.getUTCFullYear(), m = hoy.getUTCMonth() - desde.getUTCMonth(), d = hoy.getUTCDate() - desde.getUTCDate();
  if (d < 0) { m--; d += new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), 0)).getUTCDate(); }
  if (m < 0) { a--; m += 12; }
  const s = (n, p) => `${n} ${p}${n === 1 ? '' : 's'}`;
  return `${s(a, 'year')}, ${s(m, 'month')}, ${s(d, 'day')}`;
}
const fmt = n => n.toLocaleString('en-US');

// Panel lines: [key, value] pairs, section titles, or blanks.
const L = [
  ['titulo', `${USUARIO}@github`],
  ['OS', 'Windows 11, Android, Linux'],
  ['Uptime', uptime(new Date(u.createdAt))],
  ['Host', 'Backend Developer · open to work'],
  ['Kernel', 'Python · FastAPI · PostgreSQL'],
  ['IDE', 'VS Code, Claude Code, Codex'],
  [],
  ['Languages.Programming', 'Python, TypeScript, JavaScript, Dart'],
  ['Languages.Data', 'SQL, Redis, JSON, YAML'],
  ['Languages.Real', 'Spanish, English'],
  [],
  ['Focus.Backend', 'APIs, contracts, testing'],
  ['Focus.Automation', 'Android + MCP, PLC, CI/CD'],
  [],
  ['seccion', 'Projects'],
  ['Comandero', 'Restaurant POS · React + FastAPI'],
  ['Android.MCP.Harness', 'Agents that drive Android'],
  ['NeuroRecall', 'neurorecallstudy.com'],
  [],
  ['seccion', 'Contact'],
  ['GitHub', `github.com/${USUARIO}`],
  ['Web', 'neurorecallstudy.com'],
  [],
  ['seccion', 'GitHub Stats'],
  ['stats', 'Repos', `${u.repositories.totalCount} {Contributed: ${u.repositoriesContributedTo.totalCount}}`, 'Stars', fmt(stars)],
  ['stats', 'Commits', fmt(commits), 'Followers', fmt(u.followers.totalCount)],
  ['stats', 'Merged PRs', fmt(u.pullRequests.totalCount), 'Last year', fmt(u.contributionsCollection.contributionCalendar.totalContributions)],
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const puntos = n => ' ' + '.'.repeat(Math.max(1, n)) + ' ';
function linea(l) {
  const [k, v] = l;
  if (!k) return '';
  if (k === 'titulo') return `<tspan class="key">${esc(v)}</tspan> ${'—'.repeat(ANCHO - v.length - 1)}`;
  if (k === 'seccion') return `- ${esc(v)} ${'—'.repeat(ANCHO - v.length - 3)}`;
  if (k === 'stats') { // two key/value pairs on one line: «. Key: .... value | Key: .... value»
    const [, ka, b, kc, d] = l, a = ka + ': ', c = kc + ': ';
    const izq = 28, pa = izq - a.length - b.length - 4;
    return `. <tspan class="key">${a}</tspan><tspan class="cc">${'.'.repeat(Math.max(1, pa))}</tspan> <tspan class="value">${esc(b)}</tspan> | <tspan class="key">${c}</tspan><tspan class="cc">${'.'.repeat(Math.max(1, ANCHO - izq - 3 - c.length - d.length - 1))}</tspan> <tspan class="value">${d}</tspan>`; }
  const n = ANCHO - 2 - k.length - 1 - v.length - 2;
  return `. <tspan class="key">${esc(k)}</tspan>:<tspan class="cc">${puntos(n)}</tspan><tspan class="value">${esc(v)}</tspan>`;
}

// The portrait (retrato.json): one [character, colour] per cell, taken from the profile photo.
// Dark card: bright = dense; light card: dark = dense, like a drawing on paper.
const R = JSON.parse(fs.readFileSync(path.join(AQUI, 'retrato.json'), 'utf8'));
const ASCII = { dark: R.oscuro, light: R.claro }, ascii = R.oscuro;
const filaArte = f => f.map(c => c ? `<tspan fill="${c[1]}">${esc(c[0])}</tspan>` : ' ').join('').replace(/(?: )+$/, '');
const T = 14, PASO = 17, TA = 6, PASO_A = 7.2, X_INFO = 395, alto = Math.max(ascii.length * PASO_A, L.length * PASO) + 30, ancho = X_INFO + ANCHO * 8.45 + 20;
const COLORES = {
  dark: { fondo: '#161b22', texto: '#c9d1d9', key: '#ffa657', value: '#a5d6ff', cc: '#616e7f', borde: '#30363d' },
  light: { fondo: '#f6f8fa', texto: '#24292f', key: '#953800', value: '#0a3069', cc: '#c2cfde', borde: '#d0d7de' },
};
// What a screen reader announces: the panel as plain sentences, not 6,000 portrait characters.
const resumen = L.filter(l => l.length && l[0] !== 'titulo').map(l =>
  l[0] === 'seccion' ? `${l[1]}:` : l[0] === 'stats' ? `${l[1]}: ${l[2]}. ${l[3]}: ${l[4]}.` : `${l[0].replace(/\./g, ' ')}: ${l[1]}.`).join(' ');
for (const [modo, c] of Object.entries(COLORES)) {
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" font-family="ConsolasFallback,Consolas,'Courier New',monospace" width="${Math.round(ancho)}px" height="${alto}px" font-size="${T}px" role="img" aria-labelledby="titulo resumen">
<title id="titulo">${USUARIO} on GitHub: ASCII portrait and profile summary</title>
<desc id="resumen">${esc(resumen)}</desc>
<style>
.key{fill:${c.key}}.value{fill:${c.value}}.cc{fill:${c.cc}}
text,tspan{white-space:pre}
</style>
<rect width="${Math.round(ancho)}px" height="${alto}px" fill="${c.fondo}" rx="15" stroke="${c.borde}"/>
<text x="15" y="25" fill="${c.texto}" class="ascii" aria-hidden="true" font-size="${TA}px" font-weight="bold" xml:space="preserve">
${ASCII[modo].map((f, i) => `<tspan x="15" y="${(26 + i * PASO_A).toFixed(1)}">${filaArte(f)}</tspan>`).join('\n')}
</text>
<text x="${X_INFO}" y="25" fill="${c.texto}" xml:space="preserve">
${L.map((l, i) => `<tspan x="${X_INFO}" y="${25 + i * PASO}">${linea(l)}</tspan>`).join('\n')}
</text>
</svg>
`;
  fs.writeFileSync(path.join(RAIZ, modo + '_mode.svg'), svg);
}
console.log({ repos: u.repositories.totalCount, contributed: u.repositoriesContributedTo.totalCount, stars, commits, followers: u.followers.totalCount });
