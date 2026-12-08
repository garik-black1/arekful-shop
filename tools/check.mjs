/**
 * Проверка собранного сайта без зависимостей:
 *   node tools/check.mjs
 *
 * - битые внутренние ссылки и src
 * - отсутствующие якоря
 * - незаменённые шаблонные переменные
 * - несколько <h1>, пустые alt
 * - дубли id на странице
 */
import { readFile, readdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = (await readdir(ROOT)).filter((f) => f.endsWith('.html'));
const errors = [];
const warnings = [];

const exists = async (p) => {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
};

const ids = new Map();

for (const file of files) {
  const html = await readFile(path.join(ROOT, file), 'utf8');
  ids.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));

  if (html.includes('{{')) errors.push(`${file}: остались шаблонные {{...}}`);

  if (!/<html lang="ru">/.test(html)) errors.push(`${file}: нет lang="ru"`);
  if (!/name="viewport"/.test(html)) errors.push(`${file}: нет meta viewport`);
  if (!/rel="canonical"/.test(html)) errors.push(`${file}: нет canonical`);

  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  if (!title) errors.push(`${file}: пустой title`);
  else if (title.length > 65) warnings.push(`${file}: title ${title.length} символов`);
  if (!desc) errors.push(`${file}: пустой description`);
  else if (desc.length > 170) warnings.push(`${file}: description ${desc.length} символов`);

  const h1 = [...html.matchAll(/<h1[\s>]/g)].length;
  if (h1 !== 1) errors.push(`${file}: <h1> найдено ${h1}, ожидался 1`);

  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt="[^"]*"/.test(m[0])) warnings.push(`${file}: <img> без alt`);
    else if (!/\balt="[^"]+"/.test(m[0]) && !/aria-hidden="true"/.test(m[0])) {
      warnings.push(`${file}: <img> с пустым alt без aria-hidden`);
    }
    const src = m[0].match(/\bsrc="([^"]+)"/);
    if (src && !src[1].startsWith('http') && !src[1].startsWith('data:')) {
      const target = path.resolve(ROOT, src[1].replace(/^\.\//, ''));
      if (!(await exists(target))) errors.push(`${file}: нет файла ${src[1]}`);
    }
  }

  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const url = m[1];
    if (/^(https?:|mailto:|tel:|data:|#)/.test(url) || url.includes('{{')) continue;
    const [rawPath, hash] = url.split('#');
    if (!rawPath) continue;
    const target = path.resolve(ROOT, rawPath.replace(/^\.\//, '').split('?')[0]);
    if (!(await exists(target))) {
      errors.push(`${file}: битая ссылка ${url}`);
      continue;
    }
    if (hash && rawPath.endsWith('.html')) {
      const targetIds = ids.get(path.basename(target));
      if (targetIds && !targetIds.has(hash)) {
        // ids другой страницы могли ещё не прочитаться — проверим позже
        warnings.push(`${file}: якорь #${hash} в ${path.basename(target)}`);
      }
    }
  }

  // дубли id
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Set();
  for (const id of all) {
    if (seen.has(id)) errors.push(`${file}: дубль id="${id}"`);
    seen.add(id);
  }
}

// Второй проход: якоря между страницами
for (const file of files) {
  const html = await readFile(path.join(ROOT, file), 'utf8');
  for (const m of html.matchAll(/href="([^"#]+\.html)#([^"]+)"/g)) {
    const target = path.basename(m[1]);
    const set = ids.get(target);
    if (set && !set.has(m[2])) errors.push(`${file}: нет якоря #${m[2]} в ${target}`);
  }
}

const sitemap = await readFile(path.join(ROOT, 'sitemap.xml'), 'utf8');
for (const file of files.filter((f) => f !== '404.html')) {
  const needle = file === 'index.html' ? '</loc>' : `/${file}`;
  if (!sitemap.includes(needle)) warnings.push(`sitemap: нет ${file}`);
}

console.log(`CHECK files=${files.length} errors=${errors.length} warnings=${warnings.length}`);
for (const e of errors) console.log('  ERROR', e);
for (const w of [...new Set(warnings)]) console.log('  WARN ', w);
process.exit(errors.length ? 1 : 0);
