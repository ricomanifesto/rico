import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

import {
  detectBakedLetterboxBars,
  detectFloatingVoidPerimeter,
} from "../../scripts/CheckSourceImages.mjs";

function createSyntheticRawImage(width, height, pixelFn) {
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = pixelFn(x, y, width, height);
      const offset = (y * width + x) * 3;
      data[offset] = r;
      data[offset + 1] = g;
      data[offset + 2] = b;
    }
  }
  return sharp(data, { raw: { width, height, channels: 3 } });
}

test("detects solid black top and bottom letterbox bars across PNG and JPEG encodings", async () => {
  const width = 200;
  const height = 250;
  const barHeight = 20;

  const base = createSyntheticRawImage(width, height, (x, y) => {
    if (y < barHeight || y >= height - barHeight) {
      return [0, 0, 0];
    }
    return [(x * 3) % 180 + 40, (y * 2) % 160 + 50, ((x + y) * 2) % 150 + 60];
  });

  const pngBuffer = await base.clone().png().toBuffer();
  const jpegBuffer = await base.clone().jpeg({ quality: 82 }).toBuffer();

  for (const [label, buffer] of [["png", pngBuffer], ["jpeg", jpegBuffer]]) {
    const result = await detectBakedLetterboxBars(buffer);
    assert.equal(result.detected, true, `${label} letterboxed image must fail`);
    assert.deepEqual(result.edges, ["top", "bottom"], `${label} must identify top and bottom edges`);
    assert.match(result.reason ?? "", /letterbox\/pillarbox border bar/i);
  }
});

test("detects solid black left and right pillarbox bars", async () => {
  const width = 250;
  const height = 200;
  const barWidth = 22;

  const buffer = await createSyntheticRawImage(width, height, (x, y) => {
    if (x < barWidth || x >= width - barWidth) {
      return [0, 0, 0];
    }
    return [60 + (x % 120), 70 + (y % 110), 90 + ((x + y) % 100)];
  })
    .webp({ quality: 84 })
    .toBuffer();

  const result = await detectBakedLetterboxBars(buffer);
  assert.equal(result.detected, true);
  assert.deepEqual(result.edges, ["left", "right"]);
  assert.match(result.reason ?? "", /left, right/);
});

test("detects a single-edge top-only solid black letterbox bar", async () => {
  const width = 200;
  const height = 250;
  const barHeight = 20;

  const buffer = await createSyntheticRawImage(width, height, (x, y) => {
    if (y < barHeight) {
      return [0, 0, 0];
    }
    return [(x * 3) % 180 + 40, (y * 2) % 160 + 50, ((x + y) * 2) % 150 + 60];
  })
    .png()
    .toBuffer();

  const result = await detectBakedLetterboxBars(buffer);
  assert.equal(result.detected, true);
  assert.deepEqual(result.edges, ["top"]);
  assert.match(result.reason ?? "", /along top edge\(s\)/i);
});

test("passes clean dark-theme editorial surface with textured basalt edges", async () => {
  const width = 256;
  const height = 160;

  const buffer = await createSyntheticRawImage(width, height, (x, y) => {
    const inCenter = x > 56 && x < 200 && y > 32 && y < 128;
    const grain = ((x * 7 + y * 13) % 9) - 4;
    if (inCenter) {
      return [72 + grain, 86 + grain, 108 + grain];
    }
    return [30 + grain, 33 + grain, 38 + grain];
  })
    .jpeg({ quality: 86 })
    .toBuffer();

  const result = await detectBakedLetterboxBars(buffer);
  assert.equal(result.detected, false);
  assert.deepEqual(result.edges, []);
  assert.equal(result.reason, null);
});

test("passes clean light-theme warm-paper edges and dark textured portrait edges", async () => {
  const lightBuffer = await createSyntheticRawImage(256, 160, (x, y) => {
    const inCenter = x > 60 && x < 196 && y > 35 && y < 125;
    if (inCenter) {
      return [70 + (x % 80), 90 + (y % 60), 120];
    }
    return [240, 236, 228];
  })
    .jpeg({ quality: 86 })
    .toBuffer();

  const lightResult = await detectBakedLetterboxBars(lightBuffer);
  assert.equal(lightResult.detected, false);
  assert.deepEqual(lightResult.edges, []);

  const darkPortraitBuffer = await createSyntheticRawImage(192, 240, (x, y) => {
    if (y < 14) {
      const texture = (x * 11 + y * 17) % 34;
      return [4 + texture, 4 + Math.floor(texture * 0.7), 6 + Math.floor(texture * 0.8)];
    }
    return [28 + (x % 90), 34 + (y % 80), 44 + ((x + y) % 70)];
  })
    .jpeg({ quality: 86 })
    .toBuffer();

  const portraitResult = await detectBakedLetterboxBars(darkPortraitBuffer);
  assert.equal(portraitResult.detected, false);
  assert.deepEqual(portraitResult.edges, []);
});

test("detects featureless smooth studio-gradient void perimeter on editorial illustrations", async () => {
  const width = 640;
  const height = 400;

  const gradientVoidBuffer = await createSyntheticRawImage(width, height, (x, y) => {
    const inCenter = x > 140 && x < 500 && y > 90 && y < 310;
    if (inCenter) {
      const texture = ((x * 29 + y * 47) % 31) - 15;
      return [110 + texture, 128 + texture, 152 + texture];
    }
    const base = Math.round(234 - (x / width) * 14 - (y / height) * 10);
    return [base, base - 3, base - 8];
  })
    .jpeg({ quality: 86 })
    .toBuffer();

  const result = await detectFloatingVoidPerimeter(gradientVoidBuffer);
  assert.equal(result.detected, true);
  assert.match(result.reason ?? "", /studio-void perimeter/i);
  assert.ok(result.metrics.highFreqTexture < 1.1);
});

test("passes textured full-bleed surface perimeter across light and dark editorial surfaces", async () => {
  const width = 640;
  const height = 400;

  const texturedLightBuffer = await createSyntheticRawImage(width, height, (x, y) => {
    const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
    const grain = Math.round((hash - 0.5) * 26);
    const seam = x % 95 === 0 || y % 80 === 0 ? -18 : 0;
    const clamp = (v) => Math.max(0, Math.min(255, v));
    return [
      clamp(198 + grain + seam),
      clamp(190 + grain + seam),
      clamp(176 + grain + seam),
    ];
  })
    .webp({ quality: 80 })
    .toBuffer();

  const lightResult = await detectFloatingVoidPerimeter(texturedLightBuffer);
  assert.equal(lightResult.detected, false);
  assert.equal(lightResult.reason, null);
  assert.ok(lightResult.metrics.highFreqTexture >= 1.1);
  assert.ok(lightResult.metrics.adjacentDiff >= 1.5);
});
