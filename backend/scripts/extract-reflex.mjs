// One-off: node scripts/extract-reflex.mjs "<path to Reflex-VLA task board.html>" [out.json]
// Slices the literal constants out of the page's inline script and evaluates them in a vm sandbox.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const src = process.argv[2];
const out = process.argv[3] || path.join(import.meta.dirname, '../src/research/seed/reflex-vla.json');
if (!src) { console.error('usage: extract-reflex.mjs <html> [out.json]'); process.exit(1); }
const html = fs.readFileSync(src, 'utf8');

const grab = (re, what) => { const m = html.match(re); if (!m) throw new Error('missing ' + what); return m[0]; };
const helpers = [
  grab(/^const dog=.*$/m, 'dog'),
  grab(/^const T=.*$/m, 'T'),
].join('\n');
const arr = (name) => grab(new RegExp('^const ' + name + '=\\[[\\s\\S]*?\\n?\\];?\\s*$', 'm'), name);
const WS = grab(/^const WS=\{.*\};?$/m, 'WS');
const code = [helpers, WS, arr('ART'), arr('PH'), arr('TK'), arr('XS'), arr('SU'), arr('GT')].join('\n')
  + '\n;({WS,ART,PH,TK,XS,SU,GT})';
const d = vm.runInNewContext(code, {}, { timeout: 5000 });
const data = JSON.parse(JSON.stringify({ WS: d.WS, ART: d.ART, PH: d.PH, TK: d.TK, decisions: d.XS, SU: d.SU, GT: d.GT }));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data, null, 1));
console.log(`tasks=${data.TK.length} phases=${data.PH.length} art=${data.ART.length} gates=${data.GT.length} decisions=${data.decisions.length} suites=${data.SU.length}`);
