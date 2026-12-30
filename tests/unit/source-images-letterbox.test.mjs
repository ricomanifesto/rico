import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

import {
  detectBakedLetterboxBars,
  detectCrossThemeStructuralDrift,
  detectFloatingVoidPerimeter,
  detectMismatchedEditorialPerimeterTone,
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

test("passes structurally registered light and dark editorial pairs with matching geometry", async () => {
  const width = 320;
  const height = 200;

  const renderScene = (palette) => createSyntheticRawImage(width, height, (x, y) => {
    const inBlockA = x >= 50 && x <= 140 && y >= 45 && y <= 145;
    const inBlockB = x >= 175 && x <= 265 && y >= 65 && y <= 155;
    const onSeam = Math.abs(x - 160) <= 1 || Math.abs(y - 100) <= 1;
    if (inBlockA) {
      return palette.blockA;
    }
    if (inBlockB) {
      return palette.blockB;
    }
    if (onSeam) {
      return palette.seam;
    }
    return palette.slab;
  });

  const lightBuffer = await renderScene({
    slab: [216, 206, 192],
    seam: [148, 138, 124],
    blockA: [110, 126, 150],
    blockB: [176, 118, 92],
  })
    .png()
    .toBuffer();

  const darkBuffer = await renderScene({
    slab: [38, 44, 52],
    seam: [18, 22, 28],
    blockA: [78, 112, 158],
    blockB: [164, 96, 68],
  })
    .png()
    .toBuffer();

  const result = await detectCrossThemeStructuralDrift(lightBuffer, darkBuffer);
  assert.equal(result.detected, false);
  assert.equal(result.reason, null);
  assert.ok(result.metrics.edgeCorrelation >= 0.65);
});

test("detects cross-theme structural drift when light and dark silhouettes diverge or flatten", async () => {
  const width = 320;
  const height = 200;

  const lightBuffer = await createSyntheticRawImage(width, height, (x, y) => {
    const inLeftBlock = x >= 40 && x <= 130 && y >= 40 && y <= 150;
    return inLeftBlock ? [72, 98, 132] : [214, 204, 190];
  })
    .png()
    .toBuffer();

  const driftedDarkBuffer = await createSyntheticRawImage(width, height, (x, y) => {
    const inRightBlock = x >= 190 && x <= 285 && y >= 35 && y <= 165;
    return inRightBlock ? [168, 114, 86] : [36, 42, 50];
  })
    .png()
    .toBuffer();

  const driftResult = await detectCrossThemeStructuralDrift(lightBuffer, driftedDarkBuffer);
  assert.equal(driftResult.detected, true);
  assert.match(driftResult.reason ?? "", /structural drift/i);
  assert.ok(driftResult.metrics.edgeCorrelation < 0.65);

  const flatDarkBuffer = await createSyntheticRawImage(width, height, () => [36, 42, 50])
    .png()
    .toBuffer();

  const flatResult = await detectCrossThemeStructuralDrift(lightBuffer, flatDarkBuffer);
  assert.equal(flatResult.detected, true);
  assert.equal(flatResult.metrics.edgeCorrelation, 0);
  assert.match(flatResult.reason ?? "", /near-zero gradient/i);
});

test("passes editorial perimeter tone checks for cool slate-basalt dark and warm travertine light surfaces", async () => {
  const width = 320;
  const height = 200;

  const darkSlateBuffer = await createSyntheticRawImage(width, height, (x, y) => {
    const inCenter = x > 60 && x < 260 && y > 40 && y < 160;
    if (inCenter) {
      return [176, 98, 72];
    }
    const grain = ((x * 11 + y * 17) % 7) - 3;
    return [38 + grain, 44 + grain, 51 + grain];
  })
    .png()
    .toBuffer();

  const darkResult = await detectMismatchedEditorialPerimeterTone(darkSlateBuffer, "dark");
  assert.equal(darkResult.detected, false);
  assert.equal(darkResult.reason, null);
  assert.ok(darkResult.metrics.meanLuma >= 22 && darkResult.metrics.meanLuma <= 56);
  assert.ok(darkResult.metrics.coolOffset >= 5.0);

  const lightTravertineBuffer = await createSyntheticRawImage(width, height, (x, y) => {
    const inCenter = x > 60 && x < 260 && y > 40 && y < 160;
    if (inCenter) {
      return [48, 88, 128];
    }
    const grain = ((x * 7 + y * 13) % 7) - 3;
    return [214 + grain, 204 + grain, 192 + grain];
  })
    .png()
    .toBuffer();

  const lightResult = await detectMismatchedEditorialPerimeterTone(lightTravertineBuffer, "light");
  assert.equal(lightResult.detected, false);
  assert.equal(lightResult.reason, null);
  assert.ok(lightResult.metrics.meanLuma >= 175);
  assert.ok(lightResult.metrics.warmOffset >= 10.0);
});

test("detects each mismatched editorial perimeter tone threshold in isolation across dark and light slabs", async () => {
  const width = 320;
  const height = 200;

  const brightCoolDark = await createSyntheticRawImage(width, height, () => [62, 68, 76])
    .png()
    .toBuffer();
  const brightCoolResult = await detectMismatchedEditorialPerimeterTone(brightCoolDark, "dark");
  assert.equal(brightCoolResult.detected, true);
  assert.match(brightCoolResult.reason ?? "", /mismatched dark editorial perimeter tone/i);
  assert.ok(brightCoolResult.metrics.meanLuma > 56);
  assert.ok(brightCoolResult.metrics.coolOffset >= 5.0);

  const nearBlackCoolDark = await createSyntheticRawImage(width, height, () => [10, 14, 20])
    .png()
    .toBuffer();
  const nearBlackCoolResult = await detectMismatchedEditorialPerimeterTone(nearBlackCoolDark, "dark");
  assert.equal(nearBlackCoolResult.detected, true);
  assert.match(nearBlackCoolResult.reason ?? "", /mismatched dark editorial perimeter tone/i);
  assert.ok(nearBlackCoolResult.metrics.meanLuma < 22);
  assert.ok(nearBlackCoolResult.metrics.coolOffset >= 5.0);

  const neutralDark = await createSyntheticRawImage(width, height, () => [44, 44, 46])
    .png()
    .toBuffer();
  const neutralDarkResult = await detectMismatchedEditorialPerimeterTone(neutralDark, "dark");
  assert.equal(neutralDarkResult.detected, true);
  assert.match(neutralDarkResult.reason ?? "", /mismatched dark editorial perimeter tone/i);
  assert.ok(neutralDarkResult.metrics.meanLuma >= 22 && neutralDarkResult.metrics.meanLuma <= 56);
  assert.ok(neutralDarkResult.metrics.coolOffset < 5.0);

  const dimWarmLight = await createSyntheticRawImage(width, height, () => [168, 158, 146])
    .png()
    .toBuffer();
  const dimWarmResult = await detectMismatchedEditorialPerimeterTone(dimWarmLight, "light");
  assert.equal(dimWarmResult.detected, true);
  assert.match(dimWarmResult.reason ?? "", /mismatched light editorial perimeter tone/i);
  assert.ok(dimWarmResult.metrics.meanLuma < 175);
  assert.ok(dimWarmResult.metrics.warmOffset >= 10.0);

  const coolBrightLight = await createSyntheticRawImage(width, height, () => [192, 192, 190])
    .png()
    .toBuffer();
  const coolBrightResult = await detectMismatchedEditorialPerimeterTone(coolBrightLight, "light");
  assert.equal(coolBrightResult.detected, true);
  assert.match(coolBrightResult.reason ?? "", /mismatched light editorial perimeter tone/i);
  assert.ok(coolBrightResult.metrics.meanLuma >= 175);
  assert.ok(coolBrightResult.metrics.warmOffset < 10.0);
});
