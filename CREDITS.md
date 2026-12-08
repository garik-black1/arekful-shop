# Источники и лицензии

## Фотографии

Все фотографии взяты с [Unsplash](https://unsplash.com) и используются по
[Unsplash License](https://unsplash.com/license): бесплатно для коммерческих и
некоммерческих проектов, без обязательной атрибуции. Мы указываем источники
для прозрачности.

| Файл | Фото Unsplash |
|---|---|
| `earth` | [photo-1451187580459-43490279c0fa](https://images.unsplash.com/photo-1451187580459-43490279c0fa) |
| `phone` | [photo-1551650975-87deedd944c3](https://images.unsplash.com/photo-1551650975-87deedd944c3) |
| `iphone` | [photo-1512941937669-90a1b58e7e9c](https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c) |
| `desk` | [photo-1467232004584-a241de8bcf5d](https://images.unsplash.com/photo-1467232004584-a241de8bcf5d) |
| `circuit` | [photo-1550751827-4bd374c3f58b](https://images.unsplash.com/photo-1550751827-4bd374c3f58b) |
| `analytics` | [photo-1460925895917-afdab827c52f](https://images.unsplash.com/photo-1460925895917-afdab827c52f) |
| `ai` | [photo-1677442136019-21780ecad995](https://images.unsplash.com/photo-1677442136019-21780ecad995) |
| `code` | [photo-1542831371-29b0f74f9713](https://images.unsplash.com/photo-1542831371-29b0f74f9713) |
| `servers` | [photo-1558494949-ef010cbdcc31](https://images.unsplash.com/photo-1558494949-ef010cbdcc31) |

Обработка: кадрирование, лёгкое понижение яркости и насыщенности, конвертация
в WebP в двух размерах (1600 и 800 px). Исходные фотографии не продаются и не
распространяются как отдельный товар.

## Видео

`assets/video/flow.mp4` — оригинальная обработка фотографии `servers`:
зацикленный zoom/pan, затемнение и виньетка, собранные локально через FFmpeg.
Это не стоковый видеоролик, а производное от фотографии Unsplash.

## Шрифты

- **Cormorant** — SIL Open Font License 1.1
- **Inter Tight** — SIL Open Font License 1.1
- **JetBrains Mono** — SIL Open Font License 1.1

Подключены через Google Fonts. Для полного офлайн-режима шрифты можно
самостоятельно положить в `assets/fonts/` и подключить через `@font-face`.

## 3D

- **`assets/models/liquid-chrome.blend`** и **`liquid-chrome.glb`** — оригинальная
  геометрия, хромовый PBR-материал и морф-анимация. Созданы в Blender 5.3
  через MCP-сессию (`tools/scene_liquid_chrome.py`).
- **`chrome-preview.webp`** — статичный рендер той же сцены (Cycles, 760×760);
  PNG-исходник `chrome-preview.png` лежит рядом для пересборки.
- **HDRI `studio_small_03_1k.hdr`** — [Poly Haven](https://polyhaven.com/a/studio_small_03),
  лицензия [CC0](https://polyhaven.com/license). Используется для студийных
  отражений хрома.
- **Three.js r170** — MIT License, файлы лежат в `assets/js/vendor/`.
  Используется только для рендера GLB, орбит и интерактива на первом экране.

## Графика

- Макеты кейсов `assets/img/work-*.svg` — оригинальная графика проекта.
- 3D-скульптура, иконки, OG-обложка — оригинальные.
- Сторонние изображения, логотипы и чужие интерфейсы не используются.
