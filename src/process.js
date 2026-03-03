#!/usr/bin/env node

const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");

const SUPPORTED_EXTENSIONS = new Set([".webp", ".jpg", ".jpeg", ".png"]);

const SETTINGS = {
  input: "todo",
  output: "done",
  formats: ["webp", "jpg", "jpeg", "png"],
  fit: "crop", // contain | cover | crop
  width: 609,
  height: 762,
  sizeRules: [// file names only, case-insensitive
    {
      names: [
        "cover.webp",
        "cover_war.webp",
        "int.webp",
        "ext.webp",
        "coords.webp",
        "cover_epoh_makeup.webp",
        "cover_hairstyles_wings.webp",
        "cover_mustache_beard.webp",
        "styles_cover.webp",
        "world_foto_cover_kinofolio.webp",
        "light_cover.webp",
        "fotobootz_cover.webp",
        "haire_style.webp"
      ], 
      fit: "crop",
      width: 324,
      height: 324
    }
  ],
  webpQuality: 80,
  webpEffort: 6,
  jpegQuality: 80,
  pngCompressionLevel: 9,
  pngQuality: 80,
  pngEffort: 8
};

function parseArgs(argv) {
  const args = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      continue;
    }

    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
      continue;
    }

    args[key] = next;
    i += 1;
  }

  return args;
}

function toInt(value, fallback) {
  if (value === undefined) return fallback;
  const num = Number.parseInt(String(value), 10);
  return Number.isFinite(num) ? num : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getResizeDimensions(srcWidth, srcHeight, targetWidth, targetHeight, fitMode) {
  const widthRatio = targetWidth / srcWidth;
  const heightRatio = targetHeight / srcHeight;

  let scale;
  if (fitMode === "contain") {
    scale = Math.min(widthRatio, heightRatio, 1);
  } else {
    // cover/crop: scale to cover target without upscaling.
    scale = Math.min(Math.max(widthRatio, heightRatio), 1);
  }

  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale))
  };
}

function resolveSizingForFile(filePath, defaults, sizeRules) {
  const allowedFitModes = new Set(["contain", "cover", "crop"]);
  const baseName = path.basename(filePath).toLowerCase();

  for (const rule of sizeRules) {
    if (!rule || !Array.isArray(rule.names)) {
      continue;
    }

    const matches = rule.names.some((name) => String(name).toLowerCase() === baseName);
    if (!matches) {
      continue;
    }

    const fit = allowedFitModes.has(rule.fit) ? rule.fit : defaults.fit;
    const width = clamp(toInt(rule.width, defaults.width), 1, Number.MAX_SAFE_INTEGER);
    const height = clamp(toInt(rule.height, defaults.height), 1, Number.MAX_SAFE_INTEGER);
    return { fit, width, height, ruleMatched: true };
  }

  return { ...defaults, ruleMatched: false };
}

async function collectImageFiles(rootDir, allowedExts) {
  const files = [];
  const dirs = [rootDir];

  while (dirs.length > 0) {
    const current = dirs.pop();
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch (err) {
      if (err && err.code === "ENOENT") {
        continue;
      }
      throw err;
    }

    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        dirs.push(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!allowedExts.has(ext)) {
          continue;
        }
        files.push(fullPath);
      }
    }
  }

  return files;
}

async function processFile(inputPath, outputPath, options) {
  const beforeStat = await fs.stat(inputPath);
  const tempPath = `${outputPath}.tmp`;
  const image = sharp(inputPath, { failOn: "none" }).rotate();
  const meta = await image.metadata();
  const srcWidth = meta.width || options.width;
  const srcHeight = meta.height || options.height;

  const resized = getResizeDimensions(srcWidth, srcHeight, options.width, options.height, options.fit);
  let pipeline = image.resize({
    width: resized.width,
    height: resized.height,
    fit: "fill"
  });

  if (options.fit === "crop") {
    const extractWidth = Math.min(options.width, resized.width);
    const extractHeight = Math.min(options.height, resized.height);
    const left = Math.max(0, Math.floor((resized.width - extractWidth) / 2));
    const top = Math.max(0, Math.floor((resized.height - extractHeight) / 2));

    pipeline = pipeline.extract({
      left,
      top,
      width: extractWidth,
      height: extractHeight
    });
  }

  const ext = path.extname(outputPath).toLowerCase();
  if (ext === ".webp") {
    pipeline = pipeline.webp({
      quality: options.webpQuality,
      effort: options.webpEffort,
      smartSubsample: true
    });
  } else if (ext === ".jpg" || ext === ".jpeg") {
    pipeline = pipeline.jpeg({
      quality: options.jpegQuality,
      mozjpeg: true
    });
  } else if (ext === ".png") {
    pipeline = pipeline.png({
      compressionLevel: options.pngCompressionLevel,
      quality: options.pngQuality,
      effort: options.pngEffort,
      palette: true
    });
  } else {
    throw new Error(`Unsupported output format: ${ext}`);
  }

  await pipeline.toFile(tempPath);

  await fs.rename(tempPath, outputPath);
  const afterStat = await fs.stat(outputPath);

  return {
    beforeBytes: beforeStat.size,
    afterBytes: afterStat.size
  };
}

function printUsage() {
  console.log("Resize + crop + optimize images from input to output");
  console.log("");
  console.log("Usage:");
  console.log("  npm run process");
  console.log("");
  console.log("Editable settings are in SETTINGS at top of this file:");
  console.log("  formats: webp, jpg, jpeg, png");
  console.log("  fit: contain | cover | crop");
  console.log("  width, height");
  console.log("  sizeRules: per-file overrides for fit/width/height");
  console.log("  webpQuality, webpEffort");
  console.log("  jpegQuality");
  console.log("  pngCompressionLevel, pngQuality, pngEffort");
  console.log("");
  console.log("Optional CLI overrides:");
  console.log("  --input <dir>");
  console.log("  --output <dir>");
  console.log("  --formats <comma-separated>  e.g. webp,jpg,png");
  console.log("  --fit <contain|cover|crop>");
  console.log("  --width <number> --height <number>");
  console.log("  --webpQuality <1-100> --webpEffort <0-6>");
  console.log("  --jpegQuality <1-100>");
  console.log("  --pngCompressionLevel <0-9> --pngQuality <1-100> --pngEffort <1-10>");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  const inputDir = path.resolve(process.cwd(), String(args.input || SETTINGS.input));
  const outputDir = path.resolve(process.cwd(), String(args.output || SETTINGS.output));
  const width = clamp(toInt(args.width, SETTINGS.width), 1, Number.MAX_SAFE_INTEGER);
  const height = clamp(toInt(args.height, SETTINGS.height), 1, Number.MAX_SAFE_INTEGER);
  const webpQuality = clamp(toInt(args.webpQuality, SETTINGS.webpQuality), 1, 100);
  const webpEffort = clamp(toInt(args.webpEffort, SETTINGS.webpEffort), 0, 6);
  const jpegQuality = clamp(toInt(args.jpegQuality, SETTINGS.jpegQuality), 1, 100);
  const pngCompressionLevel = clamp(
    toInt(args.pngCompressionLevel, SETTINGS.pngCompressionLevel),
    0,
    9
  );
  const pngQuality = clamp(toInt(args.pngQuality, SETTINGS.pngQuality), 1, 100);
  const pngEffort = clamp(toInt(args.pngEffort, SETTINGS.pngEffort), 1, 10);
  const allowedFitModes = new Set(["contain", "cover", "crop"]);
  const fit = allowedFitModes.has(args.fit) ? args.fit : SETTINGS.fit;
  const sizeRules = Array.isArray(SETTINGS.sizeRules) ? SETTINGS.sizeRules : [];
  const rawFormats = String(args.formats || SETTINGS.formats.join(","))
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const allowedExts = new Set();
  for (const format of rawFormats) {
    const ext = format.startsWith(".") ? format : `.${format}`;
    if (SUPPORTED_EXTENSIONS.has(ext)) {
      allowedExts.add(ext);
    }
  }
  if (allowedExts.size === 0) {
    throw new Error("No valid formats configured. Use: webp, jpg, jpeg, png");
  }

  const files = await collectImageFiles(inputDir, allowedExts);
  if (files.length === 0) {
    console.log(`No matching images found in ${inputDir}`);
    return;
  }

  console.log(`Found ${files.length} images in ${inputDir}`);
  console.log(`Output: ${outputDir}`);
  console.log(
    `Processing: fit=${fit}, ${width}x${height}, formats=${Array.from(allowedExts).join(", ")}`
  );
  console.log(`Size rules: ${sizeRules.length}`);
  console.log("Upscale: disabled");

  let totalBefore = 0;
  let totalAfter = 0;

  for (const inputPath of files) {
    try {
      const relativePath = path.relative(inputDir, inputPath);
      const outputPath = path.join(outputDir, relativePath);
      const sizing = resolveSizingForFile(relativePath, { fit, width, height }, sizeRules);
      await fs.mkdir(path.dirname(outputPath), { recursive: true });

      const result = await processFile(inputPath, outputPath, {
        fit: sizing.fit,
        width: sizing.width,
        height: sizing.height,
        webpQuality,
        webpEffort,
        jpegQuality,
        pngCompressionLevel,
        pngQuality,
        pngEffort
      });
      totalBefore += result.beforeBytes;
      totalAfter += result.afterBytes;
      const note = sizing.ruleMatched
        ? ` [rule ${sizing.fit} ${sizing.width}x${sizing.height}]`
        : "";
      console.log(
        `${path.relative(process.cwd(), inputPath)} -> ${path.relative(process.cwd(), outputPath)}${note}`
      );
    } catch (err) {
      console.error(`Failed: ${path.relative(process.cwd(), inputPath)} (${err.message})`);
    }
  }

  const delta = totalAfter - totalBefore;
  const pct = totalBefore > 0 ? ((delta / totalBefore) * 100).toFixed(2) : "0.00";

  console.log("");
  console.log(`Before: ${(totalBefore / 1024 / 1024).toFixed(2)} MB`);
  console.log(`After:  ${(totalAfter / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Delta:  ${(delta / 1024 / 1024).toFixed(2)} MB (${pct}%)`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
