/**
 * The texts of the app: every t('...') and t.n(count, '...', '...') in src, the English text being the key of
 * src/lib/i18n/locales/<lang>.json. `node scripts/i18n-keys.mjs` lists texts without a Polish translation and
 * translations no code uses; `--prune` drops the unused ones.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** @param {string} source @returns {string[]} */
export function keysIn(source) {
  const keys = new Set();
  const str = String.raw`(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|\x60((?:[^\x60\\$]|\\.)*)\x60)`;
  const single = new RegExp(String.raw`(?<![\w$])t\(\s*` + str, 'g');
  const plural = new RegExp(String.raw`(?<![\w$])t\.n\(\s*[^,()]+(?:\([^()]*\))?[^,()]*,\s*` + str + String.raw`\s*,\s*` + str, 'g');
  const unescape = (/** @type {string} */ s) => s.replace(/\\(['"\x60\\])/g, '$1').replace(/\\n/g, '\n');
  // Examples in comments are not texts of the app.
  source = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
  let m;
  while ((m = single.exec(source))) keys.add(unescape(m[1] ?? m[2] ?? m[3]));
  while ((m = plural.exec(source))) keys.add(unescape(m[4] ?? m[5] ?? m[6]));
  return [...keys];
}

/** Texts that reach t() through a variable (labels of sports, metrics, ...): marked in code with `/* i18n *\/`. */
/** @param {string} source @returns {string[]} */
export function listedIn(source) {
  /** @type {string[]} */
  const keys = [];
  const re = /\/\*\s*i18n\s*\*\/\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")/g;
  let m;
  while ((m = re.exec(source))) keys.push((m[1] ?? m[2]).replace(/\\(['"\\])/g, '$1'));
  return keys;
}

/** @param {string} dir @returns {string[]} */
export function sourceFiles(dir) {
  /** @type {string[]} */
  const out = [];
  for (const name of readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) out.push(...sourceFiles(abs));
    else if (/\.(svelte|ts)$/.test(name) && !name.endsWith('.test.ts')) out.push(abs);
  }
  return out;
}

/** @param {string} src */
export function appKeys(src) {
  return new Set(sourceFiles(src).flatMap((f) => keysIn(readFileSync(f, 'utf8'))));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const src = path.join(root, 'src');
  const keys = appKeys(src);
  const listed = new Set(sourceFiles(src).flatMap((f) => listedIn(readFileSync(f, 'utf8'))));
  const file = path.join(src, 'lib/i18n/locales/pl.json');
  const pl = JSON.parse(readFileSync(file, 'utf8'));
  const missing = [...keys].filter((k) => !(k in pl));
  const unused = Object.keys(pl).filter((k) => !keys.has(k) && !listed.has(k));
  console.log(`missing (${missing.length}):\n${missing.map((k) => `  ${JSON.stringify(k)}`).join('\n')}`);
  console.log(`unused (${unused.length})`);
  if (process.argv.includes('--unused')) console.log(unused.map((k) => `  ${JSON.stringify(k)}`).join('\n'));
  if (process.argv.includes('--prune')) {
    for (const k of unused) delete pl[k];
    writeFileSync(file, JSON.stringify(pl, null, 2) + '\n');
    console.log('pruned');
  }
}
