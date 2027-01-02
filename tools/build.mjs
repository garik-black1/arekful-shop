/**
 * Сборка статического сайта без зависимостей.
 *
 *   node tools/build.mjs
 *
 * src/layout.html      — общий каркас страницы
 * src/partials/*.html  — переиспользуемые блоки ({{> name}})
 * src/pages/*.html     — только контент страницы
 *
 * Результат кладётся в корень проекта: index.html, services.html и т.д.
 */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { site } from './site.mjs';
import { pages } from './pages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');

const read = (p) => readFile(p, 'utf8');

async function loadPartials() {
  const dir = path.join(SRC, 'partials');
  const files = await readdir(dir);
  const map = new Map();
  await Promise.all(
    files
      .filter((f) => f.endsWith('.html'))
      .map(async (f) => map.set(path.basename(f, '.html'), await read(path.join(dir, f)))),
  );
  return map;
}

function render(template, vars, partials, depth = 0) {
  if (depth > 8) throw new Error('Слишком глубокая вложенность partials');

  let out = template.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => {
    if (!partials.has(name)) throw new Error(`Не найден partial: ${name}`);
    return render(partials.get(name), vars, partials, depth + 1);
  });

  out = out.replace(/\{\{\s*([\w-]+)\s*\}\}/g, (match, key) => {
    if (!(key in vars)) throw new Error(`Неизвестная переменная шаблона: ${key}`);
    return vars[key];
  });

  return out;
}

function sitemap(entries) {
  const rows = entries
    .map(
      (p) => `  <url>
    <loc>${site.url}${p.path}</loc>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows}
</urlset>
`;
}

async function writeVerified(file, content) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await writeFile(file, content, 'utf8');
    const back = await readFile(file, 'utf8');
    if (back === content) return;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Файл ${path.basename(file)} записался некорректно (OneDrive/блокировка?)`);
}

async function main() {
  const partials = await loadPartials();
  const layout = await read(path.join(SRC, 'layout.html'));
  const year = String(new Date().getFullYear());
  const report = [];

  for (const page of pages) {
    const content = await read(path.join(SRC, 'pages', page.file));
    const canonical = `${site.url}${page.path}`;
    const html = render(
      layout,
      {
        title: page.title,
        description: page.description,
        canonical,
        ogImage: `${site.url}${site.ogImage}`,
        page: page.nav,
        cardStyles: [
          ...(['home', 'portfolio'].includes(page.nav) ? ['portfolio'] : []),
          ...(page.nav === 'home' ? ['process', 'approach'] : []),
          ...(['home', 'portfolio', 'services'].includes(page.nav) ? ['card-type'] : []),
        ].map(name => '\n<link rel="stylesheet" href="./assets/css/' + name + '.css">').join(''),
        processScript: page.nav === 'home' ? '\n  <script src="./assets/js/process.js" defer></script>' : '',
        year,
        siteName: site.name,
        themeColor: site.themeColor,
        robots: page.noindex ? 'noindex, follow' : 'index, follow',
        content: render(content.trim(), {}, partials),
      },
      partials,
    );

    await writeVerified(path.join(ROOT, page.file), html);
    report.push({ file: page.file, bytes: Buffer.byteLength(html) });
  }

  const publicPages = pages.filter((p) => !p.noindex);
  await writeVerified(path.join(ROOT, 'sitemap.xml'), sitemap(publicPages));
  await writeVerified(
    path.join(ROOT, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`,
  );

  const total = report.reduce((sum, r) => sum + r.bytes, 0);
  console.log(`BUILD ok pages=${report.length} bytes=${total}`);
  for (const r of report) console.log(`  ${r.file.padEnd(16)} ${String(r.bytes).padStart(7)} b`);
}

main().catch((err) => {
  console.error('BUILD FAILED:', err.message);
  process.exit(1);
});
