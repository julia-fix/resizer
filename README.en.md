# Image Resizer + Optimizer

## Purpose

This project batch-processes images from `todo` and writes results to `done` with the same folder structure.

What it does:

- Recursively finds images in subfolders.
- Resizes and optionally crops to target dimensions.
- Optimizes output per format.
- Never upscales small images.

Supported formats:

- `.webp`
- `.jpg` / `.jpeg`
- `.png`

## Install

```bash
npm install
```

## Configure

Edit `SETTINGS` in `src/process.js`:

- `input`: source folder (default `todo`)
- `output`: destination folder (default `done`)
- `formats`: formats to process (default `["webp", "jpg", "jpeg", "png"]`)
- `fit`: `contain` | `cover` | `crop`
- `width`, `height`: target size
- `sizeRules`: per-file overrides for `fit` / `width` / `height`
- `webpQuality`, `webpEffort`
- `jpegQuality`
- `pngCompressionLevel`, `pngQuality`, `pngEffort`

Fit modes:

- `contain`: output fits inside target box.
- `cover`: output covers target box without cropping.
- `crop`: first `cover`, then center-crop to target size.

Example `sizeRules`:

```js
sizeRules: [
  {
    names: ["cover.webp", "hero.jpg"], // file names only, case-insensitive
    fit: "contain",
    width: 1200,
    height: 630,
  },
];
```

If a file name matches `names`, that rule overrides default `fit/width/height`.

## Usage

Run with settings from file:

```bash
npm run process
```

Optional CLI overrides:

```bash
npm run process -- --input todo --output done --formats webp,jpg,png --fit crop --width 609 --height 762
```

Available CLI options:

- `--input <dir>`
- `--output <dir>`
- `--formats <list>` (comma-separated)
- `--fit <contain|cover|crop>`
- `--width <n>`
- `--height <n>`
- `--webpQuality <1-100>`
- `--webpEffort <0-6>`
- `--jpegQuality <1-100>`
- `--pngCompressionLevel <0-9>`
- `--pngQuality <1-100>`
- `--pngEffort <1-10>`
