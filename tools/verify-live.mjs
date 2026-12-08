/**
 * Проверка живой версии сайта в настоящем браузере (headless Chrome + DevTools).
 *
 *   node tools/verify-live.mjs                    # https://garik-black1.github.io/arekful-shop/
 *   node tools/verify-live.mjs -u https://адрес   # другая площадка
 *
 * Проверяет: код ответа, ошибки в консоли, битые картинки, горизонтальный
 * скролл на мобильном вьюпорте 390×844, инициализацию 3D (WebGL), работу формы.
 * Скриншоты кладёт в shots/ (в git не попадают).
 */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

const BASE = arg('-u', 'https://garik-black1.github.io/arekful-shop/');
const OUT = arg('-o', 'shots');
const PORT = Number(arg('--port', '9333'));
const PAGES = ['', 'services.html', 'portfolio.html', 'prices.html', 'about.html', 'faq.html', 'contacts.html', 'privacy.html', '404.html'];

const CHROME_CANDIDATES = [
  process.env.CHROME,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!CHROME) {
  console.error('Не найден Chrome/Edge. Укажите путь в переменной CHROME.');
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 15000, step = 300) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (err) {
      if (err && err.fatal) throw err;
    }
    await sleep(step);
  }
  throw new Error('timeout');
}

function makeClient(ws) {
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) rej(new Error(JSON.stringify(m.error)));
      else res(m.result);
    } else if (m.method) {
      for (const fn of listeners) fn(m);
    }
  });
  return {
    send(method, params = {}) {
      const i = ++id;
      ws.send(JSON.stringify({ id: i, method, params }));
      return new Promise((res, rej) => pending.set(i, { res, rej }));
    },
    on(fn) { listeners.push(fn); },
    close() { try { ws.close(); } catch { /* ignore */ } },
  };
}

// Отдельный временный профиль на каждый запуск: старый профиль блокируется
// и headless-Chrome молча выходит.
const PROFILE = path.join(tmpdir(), `arekful-live-${process.pid}-${Date.now()}`);
const CHROME_LOG = path.join(tmpdir(), `arekful-live-${process.pid}.log`);
const chromeLogFd = openSync(CHROME_LOG, 'w');

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--enable-unsafe-swiftshader',
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', chromeLogFd] },
);

let chromeExit = null;
chrome.on('exit', (code) => { chromeExit = code; });

let exitCode = 1;
try {
  const version = await waitFor(async () => {
    if (chromeExit !== null) {
      const err = new Error(`chrome exited (${chromeExit}): ${readFileSync(CHROME_LOG, 'utf8').slice(-400)}`);
      err.fatal = true;
      throw err;
    }
    const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
    return r.ok ? r.json() : null;
  }, 30000, 400);

  const created = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' }).then((r) => r.json());
  const ws = new WebSocket(created.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res);
    ws.addEventListener('error', rej);
  });
  const cdp = makeClient(ws);

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const report = [];
  let problemPages = 0;

  for (const page of PAGES) {
    const errors = [];
    const failed = [];
    const bad = [];

    const handler = (m) => {
      if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails;
        errors.push(`exception: ${d.exception?.description?.split('\n')[0] || d.text}`);
      } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        errors.push('console.error: ' + m.params.args.map((a) => a.value ?? a.description ?? a.type).join(' '));
      } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
        const e = m.params.entry;
        errors.push(`log: ${e.text} ${e.url || ''}`.trim());
      } else if (m.method === 'Network.loadingFailed') {
        failed.push(`${m.params.type} ${m.params.errorText}`);
      } else if (m.method === 'Network.responseReceived') {
        const r = m.params.response;
        if (r.status >= 400) bad.push(`${r.status} ${r.url}`);
      }
    };
    cdp.on(handler);

    await cdp.send('Page.navigate', { url: BASE + page });
    await sleep(page === '' ? 7000 : 3500);

    let probe = {};
    try {
      const ev = await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          const broken = [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.currentSrc || i.src);
          const metal = document.querySelector('[data-metal]');
          return JSON.stringify({
            title: document.title,
            h1: document.querySelectorAll('h1').length,
            imgs: document.images.length,
            broken,
            pendingImgs: [...document.images].filter(i => !i.complete).length,
            overflowPx: document.documentElement.scrollWidth - window.innerWidth,
            metalClass: metal ? metal.className : null,
            metalStatus: (document.querySelector('[data-metal-status]') || {}).textContent || null,
            fontsLoaded: [...document.fonts].filter(f => f.status === 'loaded').length,
            cssRules: [...document.styleSheets].reduce((n, s) => { try { return n + s.cssRules.length; } catch { return n; } }, 0),
            loaderDone: !!document.querySelector('[data-preloader].is-done')
          });
        })()`,
        returnByValue: true,
      });
      probe = JSON.parse(ev.result.value);
    } catch (e) {
      probe = { probeError: String(e).slice(0, 200) };
    }

    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    const name = (page || 'index').replace(/\.html$/, '');
    writeFileSync(path.join(OUT, `mobile-${name}.png`), Buffer.from(shot.data, 'base64'));

    const ok = errors.length === 0 && failed.length === 0 && bad.length === 0 && (probe.broken || []).length === 0 && !probe.overflowPx;
    if (!ok) problemPages++;

    report.push({
      page: page || 'index.html',
      ok,
      title: probe.title,
      h1: probe.h1,
      imgs: probe.imgs,
      broken: probe.broken,
      pendingImgs: probe.pendingImgs,
      overflowPx: probe.overflowPx,
      metal: probe.metalClass,
      metalStatus: probe.metalStatus,
      fontsLoaded: probe.fontsLoaded,
      cssRules: probe.cssRules,
      loaderDone: probe.loaderDone,
      errors,
      failed,
      bad,
    });
  }

  // Форма заявки в демо-режиме: значения должны попасть в localStorage.
  await cdp.send('Page.navigate', { url: BASE + 'contacts.html' });
  await sleep(2500);
  const formProbe = await cdp.send('Runtime.evaluate', {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      const set = (id, v) => { const el = document.getElementById(id); if (!el) return false; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); return true; };
      const filled = [set('lead-name','Проверка публикации'), set('lead-contact','@test'), set('lead-message','Проверка формы')].every(Boolean);
      const form = document.querySelector('form[data-lead]') || document.forms[0];
      if (!form) return JSON.stringify({ form: false });
      const consent = document.querySelector('input[type=checkbox]');
      if (consent && !consent.checked) consent.click();
      form.requestSubmit ? form.requestSubmit() : form.submit();
      await new Promise(r => setTimeout(r, 1200));
      const stored = Object.keys(localStorage).filter(k => k.includes('lead')).map(k => String(localStorage.getItem(k)).slice(0, 40));
      return JSON.stringify({ form: true, filled, stored });
    })()`,
  });
  const form = JSON.parse(formProbe.result.value || '{}');
  if (!form.stored || !form.stored.length) problemPages++;

  console.log(JSON.stringify({ url: BASE, chrome: version.Browser, problemPages, pages: report, form }, null, 1));
  exitCode = problemPages === 0 ? 0 : 1;
  cdp.close();
} catch (err) {
  console.error('PROBE FAILED:', err.message);
} finally {
  chrome.kill();
  try { rmSync(PROFILE, { recursive: true, force: true }); } catch { /* ignore */ }
}
process.exit(exitCode);
