# Image Resizer + Optimizer

## Назначение

Проект пакетно обрабатывает изображения из `todo` и сохраняет результат в `done`, сохраняя ту же структуру папок.

Что делает скрипт:

- Рекурсивно находит изображения во вложенных папках.
- Меняет размер и при необходимости обрезает до нужных параметров.
- Оптимизирует изображение в зависимости от формата.
- Никогда не увеличивает маленькие изображения (без upscale).

Поддерживаемые форматы:

- `.webp`
- `.jpg` / `.jpeg`
- `.png`

## Установка

```bash
npm install
```

## Настройка

Измените `SETTINGS` в `src/process.js`:

- `input`: исходная папка (по умолчанию `todo`)
- `output`: папка результата (по умолчанию `done`)
- `formats`: какие форматы обрабатывать (по умолчанию `["webp", "jpg", "jpeg", "png"]`)
- `fit`: `contain` | `cover` | `crop`
- `width`, `height`: целевой размер
- `sizeRules`: переопределения `fit` / `width` / `height` для отдельных файлов
- `webpQuality`, `webpEffort`
- `jpegQuality`
- `pngCompressionLevel`, `pngQuality`, `pngEffort`

Режимы `fit`:

- `contain`: изображение целиком помещается в рамку.
- `cover`: изображение покрывает рамку без обрезки.
- `crop`: сначала `cover`, затем обрезка по центру до точного размера.

Пример `sizeRules`:

```js
sizeRules: [
  {
    names: ["cover.webp", "hero.jpg"], // только имена файлов, без учета регистра
    fit: "contain",
    width: 1200,
    height: 630,
  },
];
```

Если имя файла совпадает с `names`, для него применяются параметры из правила вместо общих `fit/width/height`.

## Использование

Запуск с настройками из файла:

```bash
npm run process
```

Пример с параметрами через CLI:

```bash
npm run process -- --input todo --output done --formats webp,jpg,png --fit crop --width 609 --height 762
```

Доступные CLI-параметры:

- `--input <dir>`
- `--output <dir>`
- `--formats <list>` (через запятую)
- `--fit <contain|cover|crop>`
- `--width <n>`
- `--height <n>`
- `--webpQuality <1-100>`
- `--webpEffort <0-6>`
- `--jpegQuality <1-100>`
- `--pngCompressionLevel <0-9>`
- `--pngQuality <1-100>`
- `--pngEffort <1-10>`
