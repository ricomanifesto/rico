import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const CACHE_SCHEMA_VERSION = 1;
export const DEFAULT_CACHE_RELATIVE_PATH = path.join(".cache", "brand-icons-check-v1.json");

const DEFAULT_SCRIPT_PATH = fileURLToPath(import.meta.url);
const ink = "#11151b";
const paper = "#f1eee7";
const accent = "#8db7df";
const letterPath = [
  "M10 11H31",
  "C41 11 47 17 47 27",
  "C47 34 43 39 36 41",
  "L47 52H37L29 42H22V47H28V53H10V47H15V17H10Z",
  "M22 17V36H30",
  "C37 36 40 33 40 27",
  "C40 20 37 17 30 17Z",
].join("");

const projectIllustrations = [
  "SentrySearch",
  "SentryDigest",
  "SentryInsight",
  "GRCInsight",
];

const projectIllustrationThemes = ["", "-dark"];

const projectIllustrationVariants = [
  { suffix: "640", width: 640, height: 400 },
  { suffix: "1280", width: 1280, height: 800 },
];

const projectOgSlugs = [
  "sentrysearch",
  "sentrydigest",
  "sentryinsight",
  "grcinsight",
];

const staticBrandOutputPaths = [
  "public/favicon.svg",
  "public/safari-pinned-tab.svg",
  "public/favicon.ico",
  "public/apple-touch-icon.png",
  "public/icons/icon-192.png",
  "public/icons/icon-512.png",
  "public/icons/icon-512-maskable.png",
];

export function getExpectedSourcePaths() {
  return [
    ...projectIllustrations.flatMap((name) =>
      projectIllustrationThemes.map((themeSuffix) => `public/images/${name}${themeSuffix}.jpg`),
    ),
    ...projectOgSlugs.map((slug) => `public/brand/projects/${slug}.svg`),
  ];
}

export function getExpectedOutputPaths() {
  return [
    ...staticBrandOutputPaths,
    ...projectIllustrations.flatMap((name) =>
      projectIllustrationThemes.flatMap((themeSuffix) =>
        projectIllustrationVariants.map(({ suffix }) => `public/images/${name}${themeSuffix}-${suffix}.webp`),
      ),
    ),
    ...projectOgSlugs.map((slug) => `public/images/projects/${slug}-og.png`),
  ];
}

export function resolveCachePath(root = process.cwd(), env = process.env) {
  const override = env?.RICO_ICON_CACHE_PATH?.trim();
  if (override) {
    return path.resolve(root, override);
  }
  return path.join(root, DEFAULT_CACHE_RELATIVE_PATH);
}

function isExistingFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function sha256Buffer(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function hashFile(filePath) {
  return sha256Buffer(fs.readFileSync(filePath));
}

function canonicalizeVersions(versions = {}) {
  return Object.fromEntries(
    Object.keys(versions)
      .sort()
      .map((key) => [key, versions[key]]),
  );
}

export function computeVerificationFingerprint({
  root = process.cwd(),
  scriptPath = DEFAULT_SCRIPT_PATH,
  sharpVersions = sharp.versions,
} = {}) {
  const payload = {
    schemaVersion: CACHE_SCHEMA_VERSION,
    scriptSha256: hashFile(scriptPath),
    sharpVersions: canonicalizeVersions(sharpVersions),
    sources: getExpectedSourcePaths().map((relativePath) => [
      relativePath,
      hashFile(path.join(root, relativePath)),
    ]),
    outputs: getExpectedOutputPaths().map((relativePath) => [
      relativePath,
      hashFile(path.join(root, relativePath)),
    ]),
  };

  return sha256Buffer(Buffer.from(JSON.stringify(payload)));
}

function readVerifiedFingerprint(cachePath) {
  if (!isExistingFile(cachePath)) {
    return null;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(cachePath, "utf8"));
    if (
      parsed
      && typeof parsed === "object"
      && parsed.schemaVersion === CACHE_SCHEMA_VERSION
      && typeof parsed.verifiedFingerprint === "string"
    ) {
      return parsed.verifiedFingerprint;
    }
    return null;
  } catch {
    return null;
  }
}

function writeVerifiedFingerprint(cachePath, verifiedFingerprint) {
  const tempPath = `${cachePath}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  const payload = `${JSON.stringify({
    schemaVersion: CACHE_SCHEMA_VERSION,
    verifiedFingerprint,
  }, null, 2)}\n`;

  try {
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(tempPath, payload, "utf8");
    fs.renameSync(tempPath, cachePath);
    return true;
  } catch {
    try {
      fs.rmSync(tempPath, { force: true });
    } catch {
      // Ignore cleanup failures on unwritable or read-only cache paths.
    }
    return false;
  }
}

function markMarkup({ monochrome = false } = {}) {
  const foreground = monochrome ? "#000" : paper;
  const period = monochrome ? "#000" : accent;

  return [
    `<g data-mark="editorial-r-period">`,
    `<path fill="${foreground}" fill-rule="evenodd" d="${letterPath}"/>`,
    `<circle cx="53" cy="49" r="3.5" fill="${period}"/>`,
    "</g>",
  ].join("");
}

function faviconSvg() {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Michael Rico R period mark">',
    `<rect width="64" height="64" rx="14" fill="${ink}"/>`,
    markMarkup(),
    "</svg>",
    "",
  ].join("\n");
}

function pinnedTabSvg() {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
    markMarkup({ monochrome: true }),
    "</svg>",
    "",
  ].join("\n");
}

function maskableSvg() {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
    `<rect width="64" height="64" fill="${ink}"/>`,
    '<g transform="translate(5.76 5.76) scale(.82)">',
    markMarkup(),
    "</g>",
    "</svg>",
  ].join("\n");
}

async function rasterize(svg, size, sharpFn) {
  return sharpFn(Buffer.from(svg))
    .resize(size, size)
    .png({ compressionLevel: 9, palette: true, quality: 100 })
    .toBuffer();
}

async function renderProjectIllustrationWebp(sourcePath, width, height, sharpFn) {
  return sharpFn(sourcePath)
    .resize(width, height)
    .webp({ quality: 82, effort: 6 })
    .toBuffer();
}

async function rasterizeProjectOg(sourcePath, sharpFn) {
  return sharpFn(sourcePath)
    .resize(1200, 630)
    .png({ compressionLevel: 9, palette: true, quality: 100 })
    .toBuffer();
}

async function compareWebpDerivative(actual, expected, width, height, sharpFn) {
  try {
    const metadata = await sharpFn(actual, { failOn: "error" }).metadata();
    if (metadata.format !== "webp" || metadata.width !== width || metadata.height !== height) {
      return false;
    }
    if (actual.equals(expected)) {
      return true;
    }
    return await compareRasterPixels(actual, expected, sharpFn);
  } catch {
    return false;
  }
}

function createIco(images) {
  const directorySize = 6 + (images.length * 16);
  const directory = Buffer.alloc(directorySize);
  directory.writeUInt16LE(0, 0);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(images.length, 4);

  let offset = directorySize;
  images.forEach(({ size, bytes }, index) => {
    const entryOffset = 6 + (index * 16);
    directory.writeUInt8(size === 256 ? 0 : size, entryOffset);
    directory.writeUInt8(size === 256 ? 0 : size, entryOffset + 1);
    directory.writeUInt8(0, entryOffset + 2);
    directory.writeUInt8(0, entryOffset + 3);
    directory.writeUInt16LE(1, entryOffset + 4);
    directory.writeUInt16LE(32, entryOffset + 6);
    directory.writeUInt32LE(bytes.length, entryOffset + 8);
    directory.writeUInt32LE(offset, entryOffset + 12);
    offset += bytes.length;
  });

  return Buffer.concat([directory, ...images.map(({ bytes }) => bytes)]);
}

function readIcoImages(bytes) {
  if (bytes.length < 6 || bytes.readUInt16LE(0) !== 0 || bytes.readUInt16LE(2) !== 1) {
    return [];
  }

  const count = bytes.readUInt16LE(4);
  if (bytes.length < 6 + (count * 16)) {
    return [];
  }

  return Array.from({ length: count }, (_, index) => {
    const entryOffset = 6 + (index * 16);
    const encodedWidth = bytes.readUInt8(entryOffset);
    const imageSize = bytes.readUInt32LE(entryOffset + 8);
    const imageOffset = bytes.readUInt32LE(entryOffset + 12);
    return {
      size: encodedWidth === 0 ? 256 : encodedWidth,
      bytes: bytes.subarray(imageOffset, imageOffset + imageSize),
    };
  });
}

async function compareRasterPixels(actual, expected, sharpFn) {
  try {
    const [actualImage, expectedImage] = await Promise.all([
      sharpFn(actual).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
      sharpFn(expected).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
    ]);
    const sameShape = actualImage.info.width === expectedImage.info.width
      && actualImage.info.height === expectedImage.info.height
      && actualImage.info.channels === expectedImage.info.channels;

    if (!sameShape || actualImage.data.length !== expectedImage.data.length) {
      return false;
    }

    let totalDelta = 0;
    let significantPixels = 0;
    const channels = actualImage.info.channels;
    const pixelCount = actualImage.info.width * actualImage.info.height;

    for (let offset = 0; offset < actualImage.data.length; offset += channels) {
      let pixelDelta = 0;
      for (let channel = 0; channel < channels; channel += 1) {
        const delta = Math.abs(actualImage.data[offset + channel] - expectedImage.data[offset + channel]);
        totalDelta += delta;
        pixelDelta = Math.max(pixelDelta, delta);
      }
      if (pixelDelta > 12) {
        significantPixels += 1;
      }
    }

    const meanChannelDelta = totalDelta / actualImage.data.length;
    const significantPixelRatio = significantPixels / pixelCount;
    return meanChannelDelta <= 4 && significantPixelRatio <= 0.08;
  } catch {
    return false;
  }
}

async function compareIcoImages(actual, expectedImages, sharpFn) {
  const actualImages = readIcoImages(actual);
  if (actualImages.length !== expectedImages.length) {
    return false;
  }

  for (const expectedImage of expectedImages) {
    const actualImage = actualImages.find(({ size }) => size === expectedImage.size);
    if (!actualImage || !await compareRasterPixels(actualImage.bytes, expectedImage.bytes, sharpFn)) {
      return false;
    }
  }

  return true;
}

async function buildExpectedOutputs(root, sharpFn) {
  const svg = faviconSvg();
  const icoImages = await Promise.all([16, 32, 48].map(async (size) => ({
    size,
    bytes: await rasterize(svg, size, sharpFn),
  })));
  const projectIllustrationOutputs = await Promise.all(
    projectIllustrations.flatMap((name) =>
      projectIllustrationThemes.flatMap((themeSuffix) => {
        const sourcePath = path.join(root, "public/images", `${name}${themeSuffix}.jpg`);
        return projectIllustrationVariants.map(async ({ suffix, width, height }) => ({
          relativePath: `public/images/${name}${themeSuffix}-${suffix}.webp`,
          expected: await renderProjectIllustrationWebp(sourcePath, width, height, sharpFn),
          comparison: "webp",
          width,
          height,
        }));
      }),
    ),
  );
  const projectOgOutputs = await Promise.all(
    projectOgSlugs.map(async (slug) => {
      const sourcePath = path.join(root, "public/brand/projects", `${slug}.svg`);
      return {
        relativePath: `public/images/projects/${slug}-og.png`,
        expected: await rasterizeProjectOg(sourcePath, sharpFn),
        comparison: "raster",
      };
    }),
  );
  const outputs = [
    { relativePath: "public/favicon.svg", expected: Buffer.from(svg), comparison: "exact" },
    { relativePath: "public/safari-pinned-tab.svg", expected: Buffer.from(pinnedTabSvg()), comparison: "exact" },
    { relativePath: "public/favicon.ico", expected: createIco(icoImages), comparison: "ico" },
    { relativePath: "public/apple-touch-icon.png", expected: await rasterize(svg, 180, sharpFn), comparison: "raster" },
    { relativePath: "public/icons/icon-192.png", expected: await rasterize(svg, 192, sharpFn), comparison: "raster" },
    { relativePath: "public/icons/icon-512.png", expected: await rasterize(svg, 512, sharpFn), comparison: "raster" },
    { relativePath: "public/icons/icon-512-maskable.png", expected: await rasterize(maskableSvg(), 512, sharpFn), comparison: "raster" },
    ...projectIllustrationOutputs,
    ...projectOgOutputs,
  ];

  return { icoImages, outputs };
}

export async function runBrandIcons({
  root = process.cwd(),
  checkOnly = false,
  noCache = false,
  cachePath = resolveCachePath(root),
  scriptPath = DEFAULT_SCRIPT_PATH,
  sharpFn = sharp,
} = {}) {
  const resolvedCachePath = path.resolve(root, cachePath);

  if (checkOnly) {
    const missingOutputs = getExpectedOutputPaths().filter(
      (relativePath) => !isExistingFile(path.join(root, relativePath)),
    );
    if (missingOutputs.length > 0) {
      return {
        status: "drift",
        cacheHit: false,
        drift: missingOutputs,
        fingerprint: null,
        cachePath: resolvedCachePath,
      };
    }

    const missingSources = getExpectedSourcePaths().filter(
      (relativePath) => !isExistingFile(path.join(root, relativePath)),
    );
    const currentFingerprint = missingSources.length === 0
      ? computeVerificationFingerprint({
        root,
        scriptPath,
        sharpVersions: sharpFn.versions,
      })
      : null;

    if (!noCache && currentFingerprint !== null) {
      const cachedFingerprint = readVerifiedFingerprint(resolvedCachePath);
      if (cachedFingerprint === currentFingerprint) {
        return {
          status: "matched",
          cacheHit: true,
          drift: [],
          fingerprint: currentFingerprint,
          cachePath: resolvedCachePath,
        };
      }
    }

    const { icoImages, outputs } = await buildExpectedOutputs(root, sharpFn);
    const drift = [];
    for (const { relativePath, expected, comparison, width, height } of outputs) {
      const outputPath = path.join(root, relativePath);
      if (!isExistingFile(outputPath)) {
        drift.push(relativePath);
        continue;
      }

      const actual = fs.readFileSync(outputPath);
      const matches = comparison === "exact"
        ? actual.equals(expected)
        : comparison === "ico"
          ? await compareIcoImages(actual, icoImages, sharpFn)
          : comparison === "webp"
            ? await compareWebpDerivative(actual, expected, width, height, sharpFn)
            : await compareRasterPixels(actual, expected, sharpFn);
      if (!matches) {
        drift.push(relativePath);
      }
    }

    if (drift.length > 0) {
      return {
        status: "drift",
        cacheHit: false,
        drift,
        fingerprint: currentFingerprint,
        cachePath: resolvedCachePath,
      };
    }

    if (currentFingerprint !== null) {
      writeVerifiedFingerprint(resolvedCachePath, currentFingerprint);
    }

    return {
      status: "matched",
      cacheHit: false,
      drift: [],
      fingerprint: currentFingerprint,
      cachePath: resolvedCachePath,
    };
  }

  const { outputs } = await buildExpectedOutputs(root, sharpFn);
  for (const { relativePath, expected } of outputs) {
    const outputPath = path.join(root, relativePath);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, expected);
  }

  const verifiedFingerprint = computeVerificationFingerprint({
    root,
    scriptPath,
    sharpVersions: sharpFn.versions,
  });
  if (!noCache) {
    writeVerifiedFingerprint(resolvedCachePath, verifiedFingerprint);
  }

  return {
    status: "updated",
    cacheHit: false,
    drift: [],
    fingerprint: verifiedFingerprint,
    cachePath: resolvedCachePath,
  };
}

function isDirectExecution() {
  if (!process.argv[1]) {
    return false;
  }

  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(DEFAULT_SCRIPT_PATH);
  } catch {
    return path.resolve(process.argv[1]) === DEFAULT_SCRIPT_PATH;
  }
}

if (isDirectExecution()) {
  const checkOnly = process.argv.includes("--check");
  const noCache = process.argv.includes("--no-cache");
  const result = await runBrandIcons({
    root: process.cwd(),
    checkOnly,
    noCache,
  });

  if (result.drift.length > 0) {
    console.error("Generated brand icons are out of date:");
    for (const relativePath of result.drift) {
      console.error(`- ${relativePath}`);
    }
    console.error("Run `npm run brand:icons` and commit the generated files.");
    process.exit(1);
  }

  console.log(checkOnly ? "Generated brand icons match their source." : "Generated brand icons updated.");
}
