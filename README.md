# Arekful_shop — сайт IT-студии

Статический многостраничный сайт для IT-студии, которая делает Telegram-ботов, Mini Apps,
сайты, автоматизацию, CRM-интеграции и AI-решения для малого бизнеса.

Дизайн — тёмная технологичная редакционность: графитовый фон, крупная антиква Cormorant,
кислотный и циановый акценты, стеклянные панели, интерактивная 3D-скульптура
из жидкого хрома, видеофон и крупные фото-карточки услуг. Без фреймворков и
сборщиков: HTML, CSS, vanilla-JS и Three.js только для 3D-сцены.

![Главная страница Arekful_shop](preview.png)

---

## Быстрый старт

Самый простой способ — двойной клик по `start.cmd`. Он не зависит от политики
выполнения PowerShell и сам поднимает сервер.

Если запускаете через PowerShell:

```powershell
cmd /c .\start.cmd
```

или:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start.ps1
```

Скрипт поднимает локальный HTTP-сервер на `http://127.0.0.1:8123/` и открывает браузер.

> Если PowerShell пишет «файл не имеет цифровой подписи», это политика
> выполнения, а не ошибка проекта. Используйте `start.cmd` или команду с
> `-ExecutionPolicy Bypass`.

> **Важно:** не открывайте `index.html` двойным щелчком через `file://`.
> Браузер блокирует ES-модули и загрузку `.glb` с локального диска, поэтому
> вместо жидкого хрома останется только статичный fallback. Для 3D нужен
> `http://`, а не `file://`.

Сборка и проверка:

```bash
node tools/build.mjs
node tools/check.mjs
```

Или вручную:

```bash
python -m http.server 8123
# открыть http://127.0.0.1:8123/
```

Node 18+ (проверено на Node 24). Никаких `npm install` не требуется.

Страницы в корне (`index.html`, `services.html`, …) — **результат сборки**.
Правьте файлы в `src/`, затем запускайте `node tools/build.mjs`.
Если правите корневые HTML напрямую, при следующей сборке изменения затрутся.

---

## Структура

```
.
├── index.html                # собрано из src/pages/index.html
├── services.html
├── portfolio.html
├── prices.html
├── about.html
├── faq.html
├── contacts.html
├── privacy.html
├── 404.html
├── start.cmd                 # двойной клик: сервер + браузер
├── start.ps1                 # то же из PowerShell
├── robots.txt
├── sitemap.xml
├── favicon.svg
├── assets/
│   ├── css/
│   │   ├── base.css          # токены, типографика, сетка, утилиты
│   │   ├── components.css    # шапка, меню, кнопки, карточки, формы, подвал
│   │   ├── pages.css         # секции конкретных страниц + адаптив
│   │   ├── theme.css         # тёмная тема, hero, bento-услуги, видеофон
│   │   └── metal.css         # сцена жидкого хрома, fallback
│   ├── js/
│   │   ├── config.js         # ВСЕ ссылки, контакты и приём заявок
│   │   ├── data.js           # услуги, кейсы, FAQ, калькулятор
│   │   ├── metal.js          # Three.js: GLB, орбиты, частицы, интерактив
│   │   ├── effects.js        # tilt карточек, параллакс, фоновое видео
│   │   ├── ui.js             # анимации, меню, слайдер, форма, калькулятор
│   │   └── main.js           # точка входа
│   ├── img/
│   │   ├── photos/           # WebP-фотографии Unsplash (1600/800)
│   │   ├── work-*.svg        # демонстрационные макеты кейсов (оригинальные)
│   │   ├── og-cover.png      # обложка для соцсетей
│   │   └── apple-touch-icon.png
│   ├── models/
│   │   ├── liquid-chrome.blend  # исходная сцена Blender
│   │   ├── liquid-chrome.glb    # оптимизированная модель + анимация
│   │   ├── chrome-preview.webp  # статичный fallback (≈18 КБ)
│   │   ├── chrome-preview.png   # исходный рендер для пересборки
│   │   └── hdri/                # студийный HDRI (Poly Haven, CC0)
│   └── video/
│       ├── flow.mp4          # зацикленный видеофон (≈932 КБ)
│       └── flow-poster.jpg   # постер для медленных соединений
├── CREDITS.md                # лицензии фото, видео, HDRI и шрифтов
├── src/
│   ├── layout.html           # общий каркас
│   ├── partials/             # head, header, footer, sprite, modal
│   └── pages/                # контент страниц без шапки/подвала
├── tools/
│   ├── build.mjs             # сборка без зависимостей
│   ├── check.mjs             # проверка ссылок/якорей/заголовков
│   ├── make-images.py        # генерация OG-обложки и иконки
│   ├── blender_bridge.py     # сокет-мост внутри Blender
│   ├── blender_mcp_server.py # MCP-сервер (stdio → Blender)
│   ├── mcp_blender_client.py # MCP-клиент для проверки/вызовов
│   ├── scene_liquid_chrome.py# сцена: геометрия, материалы, анимация, GLB
│   ├── site.mjs              # домен и общие настройки
│   └── pages.mjs             # title/description/canonical/sitemap
└── package.json
```

---

## Визуальный слой

**Первый экран.** Справа — настоящая 3D-скульптура из жидкого хрома:
геометрия, материал и морф-анимация созданы в Blender, экспортированы в GLB
и отрисованы в Three.js. Вокруг — три эллиптические орбиты, частицы и
металлические спутники. Скульптура реагирует на курсор и палец, медленно
вращается, а её поверхность «дышит» двумя morph-таргетами (5-секундный цикл).

**3D-пайплайн.** `assets/models/liquid-chrome.blend` — исходная сцена
(Blender 5.3, Cycles). `liquid-chrome.glb` — 26 613 вершин, ≈41 400 полигонов,
2 morph-таргета, PBR-хром. Вес GLB — около 2,94 МБ, загрузка ленивая:
модуль Three.js подключается только при наличии сцены.

**Fallback.** Пока GLB грузится, показывается статичный рендер
`chrome-preview.webp`. Если WebGL недоступен, контекст потерян или модель не
загрузилась — остаётся тот же рендер и статус `STATIC`. При
`prefers-reduced-motion` сцена рендерится одним кадром без вращения и
morph-анимации.

**Видеофон.** Секция «Подход» использует локальный `assets/video/flow.mp4`
(6 секунд, ≈932 КБ, зациклен). На мобильных, при `saveData` и
`prefers-reduced-motion` видео не загружается — остаётся постер. Звука нет.

**Карточки услуг.** Семь разных фотографий, градиентные затемнения, zoom при
наведении, tilt-эффект на десктопе, стеклянные теги и ценники.

**Тёмная тема.** Все поверхности, формы, таблицы, аккордеоны и подвал
переведены на графитовую палитру. Светлые элементы оставлены только как
акценты: кислотные кнопки, теги, активные состояния.

Заменить фото можно в `assets/img/photos/` (формат WebP, две ширины).
Сохраняйте имена файлов — тогда не придётся править `srcset`.
Видео заменяется файлом `assets/video/flow.mp4` и постером
`assets/video/flow-poster.jpg`.
3D-модель — `assets/models/liquid-chrome.glb`; статичный fallback —
`assets/models/chrome-preview.webp`. Исходник `.blend` прилагается.

---

## 3D через MCP

Сцена собрана не картинкой и не видео, а реальной геометрией Blender:

1. `tools/blender_bridge.py` запускается внутри Blender и слушает
   `127.0.0.1:9876`.
2. `tools/blender_mcp_server.py` — MCP-сервер поверх stdio: `initialize`,
   `tools/list`, `tools/call`. Инструменты: `get_scene_info`,
   `execute_blender_code`, `render_preview`, `save_blend`.
3. `tools/mcp_blender_client.py` — MCP-клиент, которым выполнялись вызовы.
4. `tools/scene_liquid_chrome.py` — сцена: лента жидкого металла, капли,
   хромовый PBR-материал, студийные панели, орбиты, свет, камера, morph-keys
   и экспорт GLB.

Запуск и проверка:

```powershell
# Blender с мостом (GUI)
& "C:\Program Files (x86)\Steam\steamapps\common\Blender\blender.exe" `
  --factory-startup --python tools/blender_bridge.py

# MCP-сессия: initialize + tools/list
python tools/mcp_blender_client.py probe

# Сборка сцены и экспорт GLB (реальный tools/call execute_blender_code)
python tools/mcp_blender_client.py run tools/scene_liquid_chrome.py

# Рендер fallback и сохранение .blend
python tools/mcp_blender_client.py call render_preview `
  '{"filepath":"assets/models/chrome-preview.png","width":760,"height":760,"samples":72}'
python tools/mcp_blender_client.py call save_blend `
  '{"filepath":"assets/models/liquid-chrome.blend"}'
```

Мост и MCP-сервер не имитируют подключение: клиент отправляет JSON-RPC
`tools/call`, сервер выполняет код в Blender и возвращает результат. Если
Blender не запущен, сервер вернёт `Blender bridge is not available`.

---

## Что заменить перед запуском

### 1. Контакты и Telegram

Откройте `assets/js/config.js`:

```js
window.AREKFUL_CONFIG = {
  telegram: '',          // https://t.me/ваш_аккаунт
  telegramChannel: '',   // https://t.me/ваш_канал
  email: '',             // hello@ваш-домен.ru
  phone: '',             // +7 ...
  leadEndpoint: '',      // URL приёма заявок (см. ниже)
  demo: true,            // бейдж «демо-сборка» в подвале
  metrikaId: '',         // номер счётчика Яндекс.Метрики
};
```

Пока `telegram` и `telegramChannel` пустые, кнопки не «висят»: открывается аккуратная
заглушка с переходом к форме. Это лучше, чем нерабочая ссылка.

### 2. Домен

`tools/site.mjs` → `url`. От него зависят `canonical`, Open Graph и `sitemap.xml`.
После изменения домена:

```bash
node tools/build.mjs
```

### 3. Демонстрационные кейсы

В портфолио — **оригинальные демо-макеты**, а не работы клиентов. Это честно подписано
на странице. Когда появятся реальные проекты:

1. Замените SVG в `assets/img/work-*.svg` на скриншоты/обложки (можно `.webp`, тогда
   поправьте пути и `width`/`height` в `src/pages/portfolio.html` и `src/pages/index.html`).
2. Уберите бейдж «демо-концепт» и блок с дисклеймером.
3. Замените описания на реальные: задача → решение → результат в цифрах.
4. Добавьте ссылку на канал в `config.js` — кнопка «Смотреть в Telegram» станет рабочей.

### 4. Цены

Цены и составы лежат в `src/pages/prices.html` и `src/pages/services.html`.
Калькулятор — в `assets/js/data.js` (`calcBase`, `calcOptions`).
Не добавляйте в пакет функции, которых там нет: сейчас это оговорено в тексте.

### 5. Реквизиты и политика

`src/pages/privacy.html` — типовой шаблон. Перед публикацией:
- укажите оператора (ИП/самозанятый), ИНН, адрес;
- проверьте текст у юриста;
- добавьте реквизиты в подвал, если это требуется.

### 6. Отзывы

Отзывов нет намеренно — мы не придумываем клиентов. Когда появятся реальные,
добавьте блок с видео/текстом, именем, должностью и компанией. Не публикуйте
отзывы без согласия.

---

## Приём заявок

Сейчас форма работает в демо-режиме:
- валидирует поля;
- сохраняет заявку в `localStorage` (ключ `arekful:leads`);
- показывает текст заявки и кнопку «Скопировать».

Чтобы получать заявки в Telegram, нужен endpoint. Подойдёт любой из вариантов:

- serverless-функция (Cloudflare Workers, Yandex Cloud Functions, Vercel);
- небольшой Node/Python-сервер;
- webhook вашего Telegram-бота.

Форма отправляет `POST` с `Content-Type: application/json`:

```json
{
  "name": "Имя",
  "contact": "@telegram",
  "service": "bots",
  "serviceTitle": "Telegram-боты",
  "budget": "10–15 тыс. ₽",
  "message": "Нужен бот записи",
  "page": "/contacts.html",
  "ts": "2026-12-07T00:00:00.000Z"
}
```

Пример минимальной функции (Cloudflare Worker):

```js
export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
    const lead = await request.json();
    const text = [
      'Новая заявка с сайта',
      `Имя: ${lead.name}`,
      `Связь: ${lead.contact}`,
      `Услуга: ${lead.serviceTitle || '—'}`,
      `Бюджет: ${lead.budget || '—'}`,
      `Задача: ${lead.message || '—'}`,
    ].join('\n');

    await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.CHAT_ID, text }),
    });

    return new Response(JSON.stringify({ ok: true }), {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': 'https://ваш-домен.ru',
      },
    });
  },
};
```

Затем в `config.js`:

```js
leadEndpoint: 'https://ваш-worker.workers.dev/lead',
demo: false,
```

Если endpoint недоступен, форма автоматически вернётся к локальному сохранению —
заявка не потеряется молча.

---

## Деплой

Сайт статический: достаточно загрузить корень проекта на любой хостинг.

**Timeweb / Beget / reg.ru**
1. Соберите проект.
2. Загрузите файлы по FTP/SFTP в `public_html` (кроме `src/` и `tools/`).
3. Включите HTTPS и редирект с HTTP.
4. Проверьте `https://домен/404.html` и `sitemap.xml`.

**GitHub Pages**
1. Запушьте репозиторий.
2. Settings → Pages → Deploy from branch (root).
3. Добавьте `CNAME` с доменом, если нужен свой.

**Netlify / Vercel**
- Build command: `node tools/build.mjs`
- Publish directory: `.` (корень)
- 404 отдаётся автоматически из `404.html`.

После смены домена не забудьте `tools/site.mjs` и пересборку.

---

## SEO и производительность

Уже сделано:
- уникальные `title` и `description` на каждой странице;
- `canonical`, Open Graph, Twitter Card;
- микроразметка `ProfessionalService` и `FAQPage`;
- `sitemap.xml`, `robots.txt`, `404.html`;
- семантические заголовки, один `h1` на страницу;
- alt у изображений, `loading="lazy"` для кейсов;
- WebP в двух размерах и `srcset` для фотографий;
- видеофон грузится только на десктопе, без `saveData`, по IntersectionObserver;
- Three.js и GLB загружаются только на главной и только при наличии сцены;
- GLB: 16 795 вершин, 33 586 треугольников, PBR-ртуть; DPR ограничен 2 (1.6 на мобильных);
- 3D-цикл ставится на паузу вне экрана и при `prefers-reduced-motion`;
- при reduced motion — один статичный кадр, при отсутствии WebGL — WebP-fallback;
- адаптив от 320 px, `prefers-reduced-motion`;
- никаких UI-фреймворков: статика + точечный Three.js на первом экране.

Что проверить после запуска:
- Lighthouse (Performance / Accessibility / SEO);
- скорость на 4G, особенно первый экран;
- индексацию в Яндекс.Вебмастере и Google Search Console;
- цели Метрики: клик «Обсудить проект», отправка формы, клик в Telegram.

Шрифты подключены с Google Fonts (`Cormorant`, `Inter Tight`, `JetBrains Mono`).
Если нужен полный контроль и офлайн-работа — скачайте `.woff2` и положите в
`assets/fonts/`, затем замените `<link>` в `src/partials/head.html` на `@font-face`.

---

## Доступность и детали

- Все интерактивные элементы доступны с клавиатуры.
- Меню закрывается по `Esc`, блокирует скролл и возвращает фокус.
- Аккордеон использует `aria-expanded` / `aria-hidden`.
- Слайдер листается стрелками, когда в фокусе.
- При `prefers-reduced-motion` анимации отключаются.
- Форма: обязательные поля, согласие на обработку, honeypot от спама.

Режим `?static=1` отключает анимации и показывает весь контент — удобно для
скриншотов и печати. В продакшене он безвреден.

---

## Команды

```bash
node tools/build.mjs      # сборка HTML + sitemap + robots
node tools/check.mjs      # битые ссылки, якоря, h1, alt, дубли id
python tools/make-images.py  # перегенерировать OG и иконку (нужен Pillow)
```

`tools/check.mjs` завершается с кодом 1, если есть ошибки — удобно для CI.

---

## Ограничения текущей версии

- Нет backend: заявки в демо-режиме сохраняются в браузере.
- Портфолио — демонстрационные концепты, не клиентские проекты.
- Нет реальных отзывов и логотипов клиентов.
- Домен в `canonical` и `sitemap` — заглушка `arekful.shop`.
- Реквизиты в политике — шаблонные.

Всё это помечено в интерфейсе или в этом файле и заменяется без переписывания вёрстки.
